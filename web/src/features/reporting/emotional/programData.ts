import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";

/**
 * Emotionale Kompetenzen einer Person fuer das Programm (seit 02.12.2026): nur ueber `get_program_person_emotional`, die selbst prueft
 * (Zustimmung, Liste, Programmende) und nur die sechs teilbaren Bereiche liefert - nie Block 8, nie Vertrauen, nie Kontrollfragen.
 */
export type ProgramEmotional = { submittedAt: string | null; answers: EcStoredAnswer[] };

export async function getProgramPersonEmotional(client: SupabaseClient, personId: string): Promise<ProgramEmotional | null> {
  const { data, error } = await client.rpc("get_program_person_emotional", { p_person_id: personId });
  if (error || !data) return null;
  const r = data as { submitted_at?: string | null; answers?: EcStoredAnswer[] };
  return { submittedAt: r.submitted_at ?? null, answers: Array.isArray(r.answers) ? r.answers : [] };
}
