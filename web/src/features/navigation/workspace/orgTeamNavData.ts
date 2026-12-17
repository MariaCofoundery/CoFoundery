import type { createClient } from "@/lib/supabase/server";
import type { OrgNavTeam } from "@/features/navigation/workspace/workspaceNav";

type Client = Awaited<ReturnType<typeof createClient>>;

export function parseOrgNavTeams(rows: unknown): OrgNavTeam[] {
  return ((Array.isArray(rows) ? rows : []) as Record<string, unknown>[])
    .filter((row) => typeof row.program_id === "string")
    .map((row) => ({
      programId: row.program_id as string,
      name: typeof row.team_name === "string" && row.team_name.trim() ? row.team_name.trim() : null,
      mine: row.is_contact === true,
      canManage: row.can_manage === true,
      views: Array.isArray(row.views) ? (row.views as unknown[]).filter((view): view is string => typeof view === "string") : [],
    }));
}

/**
 * Die Teams je Organisation fuer die Begleiter-Leiste (get_org_team_nav, 20270625120000): dieselbe Sichtbarkeit wie die Teamliste.
 * Gaeste bekommen keine Teams. Ein Lesefehler laesst die Leiste ohne Teams - nie ohne Leiste.
 */
export async function loadOrgNavTeams(client: Client, orgs: { id: string; role?: string }[]): Promise<Record<string, OrgNavTeam[]>> {
  const entries = await Promise.all(
    orgs
      .filter((org) => org.role !== "guest")
      .map(async (org) => {
        const { data, error } = await client.rpc("get_org_team_nav", { p_org_id: org.id });
        return [org.id, error ? [] : parseOrgNavTeams(data)] as const;
      }),
  );
  return Object.fromEntries(entries);
}
