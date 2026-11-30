import { answerText } from "@/features/modules/ventureBeta/answerText";
import { parseAnswer } from "@/features/modules/ventureBeta/compare";
import { answerContextFor } from "@/features/modules/ventureBeta/answerContext";
import { BETA_BLOCKS, findBetaItem, isBetaPrivateBlock } from "@/features/modules/ventureBeta/registry";
import type { AppLocale } from "@/i18n/config";

/**
 * Die eigenen Antworten der Venture-Alignment-Beta als Zeilen je Block - für die Karte "So willst du gründen" auf der Profilseite.
 *
 * Dieselben festen Satzvorlagen wie die eigene Zusammenfassung der Beta (`ventureBeta.summary.<ID>`), nichts verrechnet, keine Wertung.
 * Die privaten Betragsfelder (M01p, M02p) stehen NICHT hier: Sie sind "nur für dich" in der Beta selbst und gehören nicht auf eine Karte,
 * die weitergereicht werden könnte. Bewusst ohne server-only: eine reine Umformung, die ein Test ohne Server prüfen kann.
 */
export type BetaCardBlock = { key: string; title: string; lines: string[] };
type Row = { block_id: string; value: Record<string, unknown> | null; missing_code: string | null };

export function betaCardBlocks(
  rows: readonly Row[],
  translate: (key: string, values?: Record<string, string>) => string,
  locale: AppLocale,
): BetaCardBlock[] {
  const ctx = answerContextFor(locale);
  const lineOf = (itemId: string) => {
    if (isBetaPrivateBlock(itemId)) return null;
    const item = findBetaItem(itemId);
    const row = rows.find((candidate) => candidate.block_id === itemId);
    if (!item || !row) return null;
    const text = answerText(item, parseAnswer({ value: row.value, missing_reason: row.missing_code }), ctx);
    return text ? translate(`summary.${itemId}`, { answer: text }) : null;
  };
  return BETA_BLOCKS.flatMap((block) => {
    const lines = block.itemIds.map(lineOf).filter((line): line is string => Boolean(line));
    return lines.length > 0 ? [{ key: block.key, title: translate(`blocks.${block.key}.title`), lines }] : [];
  });
}
