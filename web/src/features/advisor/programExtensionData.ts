import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Programm verlängern (Migration 20270523120000): Die Organisation schlägt ein neues Ende vor, jede aktuelle Teamperson entscheidet einzeln.
 * Die Listen kommen aus Funktionen, die nur zeigen, was die Person sehen darf: Teamleute ihre offenen Vorschläge (nur WIE VIELE noch
 * fehlen, nie wer), die Organisation den letzten Vorschlag zu einem Programm.
 */
export type MyProgramExtension = {
  extensionId: string;
  programId: string;
  orgName: string | null;
  previousEnd: string;
  proposedEnd: string;
  note: string | null;
  myDecision: "pending" | "approved" | "declined";
  pendingCount: number;
};

export type OrgProgramExtension = {
  extensionId: string;
  status: "open" | "approved" | "declined" | "withdrawn";
  proposedEnd: string;
  previousEnd: string;
  pendingCount: number;
  closedAt: string | null;
};

export async function getMyProgramExtensions(client: SupabaseClient): Promise<MyProgramExtension[]> {
  const { data, error } = await client.rpc("get_my_program_extensions");
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map((row) => ({
    extensionId: row.extension_id as string,
    programId: row.program_id as string,
    orgName: (row.org_name as string) ?? null,
    previousEnd: row.previous_end as string,
    proposedEnd: row.proposed_end as string,
    note: (row.note as string) ?? null,
    myDecision: row.my_decision as MyProgramExtension["myDecision"],
    pendingCount: Number(row.pending_count ?? 0),
  }));
}

export async function getOrgProgramExtension(client: SupabaseClient, programId: string): Promise<OrgProgramExtension | null> {
  const { data, error } = await client.rpc("get_org_program_extension", { p_program_id: programId });
  const row = (data as Record<string, unknown>[] | null)?.[0];
  if (error || !row) return null;
  return {
    extensionId: row.extension_id as string,
    status: row.status as OrgProgramExtension["status"],
    proposedEnd: row.proposed_end as string,
    previousEnd: row.previous_end as string,
    pendingCount: Number(row.pending_count ?? 0),
    closedAt: (row.closed_at as string) ?? null,
  };
}

/** Das heutige Ende des Programms (nur für die Organisation, die es verwalten darf). */
export async function getOrgProgramEnd(client: SupabaseClient, programId: string): Promise<string | null> {
  const { data, error } = await client.rpc("get_org_program_end", { p_program_id: programId });
  return error || typeof data !== "string" ? null : data;
}
