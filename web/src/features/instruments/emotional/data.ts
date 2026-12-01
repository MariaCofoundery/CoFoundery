import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";

export type EcRun = {
  run_id: string;
  instrument_id: "founder-emotional-competence-v1";
  started_at: string;
  submitted_at: string | null;
  strain_decision: "consented" | "declined" | null;
  strain_decided_at: string | null;
  answers: EcStoredAnswer[];
  strain_answers: EcStoredAnswer[];
};
/** `current`: juengster Durchgang (auch laufend). `submitted`: juengster abgeschlossener, fuer den Bericht. */
export type EcState = { current: EcRun | null; submitted: EcRun | null };

/** Nur der eigene Stand; andere lesen hier nie etwas (die Datenbank liefert nur auth.uid()). */
export async function getMyEmotionalCompetence(): Promise<EcState> {
  const client = await createClient();
  const { data, error } = await client.rpc("get_my_emotional_competence");
  if (error) throw new Error("ec_load_failed");
  const state = (data ?? {}) as Partial<EcState>;
  return { current: state.current ?? null, submitted: state.submitted ?? null };
}

type Client = Awaited<ReturnType<typeof createClient>>;
/**
 * Stand fuer Align und das Dashboard: fertig, sobald es einen abgeschlossenen Durchgang gibt; angefangen bei einem
 * offenen. Liest nur die eigenen Zeilen von `ec_runs` (RLS), keine Antworten.
 */
export async function getEmotionalCompetencePartState(client: Client, userId: string): Promise<"done" | "started" | "open"> {
  const { data, error } = await client.from("ec_runs").select("submitted_at").eq("user_id", userId).limit(20);
  if (error || !data) return "open";
  if (data.some(row => row.submitted_at)) return "done";
  return data.length > 0 ? "started" : "open";
}
