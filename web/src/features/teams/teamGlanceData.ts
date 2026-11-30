import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getTranslations } from "next-intl/server";

import { getTeamCapabilityForTeam } from "@/features/capability/capabilityTeamData";
import { loadBetaClarifyItems } from "@/features/modules/ventureBeta/clarify";
import { loadBetaReadiness } from "@/features/modules/ventureBeta/teamData";
import { BETA_BLOCKS } from "@/features/modules/ventureBeta/registry";
import { workstyleAreas } from "@/features/reporting/workstyle/display";
import { getProductTeam } from "@/features/reporting/workstyle/data";
import { distinctNames, firstNames, validProductTeam } from "@/features/reporting/workstyle/model";
import { teamAreaFinding } from "@/features/reporting/workstyle/narrative";
import { openResponsibilityRows } from "@/features/reporting/workstyle/ComponentMatrix";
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
  workstyle:
    | { state: "ready"; areas: { key: string; name: string; kind: "similar" | "nuance" | "opposite" | "insufficient"; summary: string }[] }
    | { state: "waiting"; members: { name: string; shared: boolean; isViewer: boolean }[]; viewerShared: boolean }
    | { state: "unavailable" };
  capability: { state: "ready"; contributing: number; memberCount: number; open: { areaId: string; name: string; several: boolean }[] } | { state: "empty" } | { state: "unavailable" };
  venture:
    | { state: "ready"; blocks: string[] }
    | { state: "waiting"; own: "not_started" | "in_progress" | "completed"; ownShared: boolean }
    | { state: "unavailable" };
  values: { people: { name: string; isViewer: boolean; shared: boolean; values: string[] }[] } | { state: "unavailable" };
  /** Nur wer geteilt hat (das RPC liefert niemanden sonst); wer weder Stärken noch Antrieb festgehalten hat, steht nicht da. */
  strengths: { people: { name: string; isViewer: boolean; strengths: string[]; drive: string | null }[]; ownShared: boolean } | { state: "unavailable" };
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
            open: openResponsibilityRows(capability.people, capability.areas)
              .slice(0, 6)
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
    venture = { state: "waiting", own: betaReadiness.own.state, ownShared: betaReadiness.own.shared };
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

  return { workstyle, capability: cap, venture, values: valuesOut, strengths: strengthsOut };
}
