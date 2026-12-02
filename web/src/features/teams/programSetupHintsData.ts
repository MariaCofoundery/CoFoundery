import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Founder Setup im Team-Arbeitsplatz (02.12.2026, Etappe 2): Stand je Thema (nur mit aktueller Zustimmung aller, nie Entwuerfe),
 * Vereinbartes und Hinweise der Begleitung. Alles kommt aus Funktionen, die selbst pruefen (Migration 20270608120000).
 */
export type SetupTopicStatus = "open" | "discussing" | "pending" | "confirmed";
export type SetupHintReply = { replyId: string; body: string; createdAt: string; author: string; fromTeam: boolean };
export type SetupHint = { hintId: string; programId: string; itemKey: string; body: string; createdAt: string; author: string; orgName: string; resolved: boolean; replies: SetupHintReply[] };
export type SetupBoardItem = {
  itemKey: string;
  status: SetupTopicStatus | null;
  confirmed: { resolutionStatus: string; note: string | null; documentationReference: string | null; confirmedAt: string } | null;
};
export type SetupBoard = { statusAllowed: boolean; items: SetupBoardItem[]; hints: SetupHint[] };

export function parseSetupHints(raw: unknown): SetupHint[] {
  return (Array.isArray(raw) ? raw : []).flatMap((row): SetupHint[] => {
    const r = (row ?? {}) as Record<string, unknown>;
    if (typeof r.hint_id !== "string" || typeof r.item_key !== "string") return [];
    return [{
      hintId: r.hint_id, programId: String(r.program_id ?? ""), itemKey: r.item_key, body: String(r.body ?? ""),
      createdAt: String(r.created_at ?? ""), author: String(r.author ?? ""), orgName: String(r.org_name ?? ""), resolved: r.resolved === true,
      replies: (Array.isArray(r.replies) ? r.replies : []).map((reply) => {
        const x = (reply ?? {}) as Record<string, unknown>;
        return { replyId: String(x.reply_id ?? ""), body: String(x.body ?? ""), createdAt: String(x.created_at ?? ""), author: String(x.author ?? ""), fromTeam: x.from_team === true };
      }),
    }];
  });
}

export async function getProgramSetupBoard(client: SupabaseClient, programId: string): Promise<SetupBoard | null> {
  const { data, error } = await client.rpc("get_program_setup_board", { p_program_id: programId });
  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  const items = (Array.isArray(r.items) ? r.items : []).flatMap((row): SetupBoardItem[] => {
    const x = (row ?? {}) as Record<string, unknown>;
    if (typeof x.item_key !== "string") return [];
    const c = (x.confirmed ?? null) as Record<string, unknown> | null;
    const status = ["open", "discussing", "pending", "confirmed"].includes(String(x.status)) ? (x.status as SetupTopicStatus) : null;
    return [{
      itemKey: x.item_key,
      status,
      confirmed: c ? { resolutionStatus: String(c.resolution_status ?? ""), note: (c.note as string | null) ?? null, documentationReference: (c.documentation_reference as string | null) ?? null, confirmedAt: String(c.confirmed_at ?? "") } : null,
    }];
  });
  return { statusAllowed: r.status_allowed === true, items, hints: parseSetupHints(r.hints) };
}

export async function getTeamSetupHints(client: SupabaseClient, teamId: string, itemKey?: string): Promise<SetupHint[]> {
  const { data, error } = await client.rpc("get_team_setup_hints", { p_team_id: teamId, p_item_key: itemKey ?? null });
  return error ? [] : parseSetupHints(data);
}

export async function getMyProgramReconsent(client: SupabaseClient): Promise<{ programId: string; orgName: string }[]> {
  const { data, error } = await client.rpc("get_my_program_reconsent");
  if (error) return [];
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({ programId: String(row.program_id), orgName: String(row.org_name ?? "") }));
}
