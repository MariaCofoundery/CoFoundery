import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { programLongReportChapters } from "@/features/advisor/programLongReportModel";
import type { ProgramView } from "@/features/advisor/programViews";
import { getProgramConfirmedSetup } from "@/features/advisor/teamProgramData";
import { getProgramPersonStrengths, getProgramPersonValues } from "@/features/advisor/programTeamsData";
import { clarifyFromPeople, type BetaClarifyItem, type BetaHoursGrid } from "@/features/modules/ventureBeta/clarifyModel";
import { loadBetaComparison } from "@/features/modules/ventureBeta/teamData";
import type { TeamStrengthsPerson } from "@/features/teams/teamStrengthsData";
import { personValue } from "@/features/values/valuesData";
import type { TeamValueRow } from "@/features/values/valuesModel";
import type { AppLocale } from "@/i18n/config";

/**
 * Der ausfuehrliche Bericht fuer die Begleitung (02.12.2026): je Kapitel genau die Leser, die das Programm auch sonst nutzt, und nur fuer
 * Bereiche auf der Liste des Programms. Nichts kommt ueber die Teamfreigaben der Mitglieder (die gelten nur im Team): keine
 * `get_team_values`, kein `get_team_strengths_overview`, kein `loadBetaClarifyItems`. Jede Lesefunktion prueft die Zustimmung selbst
 * noch einmal (program_viewer_sees / can_manage_team_program); hier wird nur nicht gefragt, was nicht auf der Liste steht.
 */
type Member = { personId: string; name: string };
type Venture =
  | { status: "waiting" }
  | { status: "ready"; hours: { name: string; text: string }[] | null; hoursGrid: BetaHoursGrid | null; blocks: { key: string; title: string; items: BetaClarifyItem[] }[] };

export async function getProgramLongReportData(
  client: SupabaseClient,
  input: { programId: string; teamId: string; views: readonly ProgramView[]; members: Member[]; locale: AppLocale; blockTitle: (key: string) => string; blockKeys: readonly string[] },
) {
  const chapters = programLongReportChapters(input.views);
  const has = (view: ProgramView) => input.views.includes(view);
  const [strengthRows, directionRows, valueRows, comparison, setup] = await Promise.all([
    has("strengths") ? Promise.all(input.members.map((m) => getProgramPersonStrengths(client, m.personId))) : Promise.resolve(null),
    has("direction")
      ? Promise.all(
          input.members.map(async (m) => {
            const { data, error } = await client.rpc("get_advisor_person_direction", { p_subject_user_id: m.personId });
            return error || !Array.isArray(data) ? [] : (data as { facet: string; statement: string }[]).map((row) => ({ facet: String(row.facet ?? ""), statement: String(row.statement ?? "") }));
          }),
        )
      : Promise.resolve(null),
    has("values") ? Promise.all(input.members.map((m) => getProgramPersonValues(client, m.personId))) : Promise.resolve(null),
    has("venture_compare") ? loadBetaComparison(client, input.teamId) : Promise.resolve(null),
    has("setup") ? getProgramConfirmedSetup(client, input.programId) : Promise.resolve([]),
  ]);

  const strengths: { people: TeamStrengthsPerson[]; ownShared: boolean } | null = chapters.strengths
    ? {
        ownShared: false,
        people: input.members.map((m, index) => ({
          personId: m.personId,
          name: m.name,
          isViewer: false,
          strengths: strengthRows?.[index] ?? [],
          direction: directionRows?.[index] ?? [],
        })),
      }
    : null;

  const values: { rows: TeamValueRow[]; sharing: { userId: string; name: string; shared: boolean; isSelf: boolean }[] } | null = valueRows
    ? {
        rows: input.members.flatMap((m, index) =>
          (valueRows[index] ?? []).flatMap((row) => {
            const value = personValue(row);
            return value ? [{ ...value, userId: m.personId, slot: row.slot }] : [];
          }),
        ),
        sharing: input.members.map((m, index) => ({ userId: m.personId, name: m.name, shared: (valueRows[index] ?? []).length > 0, isSelf: false })),
      }
    : null;

  let venture: Venture = { status: "waiting" };
  if (comparison && comparison.status === "ready") {
    const clarify = clarifyFromPeople(comparison.people, input.locale);
    venture = {
      status: "ready",
      hours: clarify.hours,
      hoursGrid: clarify.hoursGrid,
      blocks: input.blockKeys.flatMap((key) => {
        const items = clarify.items.filter((item) => item.blockKey === key);
        return items.length ? [{ key, title: input.blockTitle(key), items }] : [];
      }),
    };
  }

  // Dieselbe Form wie im Teambericht (bestaetigt von allen aktuellen Mitgliedern); die Pruefung macht get_program_confirmed_setup.
  const confirmedSetup = setup.map((item) => ({ item_key: item.itemKey, resolution_status: item.resolutionStatus, note: item.note, confirmed_at: item.confirmedAt }));

  return { chapters, strengths, values, venture, confirmedSetup };
}
