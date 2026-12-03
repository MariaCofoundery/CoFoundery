import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * Loeschregel fuer die Adressen aus Einladungsmails (03.12.2026, Migration 20270611120000): taeglich weg, sobald der Code oder Link
 * nicht mehr gilt und die Mail mindestens 30 Tage alt ist, spaetestens mit dem Programmende. Die Regel steht in der Datenbank
 * (`purge_program_invite_recipients`); hier steht nur der Aufruf mit dem Dienstschluessel, die Antwort nennt nur eine Zahl.
 */
export type ProgramInvitePurgeResult = { ok: true; deleted: number } | { ok: false; reason: "missing_service_role" | "purge_failed" };

export async function runProgramInvitePurge(): Promise<ProgramInvitePurgeResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { ok: false, reason: "missing_service_role" };
  const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await client.rpc("purge_program_invite_recipients");
  if (error) return { ok: false, reason: "purge_failed" };
  return { ok: true, deleted: Number(data ?? 0) };
}
