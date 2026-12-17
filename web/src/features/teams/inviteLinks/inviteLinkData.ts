import type { SupabaseClient } from "@supabase/supabase-js";
import type { TeamInviteLink } from "@/features/teams/inviteLinks/inviteLinkModel";

/** Die Einladungslinks eines Teams der letzten 30 Tage (RLS: nur Mitglieder, ohne Hash). */
export async function listTeamInviteLinks(client: SupabaseClient, teamId: string): Promise<TeamInviteLink[]> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await client
    .from("founder_team_invite_links")
    .select("id, created_by_user_id, created_at, expires_at, revoked_at, claimed_by_user_id, claimed_at")
    .eq("team_id", teamId)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error || !data) return [];
  return (data as Record<string, string | null>[]).map((row) => ({
    id: String(row.id),
    createdBy: String(row.created_by_user_id),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    revokedAt: row.revoked_at ?? null,
    claimedAt: row.claimed_at ?? null,
    claimedBy: row.claimed_by_user_id ?? null,
  }));
}
