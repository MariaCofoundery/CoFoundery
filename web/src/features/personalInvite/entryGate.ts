import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { KODEX_TEXT_VERSION } from "@/features/kodex/kodex";

/**
 * Was der Einstieg (/welcome/reise) vor der Kartenreise noch klaeren muss (Etappe 1):
 *   1. Den Kodex bestaetigen - Pflicht fuer neue Konten.
 *   2. Die freiwillige Herkunftsfrage - nur, wenn noch keine Herkunft da ist (ueber einen Einladungslink oder ein
 *      Programm steht sie schon fest; "uebersprungen" zaehlt auch als Antwort und wird nie wieder gefragt).
 *
 * Fehler beim Lesen heissen: nicht blockieren. Wer den Kodex schon bestaetigt hat und wegen eines Lesefehlers noch
 * einmal gefragt wird, verliert nichts; wer wegen eines Fehlers durchgelassen wird, bestaetigt ihn spaeter auf der Startseite.
 */
export type EntryGate = { kodexAccepted: boolean; sourceKnown: boolean };

export async function getEntryGate(client: SupabaseClient): Promise<EntryGate> {
  const [accepted, source] = await Promise.all([
    Promise.resolve(client.rpc("has_accepted_community_code", { p_text_version: KODEX_TEXT_VERSION })).catch(() => null),
    Promise.resolve(client.rpc("get_my_signup_source")).catch(() => null),
  ]);
  const sourceValue = (source?.data as { source?: unknown } | null | undefined)?.source;
  return {
    // Bei einem Lesefehler (null/error) nicht blockieren.
    kodexAccepted: accepted === null || accepted.error ? true : accepted.data === true,
    sourceKnown: source === null || source.error ? true : typeof sourceValue === "string",
  };
}

/**
 * Fehlt vor der Reise noch etwas? Der Kodex immer; die Herkunftsfrage nur, wenn keine feststehende Herkunft da ist und
 * die Person nicht ueber die Einladung einer Organisation kommt (die gilt als Herkunft "Programm").
 * Dieselbe Regel gilt fuer /welcome/reise und fuer den klassischen Einstieg /welcome, damit dieser nichts umgeht.
 */
export function entryGateOpen(gate: EntryGate, orgInvite: boolean): boolean {
  return !gate.kodexAccepted || (!gate.sourceKnown && !orgInvite);
}
