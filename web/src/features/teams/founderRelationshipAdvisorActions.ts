"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function homebaseHref(teamId: string, result: "success" | "error") {
  return `/teams/${encodeURIComponent(teamId)}?advisor=${result}#relationship-advisor-access`;
}

/**
 * Einen frueheren Advisor-Zugang beenden. Die Datenbank prueft, dass nur ein
 * Founder des Paars das darf (`revoke_relationship_advisor`, security definer).
 */
export async function revokeRelationshipAdvisorFromTeamAction(
  teamId: string,
  relationshipId: string,
  advisorEntryId: string
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(homebaseHref(teamId, "error"));
  const { data, error } = await supabase.rpc("revoke_relationship_advisor", {
    p_advisor_id: advisorEntryId,
    p_relationship_id: relationshipId,
  });
  revalidatePath(`/teams/${teamId}`);
  redirect(homebaseHref(teamId, error || !data ? "error" : "success"));
}
