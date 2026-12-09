import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getTranslations } from "next-intl/server";

import { getProgramLongReportData } from "@/features/advisor/programLongReportData";
import { programLongReportChapters } from "@/features/advisor/programLongReportModel";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { BETA_BLOCKS } from "@/features/modules/ventureBeta/registry";
import { getProductTeam } from "@/features/reporting/workstyle/data";
import { validProductTeam, type ProductTeam } from "@/features/reporting/workstyle/model";
import type { AppLocale } from "@/i18n/config";

/**
 * Das, was die Auswertungsseiten der Begleitung gemeinsam brauchen (09.12.2026: „Auf einen Blick“ und „Klären“): Programm, Teambericht (nur wenn der
 * Teamvergleich auf der Liste steht und alle geteilt haben) und die Kapitel des ausfuehrlichen Berichts - dieselben Leser wie dort, nie ueber die
 * Teamfreigaben der Mitglieder. `null`: es gibt das Programm nicht oder die Auswertung steht ihm nicht zu.
 */
export async function loadProgramEvaluation(client: SupabaseClient, programId: string, locale: AppLocale) {
  const [meta, checklist, tBeta] = await Promise.all([getProgramMeta(client, programId), getProgramChecklist(client, programId), getTranslations("ventureBeta")]);
  if (!meta || !checklist || !meta.views.includes("team_compare")) return null;
  const loaded = checklist.active ? await getProductTeam(client, meta.teamId) : null;
  const team: ProductTeam | null = loaded && loaded !== "not_ready" && validProductTeam(loaded) ? loaded : null;
  const members = team
    ? team.people.map((person) => ({ personId: person.person_id, name: person.name }))
    : checklist.members.flatMap((m) => (m.personId ? [{ personId: m.personId, name: m.name }] : []));
  const data = checklist.active
    ? await getProgramLongReportData(client, {
        programId, teamId: meta.teamId, views: meta.views, members, locale,
        blockTitle: (key) => (tBeta as unknown as (k: string) => string)(`blocks.${key}.title`),
        blockKeys: BETA_BLOCKS.map((block) => block.key),
      })
    : null;
  return { meta, checklist, team, members, data, chapters: programLongReportChapters(meta.views) };
}

/** Je Themenblock des Vorhabens ein Punkt mit der ersten Frage, die der Vergleich zum Klaeren oder Besprechen einstuft (fuer das Klaerblatt). */
export function ventureClarifyItems(venture: NonNullable<Awaited<ReturnType<typeof loadProgramEvaluation>>>["data"] extends infer D ? (D extends { venture: infer V } ? V : never) : never) {
  return venture.status === "ready"
    ? venture.blocks.flatMap((block) => (block.items[0] ? [{ key: block.key, title: block.title, question: block.items[0].prompt as string | null }] : []))
    : null;
}
