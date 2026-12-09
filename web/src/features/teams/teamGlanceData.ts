import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getTranslations } from "next-intl/server";

import { getTeamCapabilityForTeam } from "@/features/capability/capabilityTeamData";
import { loadBetaClarifyItems } from "@/features/modules/ventureBeta/clarify";
import { hasEarlierVentureSubmission, loadBetaComparison, loadBetaReadiness } from "@/features/modules/ventureBeta/teamData";
import { ventureSideBySideRows } from "@/features/modules/ventureBeta/sideBySideRows";
import { BETA_BLOCKS } from "@/features/modules/ventureBeta/registry";
import { workstyleAreas } from "@/features/reporting/workstyle/display";
import { getProductTeam } from "@/features/reporting/workstyle/data";
import { distinctNames, firstNames, validProductTeam } from "@/features/reporting/workstyle/model";
import { overviewMark, teamAreaFinding } from "@/features/reporting/workstyle/narrative";
import { tableWord } from "@/features/reporting/workstyle/areaWords";
import { openResponsibilityList } from "@/features/reporting/workstyle/ComponentMatrix";
import { parseTeamReadiness } from "@/features/reporting/workstyle/teamReadiness";
import { getTeamStrengthsOverview } from "@/features/teams/teamStrengthsData";
import { getTeamValues } from "@/features/values/valuesData";
import { valueName, type ValueKey } from "@/features/values/valuesModel";
import capabilityDe from "../../../messages/de/capability.json";
import capabilityEn from "../../../messages/en/capability.json";
import type { AppLocale } from "@/i18n/config";

/**
 * "Wir auf einen Blick" (30.11.2026): das Wichtigste aus allem, was das Team geteilt hat, als Vorschau je Karte - Zusammenspiel, Fähigkeiten
 * und Verantwortung, Vorhaben, Werte, Stärken. Jeder Teil kommt aus seiner eigenen, schon bestehenden Lesefunktion (die Datenbank entscheidet,
 * was gezeigt werden darf: nur was alle Beteiligten geteilt haben) und fällt bei Fehlern still auf "nicht verfügbar" zurück - nie auf ein
 * Raten. Keine Zahl über ein Team, keine Wertung; nur Wörter, Namen aus dem, was geteilt wurde, und wer noch fehlt.
 */
export type TeamGlanceData = {
  /** Nur fuer die Begleitung (09.12.2026): welche Karten das Programm sehen darf. Fehlt es, sind alle da (Team-Ansicht). */
  visible?: { capability: boolean; venture: boolean; values: boolean; strengths: boolean; setup: boolean };
  workstyle:
    | { state: "ready"; areas: { key: string; name: string; kind: "similar" | "nuance" | "opposite" | "insufficient"; summary: string }[] }
    | { state: "waiting"; members: { name: string; shared: boolean; isViewer: boolean }[]; viewerShared: boolean }
    | { state: "unavailable" };
  capability: { state: "ready"; contributing: number; memberCount: number; open: { areaId: string; name: string; several: boolean }[] } | { state: "empty" } | { state: "unavailable" };
  venture:
    | { state: "ready"; blocks: string[] }
    | { state: "waiting"; own: "not_started" | "in_progress" | "completed"; ownShared: boolean; /** Frühere Fassung abgegeben, die neue noch nicht begonnen (07.12.2026). */ extended?: boolean }
    | { state: "unavailable" };
  values: { people: { name: string; isViewer: boolean; shared: boolean; values: string[] }[] } | { state: "unavailable" };
  /** Nur wer geteilt hat (das RPC liefert niemanden sonst); wer weder Stärken noch Antrieb festgehalten hat, steht nicht da. */
  strengths: { people: { name: string; isViewer: boolean; strengths: string[]; drive: string | null }[]; ownShared: boolean } | { state: "unavailable" };
  /**
   * "Nebeneinander" (07.12.2026): dieselben Angaben, eine Spalte je Person (2 bis 4). Jede Person erscheint nur mit dem, was sie selbst fürs Team
   * geteilt hat; was fehlt, ist `null` und steht ruhig als "noch nicht geteilt" da. Nichts wird neu gerechnet oder bewertet.
   */
  sideBySide: {
    people: { id: string; name: string; isViewer: boolean }[];
    /** Je Bereich ein Wort je Person (gleiche Reihenfolge wie `people`); nur wenn alle ihre Arbeitsweise geteilt haben. */
    workstyle: { rows: { key: string; name: string; kind: "similar" | "nuance" | "opposite" | "insufficient"; words: string[] }[] } | null;
    values: (string[] | null)[];
    strengths: ({ strengths: string[]; drive: string | null } | null)[];
    /** Vorhaben (Beta 2): nur wenn alle die aktuelle Fassung geteilt haben; je Frage ein Wort je Person (gleiche Reihenfolge wie `people`). */
    venture: { rows: { itemId: string; label: string; words: string[]; tone: "same" | "different" | "clarify" | null }[] } | null;
    /** Nur Begleitung (09.12.2026): Bereiche, die das Programm nicht sehen darf - keine Zeile, statt „noch nicht geteilt“. */
    hide?: { values?: boolean; strengths?: boolean; venture?: boolean };
  } | null;
};

const safe = async <T>(run: () => Promise<T>): Promise<T | null> => {
  try {
    return await run();
  } catch {
    return null;
  }
};

export async function loadTeamGlance(params: { client: SupabaseClient; teamId: string; userId: string; locale: AppLocale; unnamed: string }): Promise<TeamGlanceData> {
  const { client, teamId, userId, locale, unnamed } = params;
  const [tVal, tBeta] = await Promise.all([getTranslations("profile.values"), getTranslations("ventureBeta")]);
  const areaLabels = (locale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>;

  const [product, readinessRaw, capability, clarify, betaReadiness, values, strengths] = await Promise.all([
    safe(() => getProductTeam(client, teamId)),
    safe(async () => parseTeamReadiness((await client.rpc("get_workstyle_team_share_readiness", { p_team_id: teamId })).data)),
    safe(() => getTeamCapabilityForTeam(client, teamId, userId, unnamed)),
    safe(() => loadBetaClarifyItems(client, teamId, locale)),
    safe(() => loadBetaReadiness(client, teamId)),
    safe(() => getTeamValues(client, teamId)),
    safe(() => getTeamStrengthsOverview(client, teamId)),
  ]);

  // Zusammenspiel
  let workstyle: TeamGlanceData["workstyle"] = { state: "unavailable" };
  if (product && product !== "not_ready" && validProductTeam(product)) {
    const people = distinctNames(firstNames(product.people));
    const members = people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
    workstyle = {
      state: "ready",
      areas: workstyleAreas(locale).map((area) => {
        const finding = teamAreaFinding(members, area.key, locale);
        return { key: area.key, name: area.team, kind: finding.kind, summary: finding.summary };
      }),
    };
  } else if (readinessRaw && readinessRaw.status !== "unavailable") {
    workstyle = {
      state: "waiting",
      members: readinessRaw.members.map((m) => ({ name: m.name, shared: m.shared_with_team, isViewer: m.is_viewer })),
      viewerShared: readinessRaw.viewer_team_share,
    };
  }

  // Fähigkeiten & Verantwortung
  let cap: TeamGlanceData["capability"] = { state: "unavailable" };
  if (capability) {
    cap =
      capability.contributing === 0
        ? { state: "empty" }
        : {
            state: "ready",
            contributing: capability.contributing,
            memberCount: capability.memberCount,
            open: openResponsibilityList(capability.people, capability.areas)
              .map((row) => ({ areaId: row.area.area_id, name: areaLabels[row.area.area_id] ?? row.area.area_id, several: row.states.includes("MULTI_COVERED") && !row.states.includes("OPEN_INTERNAL") })),
          };
  }

  // Vorhaben (Beta)
  let venture: TeamGlanceData["venture"] = { state: "unavailable" };
  if (clarify?.status === "ready") {
    venture = {
      state: "ready",
      blocks: BETA_BLOCKS.flatMap((block) => (clarify.items.some((item) => item.blockKey === block.key) ? [(tBeta as unknown as (k: string) => string)(`blocks.${block.key}.title`)] : [])),
    };
  } else if (betaReadiness) {
    const extended = betaReadiness.own.state === "not_started" && (await hasEarlierVentureSubmission(client, userId, teamId));
    venture = { state: "waiting", own: betaReadiness.own.state, ownShared: betaReadiness.own.shared, extended };
  }

  // Werte
  let valuesOut: TeamGlanceData["values"] = { state: "unavailable" };
  if (values) {
    valuesOut = {
      people: values.sharing.map((person) => ({
        name: person.isSelf ? "" : person.name,
        isViewer: person.isSelf,
        shared: person.shared,
        values: values.rows
          .filter((row) => row.userId === person.userId)
          .sort((a, b) => a.slot - b.slot)
          .map((row) => valueName(row, (key: ValueKey) => tVal(`names.${key}`))),
      })),
    };
  }

  // Stärken
  const strengthsOut: TeamGlanceData["strengths"] = strengths
    ? {
        ownShared: strengths.ownShared,
        people: strengths.people
          .map((person) => ({
            name: person.isViewer ? "" : person.name,
            isViewer: person.isViewer,
            strengths: person.strengths.slice(0, 2).map((s) => s.label ?? s.statement),
            drive: person.direction[0]?.statement ?? null,
          }))
          .filter((person) => person.strengths.length > 0 || person.drive !== null),
      }
    : { state: "unavailable" };

  // Nebeneinander: die Mitglieder kommen aus der Werte-Freigabeliste (sie führt alle Mitglieder auf); Arbeitsweise über die Nutzer-ID, Stärken über den Namen.
  let sideBySide: TeamGlanceData["sideBySide"] = null;
  if (values && values.sharing.length > 0) {
    const roster = values.sharing.slice(0, 4).map((person) => ({ id: person.userId, name: person.isSelf ? "" : person.name, isViewer: person.isSelf }));
    const productPeople = product && product !== "not_ready" && validProductTeam(product) ? distinctNames(firstNames(product.people)) : null;
    const wsRows = productPeople && roster.every((person) => productPeople.some((p) => p.person_id === person.id))
      ? workstyleAreas(locale).map((area) => {
          const members = productPeople.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
          return {
            key: area.key,
            name: area.team,
            kind: teamAreaFinding(members, area.key, locale).kind,
            words: roster.map((person) => tableWord(area.key, overviewMark(productPeople.find((p) => p.person_id === person.id)!.workstyle, area.key, locale), locale)),
          };
        })
      : null;
    const strengthsPeople = "people" in strengthsOut ? strengthsOut.people : [];
    // Vorhaben: derselbe Lesepfad wie der Vorhaben-Vergleich - nur bei Bereitschaft, nur die Bloecke der Team-Allowlist.
    const comparison = betaReadiness?.status === "ready" ? await safe(() => loadBetaComparison(client, teamId)) : null;
    const ventureRows =
      comparison?.status === "ready" && roster.every((person) => comparison.people.some((p) => p.personId === person.id))
        ? ventureSideBySideRows(comparison.people, roster.map((person) => person.id), locale).map((row) => ({
            ...row,
            label: (tBeta as unknown as (k: string) => string)(`report.itemShort.${row.itemId}`),
          }))
        : null;
    sideBySide = {
      people: roster,
      workstyle: wsRows ? { rows: wsRows } : null,
      values: roster.map((person) => {
        const entry = valuesOut && "people" in valuesOut ? valuesOut.people.find((v) => (person.isViewer ? v.isViewer : !v.isViewer && v.name === person.name)) : null;
        return entry?.shared ? entry.values.slice(0, 5) : null;
      }),
      strengths: roster.map((person) => {
        const entry = strengthsPeople.find((s) => (person.isViewer ? s.isViewer : !s.isViewer && s.name === person.name));
        return entry ? { strengths: entry.strengths, drive: entry.drive } : null;
      }),
      venture: ventureRows ? { rows: ventureRows } : null,
    };
  }

  return { workstyle, capability: cap, venture, values: valuesOut, strengths: strengthsOut, sideBySide };
}
