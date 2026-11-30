import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { answerContextFor } from "@/features/modules/ventureBeta/answerContext";
import { answerText } from "@/features/modules/ventureBeta/answerText";
import { compareBeta } from "@/features/modules/ventureBeta/compare";
import { classOfResult } from "@/features/modules/ventureBeta/reportSummary";
import { BETA_BLOCKS, findBetaItem } from "@/features/modules/ventureBeta/registry";
import { loadBetaComparison, loadBetaReadiness } from "@/features/modules/ventureBeta/teamData";
import type { AppLocale } from "@/i18n/config";

/**
 * Was am Vorhaben vorher besprochen werden sollte - aus dem Teamvergleich der Beta (die einzige Fassung seit 12.11.2026).
 *
 * Nur wenn die Datenbank den Vergleich freigibt (alle aktuellen Mitglieder haben abgegeben UND geteilt) und nur die Punkte, die der
 * Bericht selbst als "klären" oder "Gesprächsimpuls" einstuft. Keine Wertung, nur Anlässe; die Antworten stehen mit Namen, wie im Bericht.
 * Die privaten Betragsfelder kommen hier gar nicht an (die Allowlist der Datenbank lässt sie nicht durch).
 */
export type BetaClarifyItem = {
  itemId: string;
  kind: "clarify" | "talk";
  blockKey: string;
  prompt: string;
  answers: { name: string; text: string }[];
};

export type BetaClarifyResult = { status: "ready"; items: BetaClarifyItem[] } | { status: "waiting" };

export async function loadBetaClarifyItems(client: SupabaseClient, teamId: string, locale: AppLocale): Promise<BetaClarifyResult> {
  const readiness = await loadBetaReadiness(client, teamId);
  if (!readiness || readiness.status !== "ready") return { status: "waiting" };
  const comparison = await loadBetaComparison(client, teamId);
  if (!comparison || comparison.status !== "ready") return { status: "waiting" };
  const ctx = answerContextFor(locale);
  const blockOf = (itemId: string) => BETA_BLOCKS.find((block) => (block.itemIds as readonly string[]).includes(itemId))?.key ?? "";
  const items = compareBeta(comparison.people).flatMap((result) => {
    const cls = classOfResult(result);
    if (cls !== "clarify" && cls !== "talk") return [];
    const item = findBetaItem(result.itemId);
    if (!item) return [];
    return [
      {
        itemId: result.itemId,
        kind: cls,
        blockKey: blockOf(result.itemId),
        prompt: ctx.show(item.prompt),
        answers: result.cells.map((cell) => ({ name: cell.name, text: answerText(item, cell.answer, ctx) })).filter((a) => a.text),
      },
    ];
  });
  return { status: "ready", items };
}
