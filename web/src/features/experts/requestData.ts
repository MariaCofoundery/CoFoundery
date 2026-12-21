import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { parseDirectory, parseFeedback, parseMyRequests } from "@/features/experts/requestModel";

/** Lesen fuer die Tuer Fachleute (20270701120000). Fehler fuehren zu leeren Listen, nie zu fremden Daten. */

export async function getExpertsDoorOpen(client: SupabaseClient): Promise<boolean> {
  const { data, error } = await client.rpc("get_experts_door_open");
  return !error && data === true;
}

export async function getExpertDirectory(client: SupabaseClient) {
  const { data, error } = await client.rpc("get_expert_directory");
  return error ? [] : parseDirectory(data);
}

export async function getMyExpertRequests(client: SupabaseClient) {
  const { data, error } = await client.rpc("get_my_expert_requests");
  return error ? { sent: [], received: [] } : parseMyRequests(data);
}

export async function getExpertFeedback(client: SupabaseClient, userId: string) {
  const { data, error } = await client.rpc("get_expert_feedback", { p_user: userId });
  return error ? [] : parseFeedback(data);
}

/** Die eigenen, nicht archivierten Teams fuer "allein oder als Team". */
export async function getMyActiveTeams(client: SupabaseClient, userId: string): Promise<{ id: string; name: string }[]> {
  const { data: memberships, error } = await client.from("founder_team_members").select("team_id").eq("user_id", userId);
  if (error || !memberships?.length) return [];
  const ids = memberships.map((row) => row.team_id as string);
  const { data: teams } = await client.from("founder_teams").select("id, name, archived_at").in("id", ids);
  return (teams ?? [])
    .filter((team) => !team.archived_at && typeof team.name === "string")
    .map((team) => ({ id: team.id as string, name: team.name as string }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
