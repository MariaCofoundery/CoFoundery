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

/**
 * Die wichtigsten Angaben der Beta als Kacheln und Kurzsätze für die Karte "So willst du gründen": Zahlen und Beträge als Kachel, Wahlantworten
 * als kurzer Satz (bei langen Beschriftungen bis zum Doppelpunkt). Dieselben eigenen Antworten wie die Blöcke, nichts verrechnet, kein Wert.
 * Die privaten Betragsfelder (M01p, M02p) kommen nicht vor.
 */
export type BetaCardFigure = { id: string; value: string; unit: string | null };
export type BetaCardChip = { id: string; text: string; /** Wie viele Antworten gewaehlt sind (Einzahl/Mehrzahl der Beschriftung). */ count: number };

// Beta 2: Stunden als Stufen (C07, C09) - als Kachel mit der Stufe („31–40“), die Einheit steht in der Beschriftung.
const FIGURE_IDS = ["C07", "C09", "M03"] as const;
const CHIP_IDS = ["Z01", "F02", "O01", "M01", "M02"] as const;

export function betaCardFacts(rows: readonly Row[], locale: AppLocale): { figures: BetaCardFigure[]; chips: BetaCardChip[] } {
  const ctx = answerContextFor(locale);
  const parsed = (itemId: string) => {
    const item = findBetaItem(itemId);
    const row = rows.find((candidate) => candidate.block_id === itemId);
    if (!item || !row) return null;
    return { item, answer: parseAnswer({ value: row.value, missing_reason: row.missing_code }) };
  };
  const short = (text: string) => {
    const head = text.split(":")[0]!.trim();
    return head.length > 3 ? head : text;
  };
  const figures = FIGURE_IDS.flatMap((id) => {
    const entry = parsed(id);
    if (!entry) return [];
    const { item, answer } = entry;
    if (answer.kind === "number") {
      const value = answer.to !== undefined && answer.to !== answer.number ? `${answer.number}–${answer.to}` : String(answer.number);
      return [{ id, value, unit: answer.unit || null }];
    }
    if (answer.kind === "option") {
      const text = answerText(item, answer, ctx);
      return text ? [{ id, value: short(text), unit: null }] : [];
    }
    return [];
  });
  const chips = CHIP_IDS.flatMap((id) => {
    const entry = parsed(id);
    if (!entry) return [];
    const { item, answer } = entry;
    if (answer.kind === "options") {
      const labels = answer.optionIds
        .slice(0, 2)
        .map((optionId) => item.options.find((option) => option.optionId === optionId)?.label)
        .filter((label): label is string => Boolean(label))
        .map((label) => short(ctx.show(label)));
      return labels.length ? [{ id, text: labels.join(" · "), count: answer.optionIds.length }] : [];
    }
    if (answer.kind === "option") {
      const text = answerText(item, answer, ctx);
      return text ? [{ id, text: short(text), count: 1 }] : [];
    }
    return [];
  });
  return { figures, chips };
}
