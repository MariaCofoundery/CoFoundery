import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Zettel der Begleitung (09.12.2026, Migration 20270622120000): Lesen nur ueber Funktionen, die selbst pruefen - die Begleitung ueber
 * `list_program_notes` (eigene, „Begleitung“ und „Team“ ihres Programms), das Team ueber `get_team_program_notes` (nur „Team“).
 */
export type NoteVisibility = "me" | "org" | "team";
export type ProgramNote = {
  id: string; programId: string; teamId: string; teamName: string; visibility: NoteVisibility; topic: string | null; body: string;
  done: boolean; createdAt: string; updatedAt: string; sharedAt: string | null; author: string; isMine: boolean;
};
export type TeamProgramNote = { id: string; topic: string | null; body: string; sharedAt: string | null; author: string; orgName: string };

const visibilityOf = (value: unknown): NoteVisibility => (value === "org" || value === "team" ? value : "me");

export function parseProgramNotes(raw: unknown): ProgramNote[] {
  return (Array.isArray(raw) ? raw : []).flatMap((row): ProgramNote[] => {
    const r = (row ?? {}) as Record<string, unknown>;
    if (typeof r.id !== "string" || typeof r.program_id !== "string") return [];
    return [{
      id: r.id, programId: r.program_id, teamId: String(r.team_id ?? ""), teamName: String(r.team_name ?? ""), visibility: visibilityOf(r.visibility),
      topic: typeof r.topic === "string" && r.topic ? r.topic : null, body: String(r.body ?? ""), done: r.done === true,
      createdAt: String(r.created_at ?? ""), updatedAt: String(r.updated_at ?? ""), sharedAt: typeof r.shared_at === "string" ? r.shared_at : null,
      author: String(r.author ?? ""), isMine: r.is_mine === true,
    }];
  });
}

export function parseTeamProgramNotes(raw: unknown): TeamProgramNote[] {
  return (Array.isArray(raw) ? raw : []).flatMap((row): TeamProgramNote[] => {
    const r = (row ?? {}) as Record<string, unknown>;
    if (typeof r.id !== "string") return [];
    return [{ id: r.id, topic: typeof r.topic === "string" && r.topic ? r.topic : null, body: String(r.body ?? ""), sharedAt: typeof r.shared_at === "string" ? r.shared_at : null, author: String(r.author ?? ""), orgName: String(r.org_name ?? "") }];
  });
}

export async function listProgramNotes(client: SupabaseClient, programId: string | null = null): Promise<ProgramNote[]> {
  const { data, error } = await client.rpc("list_program_notes", { p_program_id: programId });
  return error ? [] : parseProgramNotes(data);
}

export async function getTeamProgramNotes(client: SupabaseClient, teamId: string): Promise<TeamProgramNote[]> {
  const { data, error } = await client.rpc("get_team_program_notes", { p_team_id: teamId });
  return error ? [] : parseTeamProgramNotes(data);
}
