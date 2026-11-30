import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * Der Lauf, der sieben Tage vor einem Programmende einen Hinweis in der App anlegt (Teamleute und Kontaktpersonen der Organisation).
 * Die Regeln stehen in der Datenbank (`prepare_program_end_reminders`, Migration 20270523120000): einmal je Programmende, nur für aktive
 * Programme. Hier steht nur der Aufruf. Er läuft im bestehenden täglichen Lauf mit (`/api/cron/connect-suggestions`; Vercel Hobby erlaubt
 * nur zwei Zeitpläne). Die Antwort nennt nur eine Zahl.
 */
export type ProgramEndReminderResult = { ok: true; created: number } | { ok: false; reason: "missing_service_role" | "prepare_failed" };

export async function runProgramEndReminders(): Promise<ProgramEndReminderResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { ok: false, reason: "missing_service_role" };
  const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await client.rpc("prepare_program_end_reminders");
  if (error) return { ok: false, reason: "prepare_failed" };
  return { ok: true, created: Number(data ?? 0) };
}
