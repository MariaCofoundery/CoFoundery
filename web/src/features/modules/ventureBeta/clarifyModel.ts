import { answerContextFor } from "@/features/modules/ventureBeta/answerContext";
import { answerText } from "@/features/modules/ventureBeta/answerText";
import { compareBeta } from "@/features/modules/ventureBeta/compare";
import { classOfResult } from "@/features/modules/ventureBeta/reportSummary";
import { BETA_BLOCKS, findBetaItem } from "@/features/modules/ventureBeta/registry";
import type { TradeoffsComparisonPerson } from "@/features/modules/tradeoffs/teamParse";
import type { AppLocale } from "@/i18n/config";

/**
 * Die reine Rechnung hinter "Was am Vorhaben vorher besprochen werden sollte" - ohne Datenbank, damit der echte Bericht (`clarify.ts`)
 * und der Beispielbericht (erfundene Antworten) GENAU dieselbe Logik nutzen (Durchsicht 30.11.2026: vorher stand im Beispiel von Hand
 * etwas anderes als in Annas eigenen Antworten).
 */
export type BetaClarifyItem = {
  itemId: string;
  kind: "clarify" | "talk";
  blockKey: string;
  prompt: string;
  answers: { name: string; text: string }[];
};

export function clarifyFromPeople(people: readonly TradeoffsComparisonPerson[], locale: AppLocale): { items: BetaClarifyItem[]; hours: { name: string; text: string }[] | null } {
  const ctx = answerContextFor(locale);
  const blockOf = (itemId: string) => BETA_BLOCKS.find((block) => (block.itemIds as readonly string[]).includes(itemId))?.key ?? "";
  const results = compareBeta(people);
  // Beta 2: die eigenen Stunden als Stufe (C07) - als Satzteil mit Einheit, damit „31–40“ nicht allein dasteht.
  const hoursItem = findBetaItem("C07");
  const hoursResult = results.find((result) => result.itemId === "C07");
  const hours = hoursItem && hoursResult
    ? hoursResult.cells
        .map((cell) => {
          const text = answerText(hoursItem, cell.answer, ctx);
          return { name: cell.name, text: text && cell.answer.kind === "option" ? `${text} ${locale === "en" ? "h/week" : "Std./Woche"}` : text };
        })
        .filter((a) => a.text)
    : null;
  const items = results.flatMap((result) => {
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
  return { items, hours: hours && hours.length > 0 ? hours : null };
}
