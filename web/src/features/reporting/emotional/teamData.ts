import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import type { EcTeamPerson } from "@/features/reporting/emotional/teamModel";

type Client = Awaited<ReturnType<typeof createClient>>;
export type EcTeamData = { ownAreas: string[]; ownHasResult: boolean; people: EcTeamPerson[] };

/** Nur ueber get_ec_team: Die Datenbank entscheidet, was sichtbar ist (gegenseitig je Bereich, nur Mitglieder). */
export async function getEcTeam(client: Client, teamId: string): Promise<EcTeamData | null> {
  const { data, error } = await client.rpc("get_ec_team", { p_team_id: teamId });
  if (error || !data) return null;
  const raw = data as { own_areas: string[]; own_has_result: boolean; people: Array<{ person_id: string; name: string; is_viewer: boolean; has_result: boolean; visible_areas: string[]; answers: EcStoredAnswer[] }> };
  return {
    ownAreas: raw.own_areas ?? [],
    ownHasResult: Boolean(raw.own_has_result),
    people: (raw.people ?? []).map(p => ({ personId: p.person_id, name: p.name, isViewer: p.is_viewer, hasResult: p.has_result, visibleAreas: p.visible_areas ?? [], answers: p.answers ?? [] })),
  };
}
