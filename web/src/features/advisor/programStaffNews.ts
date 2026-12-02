import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * "Neu bei deinen Teams" (02.12.2026, Etappe 3): der taegliche Lauf, der meldet, was sich nicht sofort ausloesen laesst (Teamvergleich bereit,
 * Frist vorbei) und was verpasst wurde. Die Regeln stehen in der Datenbank (`prepare_program_staff_news`, Migration 20270609120000): nur aktive
 * Programme, hoechstens einmal je Ereignis, nur an die Begleitung. Hier steht nur der Aufruf; die Antwort nennt nur eine Zahl.
 * Eine Mail gibt es dafuer nicht - die Hinweise stehen in der Glocke, im Postfach und in der Morgenuebersicht.
 */
export type ProgramStaffNewsResult = { ok: true; created: number } | { ok: false; reason: "missing_service_role" | "prepare_failed" };

export async function runProgramStaffNews(): Promise<ProgramStaffNewsResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { ok: false, reason: "missing_service_role" };
  const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await client.rpc("prepare_program_staff_news", { p_notify: true });
  if (error) return { ok: false, reason: "prepare_failed" };
  return { ok: true, created: Number(data ?? 0) };
}
