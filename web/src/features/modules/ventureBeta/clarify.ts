import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { clarifyFromPeople } from "@/features/modules/ventureBeta/clarifyModel";
import { loadBetaComparison, loadBetaReadiness } from "@/features/modules/ventureBeta/teamData";
import type { AppLocale } from "@/i18n/config";

/**
 * Was am Vorhaben vorher besprochen werden sollte - aus dem Teamvergleich der Beta (die einzige Fassung seit 12.11.2026).
 *
 * Nur wenn die Datenbank den Vergleich freigibt (alle aktuellen Mitglieder haben abgegeben UND geteilt) und nur die Punkte, die der
 * Bericht selbst als "klären" oder "Gesprächsimpuls" einstuft. Keine Wertung, nur Anlässe; die Antworten stehen mit Namen, wie im Bericht.
 * Die privaten Betragsfelder kommen hier gar nicht an (die Allowlist der Datenbank lässt sie nicht durch).
 */
export type { BetaClarifyItem } from "@/features/modules/ventureBeta/clarifyModel";
import type { BetaClarifyItem, BetaHoursGrid } from "@/features/modules/ventureBeta/clarifyModel";

/** `hours`: die Zeit je Person (C01) aus dem VOLLEN Vergleich - auch wenn sich alle einig sind (Durchsicht 30.11.2026, Stundenleiste im Langbericht). */
export type BetaClarifyResult = { status: "ready"; items: BetaClarifyItem[]; hours: { name: string; text: string }[] | null; hoursGrid: BetaHoursGrid | null } | { status: "waiting" };

export async function loadBetaClarifyItems(client: SupabaseClient, teamId: string, locale: AppLocale): Promise<BetaClarifyResult> {
  const readiness = await loadBetaReadiness(client, teamId);
  if (!readiness || readiness.status !== "ready") return { status: "waiting" };
  const comparison = await loadBetaComparison(client, teamId);
  if (!comparison || comparison.status !== "ready") return { status: "waiting" };
  return { status: "ready", ...clarifyFromPeople(comparison.people, locale) };
}
