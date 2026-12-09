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

/**
 * Das Stundenbild (09.12.2026): je Person die Stufe, die sie selbst einbringen kann (C07), und die Stufe, die sie von jeder anderen Person
 * erwartet (C09) - als Index in dieselben sieben Stufen. `null`, wo eine Person nichts gewaehlt hat (Auslassung, nicht geteilt). Keine Rechnung,
 * nur die gewaehlten Stufen nebeneinander.
 */
export type BetaHoursGrid = {
  bands: string[];
  /** `future`: die Stufe als Haupttaetigkeit (C08); ist das Vorhaben schon die Haupttaetigkeit (A02_o1), dieselbe wie jetzt (`futureIsNow`). */
  people: { id: string; name: string; own: number | null; expected: number | null; future: number | null; futureIsNow: boolean; futureExpected: number | null }[];
};

export function hoursGridFromResults(results: ReturnType<typeof compareBeta>, locale: AppLocale): BetaHoursGrid | null {
  const ctx = answerContextFor(locale);
  const ownItem = findBetaItem("C07");
  const expectedItem = findBetaItem("C09");
  if (!ownItem || !expectedItem) return null;
  const bandIds = ownItem.options.map((option) => option.optionId.replace(/^C07_/, ""));
  const indexOf = (answer: { kind: string; optionId?: string } | undefined, prefix: string) => {
    if (!answer || answer.kind !== "option" || !answer.optionId?.startsWith(prefix)) return null;
    const index = bandIds.indexOf(answer.optionId.slice(prefix.length));
    return index >= 0 ? index : null;
  };
  const own = results.find((result) => result.itemId === "C07");
  // Perspektive (09.12.2026): Stunden als Haupttaetigkeit (C08, nur wer das Vorhaben noch nicht hauptberuflich macht); sonst gilt das Jetzt.
  const future = results.find((result) => result.itemId === "C08");
  // Erwartung an die anderen fuer spaeter (C12, freiwillig, seit 09.12.2026).
  const futureExpected = results.find((result) => result.itemId === "C12");
  const situation = results.find((result) => result.itemId === "A02");
  const futureOf = (id: string) => {
    const main = (situation?.cells.find((cell) => cell.personId === id)?.answer as { kind: string; optionId?: string } | undefined)?.optionId === "A02_o1";
    if (main) return { future: indexOf(own?.cells.find((cell) => cell.personId === id)?.answer as { kind: string; optionId?: string } | undefined, "C07_"), futureIsNow: true };
    return { future: indexOf(future?.cells.find((cell) => cell.personId === id)?.answer as { kind: string; optionId?: string } | undefined, "C08_"), futureIsNow: false };
  };
  const expected = results.find((result) => result.itemId === "C09");
  // Je Person ueber die ID: zwei Mitglieder mit demselben Namen (oder ohne Namen) bleiben zwei Zeilen.
  const cells = [...(own?.cells ?? []), ...(expected?.cells ?? [])];
  const ids = [...new Set(cells.map((cell) => cell.personId))];
  const people = ids.map((id) => ({
    id,
    name: cells.find((cell) => cell.personId === id)!.name,
    own: indexOf(own?.cells.find((cell) => cell.personId === id)?.answer as { kind: string; optionId?: string } | undefined, "C07_"),
    expected: indexOf(expected?.cells.find((cell) => cell.personId === id)?.answer as { kind: string; optionId?: string } | undefined, "C09_"),
    ...futureOf(id),
    futureExpected: indexOf(futureExpected?.cells.find((cell) => cell.personId === id)?.answer as { kind: string; optionId?: string } | undefined, "C12_"),
  }));
  if (!people.some((person) => person.own !== null || person.expected !== null)) return null;
  return { bands: ownItem.options.map((option) => ctx.show(option.label)), people };
}

export function clarifyFromPeople(people: readonly TradeoffsComparisonPerson[], locale: AppLocale): { items: BetaClarifyItem[]; hours: { name: string; text: string }[] | null; hoursGrid: BetaHoursGrid | null } {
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
  return { items, hours: hours && hours.length > 0 ? hours : null, hoursGrid: hoursGridFromResults(results, locale) };
}
