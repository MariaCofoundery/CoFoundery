import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getTranslations } from "next-intl/server";

import type { getProgramLongReportData } from "@/features/advisor/programLongReportData";
import { programLongReportChapters } from "@/features/advisor/programLongReportModel";
import type { ProgramView } from "@/features/advisor/programViews";
import { loadBetaComparison } from "@/features/modules/ventureBeta/teamData";
import { ventureSideBySideRows } from "@/features/modules/ventureBeta/sideBySideRows";
import { tableWord } from "@/features/reporting/workstyle/areaWords";
import { openResponsibilityList } from "@/features/reporting/workstyle/ComponentMatrix";
import { workstyleAreas } from "@/features/reporting/workstyle/display";
import { distinctNames, firstNames, validProductTeam, type ProductTeam } from "@/features/reporting/workstyle/model";
import { overviewMark, teamAreaFinding } from "@/features/reporting/workstyle/narrative";
import type { TeamGlanceSetup } from "@/features/teams/TeamGlance";
import type { TeamGlanceData } from "@/features/teams/teamGlanceData";
import { valueName, type ValueKey } from "@/features/values/valuesModel";
import type { AppLocale } from "@/i18n/config";
import capabilityDe from "../../../messages/de/capability.json";
import capabilityEn from "../../../messages/en/capability.json";

/**
 * „Auf einen Blick“ fuer die Begleitung (09.12.2026): dieselbe Uebersicht wie die Founder („Wir auf einen Blick“), aber aus den Lesern des
 * Programms - nur Bereiche auf der Liste des Programms, nie ueber die Teamfreigaben der Mitglieder. Alles kommt aus dem, was der ausfuehrliche
 * Bericht ohnehin liest (`getProgramLongReportData` + der Teambericht); hier wird nur in die Form der Karten gebracht. Keine Zahl ueber ein Team,
 * keine Wertung.
 */
type LongData = Awaited<ReturnType<typeof getProgramLongReportData>>;

export async function buildProgramGlance(params: {
  client: SupabaseClient;
  teamId: string;
  team: ProductTeam | null;
  data: LongData;
  views: readonly ProgramView[];
  members: { personId: string; name: string }[];
  locale: AppLocale;
}): Promise<{ glance: TeamGlanceData; setup: TeamGlanceSetup }> {
  const { client, teamId, team, data, views, members, locale } = params;
  const chapters = programLongReportChapters(views);
  const [tVal, tBeta] = await Promise.all([getTranslations("profile.values"), getTranslations("ventureBeta")]);
  const beta = tBeta as unknown as (k: string) => string;
  const areaLabels = (locale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>;
  const valid = team && validProductTeam(team) ? { ...team, people: distinctNames(firstNames(team.people)) } : null;
  const productPeople = valid ? valid.people.map((person) => ({ person_id: person.person_id, name: person.name, profile: person.workstyle })) : null;

  const workstyle: TeamGlanceData["workstyle"] = productPeople
    ? {
        state: "ready",
        areas: workstyleAreas(locale).map((area) => {
          const finding = teamAreaFinding(productPeople, area.key, locale, "staff");
          return { key: area.key, name: area.team, kind: finding.kind, summary: finding.summary };
        }),
      }
    : { state: "waiting", members: [], viewerShared: true };

  const capability: TeamGlanceData["capability"] = valid && chapters.components
    ? valid.people.filter((person) => person.capabilities.length > 0).length === 0
      ? { state: "empty" }
      : {
          state: "ready",
          contributing: valid.people.filter((person) => person.capabilities.length > 0).length,
          memberCount: valid.people.length,
          open: openResponsibilityList(valid.people, valid.taxonomy.areas).map((row) => ({
            areaId: row.area.area_id,
            name: areaLabels[row.area.area_id] ?? row.area.area_id,
            several: row.states.includes("MULTI_COVERED") && !row.states.includes("OPEN_INTERNAL"),
          })),
        }
    : { state: "unavailable" };

  const venture: TeamGlanceData["venture"] = !chapters.venture
    ? { state: "unavailable" }
    : data.venture.status === "ready"
      ? { state: "ready", blocks: data.venture.blocks.map((block) => block.title) }
      : { state: "waiting", own: "not_started", ownShared: false };

  const valuesByUser = new Map<string, string[]>();
  for (const row of [...(data.values?.rows ?? [])].sort((a, b) => a.slot - b.slot)) {
    const list = valuesByUser.get(row.userId) ?? [];
    list.push(valueName(row, (key: ValueKey) => tVal(`names.${key}`)));
    valuesByUser.set(row.userId, list);
  }
  const values: TeamGlanceData["values"] = data.values
    ? { people: data.values.sharing.map((person) => ({ name: person.name, isViewer: false, shared: person.shared, values: valuesByUser.get(person.userId) ?? [] })) }
    : { state: "unavailable" };

  const strengthsPeople = (data.strengths?.people ?? [])
    .map((person) => ({
      personId: person.personId,
      name: person.name,
      isViewer: false,
      strengths: person.strengths.slice(0, 2).map((entry) => entry.label ?? entry.statement),
      drive: person.direction[0]?.statement ?? null,
    }))
    .filter((person) => person.strengths.length > 0 || person.drive !== null);
  const strengths: TeamGlanceData["strengths"] = data.strengths
    ? { ownShared: true, people: strengthsPeople.map(({ personId: _id, ...rest }) => rest) }
    : { state: "unavailable" };

  // Nebeneinander: eine Spalte je Person (bis vier), in der Reihenfolge der Mitglieder; was das Programm nicht sehen darf, fehlt.
  const roster = members.slice(0, 4).map((member) => ({ id: member.personId, name: member.name, isViewer: false }));
  const wsRows = productPeople && roster.every((person) => productPeople.some((p) => p.person_id === person.id))
    ? workstyleAreas(locale).map((area) => ({
        key: area.key,
        name: area.team,
        kind: teamAreaFinding(productPeople, area.key, locale, "staff").kind,
        words: roster.map((person) => tableWord(area.key, overviewMark(productPeople.find((p) => p.person_id === person.id)!.profile, area.key, locale), locale)),
      }))
    : null;
  const comparison = chapters.venture && data.venture.status === "ready" ? await loadBetaComparison(client, teamId).catch(() => null) : null;
  const ventureRows =
    comparison?.status === "ready" && roster.every((person) => comparison.people.some((p) => p.personId === person.id))
      ? ventureSideBySideRows(comparison.people, roster.map((person) => person.id), locale).map((row) => ({ ...row, label: beta(`report.itemShort.${row.itemId}`) }))
      : null;
  const sideBySide: TeamGlanceData["sideBySide"] = roster.length > 0
    ? {
        people: roster,
        workstyle: wsRows ? { rows: wsRows } : null,
        values: roster.map((person) => (data.values ? ((valuesByUser.get(person.id) ?? []).slice(0, 5) as string[]) : null)).map((list) => (list && list.length > 0 ? list : null)),
        strengths: roster.map((person) => {
          const entry = strengthsPeople.find((s) => s.personId === person.id);
          return entry ? { strengths: entry.strengths, drive: entry.drive } : null;
        }),
        venture: ventureRows ? { rows: ventureRows } : null,
        hide: { values: !chapters.values, strengths: !chapters.strengths, venture: !chapters.venture },
      }
    : null;

  const settled = data.confirmedSetup.length;
  const setup: TeamGlanceSetup = {
    started: settled > 0,
    summary: settled > 0 ? (locale === "en" ? `${settled} topic${settled === 1 ? "" : "s"} confirmed by everyone.` : settled === 1 ? "Ein Thema ist von allen bestätigt." : `${settled} Themen sind von allen bestätigt.`) : null,
    documentHref: null,
  };

  return {
    glance: {
      visible: { capability: chapters.components, venture: chapters.venture, values: chapters.values, strengths: chapters.strengths, setup: chapters.setup },
      workstyle, capability, venture, values, strengths, sideBySide,
    },
    setup,
  };
}
