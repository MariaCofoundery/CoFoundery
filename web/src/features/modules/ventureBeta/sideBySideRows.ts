import { answerContextFor } from "@/features/modules/ventureBeta/answerContext";
import { answerText } from "@/features/modules/ventureBeta/answerText";
import { compareBeta } from "@/features/modules/ventureBeta/compare";
import { classOfResult } from "@/features/modules/ventureBeta/reportSummary";
import { BETA_FOLLOW_UP_IDS, findBetaItem } from "@/features/modules/ventureBeta/registry";
import type { TradeoffsComparisonPerson } from "@/features/modules/tradeoffs/teamParse";
import type { AppLocale } from "@/i18n/config";

/**
 * Die Vorhaben-Zeilen fuer „Nebeneinander“ auf der Teamseite (07.12.2026, Beta 2): je Frage ein Wort je Person, in der Reihenfolge der
 * Mitgliederliste. Dieselbe Rechnung wie der Vorhaben-Vergleich (`compareBeta`), nichts neu bewertet; der Ton ist nur die Klasse des
 * Vergleichs („gleich“, „verschieden“, „besprechen“). Eine Anschlussfrage, die eine Person nicht bekommen hat, steht bei ihr als „–“,
 * und wenn nur eine Person sie bekommen hat, gibt es keinen Ton. Nur Bloecke der Team-Allowlist kommen hier an (keine privaten Betraege).
 */
export const VENTURE_SIDE_ITEMS = ["A02", "C07", "C08", "C11", "C09", "C05", "M01"] as const;

export type VentureSideRow = { itemId: string; words: string[]; tone: "same" | "different" | "clarify" | null };

export function ventureSideBySideRows(people: readonly TradeoffsComparisonPerson[], rosterIds: readonly string[], locale: AppLocale): VentureSideRow[] {
  const ctx = answerContextFor(locale);
  const results = compareBeta(people);
  const hours = locale === "en" ? "h/week" : "Std./Woche";
  return VENTURE_SIDE_ITEMS.flatMap((itemId) => {
    const item = findBetaItem(itemId);
    const result = results.find((entry) => entry.itemId === itemId);
    if (!item || !result) return [];
    const words = rosterIds.map((id) => {
      const cell = result.cells.find((entry) => entry.personId === id);
      if (!cell) return "–";
      const text = answerText(item, cell.answer, ctx);
      return text && cell.answer.kind === "option" && /^C0[789]$/.test(itemId) ? `${text} ${hours}` : text || "–";
    });
    const single = (BETA_FOLLOW_UP_IDS as readonly string[]).includes(itemId) && result.cells.length < 2;
    const cls = classOfResult(result);
    const tone = single ? null : cls === "agreed" ? "same" : cls === "clarify" ? "clarify" : "different";
    return [{ itemId, words, tone }];
  });
}
