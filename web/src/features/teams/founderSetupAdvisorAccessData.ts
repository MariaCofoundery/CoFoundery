import "server-only";

import { createClient } from "@/lib/supabase/server";
import { buildFounderSetupAdvisorAccess, type FounderSetupAdvisorAccess, type FounderSetupAdvisorAccessRow } from "@/features/teams/founderSetupAdvisorAccessModel";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
type SupabaseLikeClient = Pick<SupabaseServerClient, "rpc">;

export async function getFounderSetupAdvisorAccess(
  teamId: string,
  client?: SupabaseLikeClient
): Promise<FounderSetupAdvisorAccess[]> {
  const normalizedTeamId = teamId.trim();
  if (!normalizedTeamId) return [];
  const supabase = client ?? (await createClient());
  const { data, error } = await supabase.rpc("get_founder_team_advisor_setup_access", {
    p_team_id: normalizedTeamId,
  });
  // Additive rollout fallback: the Founder Setup remains usable before the DB migration lands.
  if (error || !data) return [];
  return buildFounderSetupAdvisorAccess(data as FounderSetupAdvisorAccessRow[]);
}
