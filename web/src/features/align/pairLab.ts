import "server-only";

import { redirect } from "next/navigation";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export type PairLab = "commitment-lab" | "test-project";

/**
 * Das Paar fuer ein Paar-Labor aufloesen (Commitment Lab, Testprojekt) - Align-Aufraeumen 11/2026.
 *
 * Beide Labore gehoeren zu EINEM Paar (`relationshipId`); darum gab es unter `/teams/<id>/commitment-lab` und `.../test-project`
 * keine Seite, obwohl die Align-Uebersicht dorthin verlinkte (404). Hier: genau ein Paar -> weiter dorthin (redirect); sonst die
 * Paare der angemeldeten Person fuer eine Auswahl. `null` heisst: keine Mitgliedschaft - die Seite zeigt dann `TeamUnavailable`.
 * Es werden nur Paare der eigenen Person gelesen und nie etwas aus dem Labor.
 */
export async function loadPairLab(teamId: string, lab: PairLab): Promise<{ pairs: { id: string; name: string }[] } | null> {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/teams/${teamId}/${lab}`)}`);
  const supabase = await createClient();

  const member = await supabase.from("founder_team_members").select("user_id").eq("team_id", teamId).eq("user_id", user.id).maybeSingle();
  if (member.error || !member.data) return null;

  const rows = await supabase
    .from("relationships")
    .select("id, user_a_id, user_b_id")
    .eq("founder_team_id", teamId)
    .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`);
  const pairs = ((rows.data ?? []) as { id: string; user_a_id: string; user_b_id: string }[]).map((row) => ({
    id: row.id,
    partnerId: row.user_a_id === user.id ? row.user_b_id : row.user_a_id,
  }));

  if (pairs.length === 1) redirect(`/teams/${encodeURIComponent(teamId)}/${lab}/${encodeURIComponent(pairs[0].id)}`);

  let names = new Map<string, string>();
  if (pairs.length > 1) {
    const presentations = await supabase.rpc("get_founder_team_member_presentations", { p_team_id: teamId });
    names = new Map(((presentations.data ?? []) as { user_id: string; display_name: string | null }[]).map((row) => [row.user_id, row.display_name?.trim() || ""]));
  }
  return { pairs: pairs.map((pair) => ({ id: pair.id, name: names.get(pair.partnerId) || "—" })) };
}
