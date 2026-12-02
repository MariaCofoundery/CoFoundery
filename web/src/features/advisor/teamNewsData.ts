import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * "Neu bei deinen Teams" (02.12.2026, Etappe 3): die ungelesenen Hinweise der Begleitung zu ihren Teams im Programm. Es sind die eigenen Zeilen aus
 * `in_app_notices` (Zeilensicherheit: nur die eigenen); sie nennen keine Inhalte. Das Team steht nicht in der Zeile, sondern kommt aus dem Pfad.
 */
export const TEAM_NEWS_KINDS = ["program_team_active", "program_compare_ready", "program_setup_confirmed", "program_step_overdue", "program_setup_hint_reply"] as const;
export type TeamNewsKind = (typeof TEAM_NEWS_KINDS)[number];
export type TeamNewsItem = { id: string; kind: TeamNewsKind; path: string; createdAt: string; programId: string | null };

const PROGRAM_IN_PATH = /^\/advisor\/teams\/([0-9a-f-]{36})(?:\/|$)/;

export function programIdOfPath(path: string): string | null {
  return PROGRAM_IN_PATH.exec(path)?.[1] ?? null;
}

export async function getTeamNews(client: SupabaseClient, limit = 6): Promise<{ items: TeamNewsItem[]; more: number }> {
  const { data, error } = await client
    .from("in_app_notices")
    .select("id, kind, path, created_at")
    .is("read_at", null)
    .in("kind", [...TEAM_NEWS_KINDS])
    .order("created_at", { ascending: false })
    .limit(limit + 20);
  if (error || !data) return { items: [], more: 0 };
  const all = data.map((row): TeamNewsItem => ({ id: row.id as string, kind: row.kind as TeamNewsKind, path: row.path as string, createdAt: row.created_at as string, programId: programIdOfPath(row.path as string) }));
  return { items: all.slice(0, limit), more: Math.max(0, all.length - limit) };
}
