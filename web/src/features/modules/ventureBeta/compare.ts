import type { RegistryItemV22 } from "@/features/instruments/align/registries";
import {
  COMPARE_RULES,
  INCOME_NOT_WITHIN_YEAR_MONTHS,
  SIGNAL_PRECEDENCE,
  type ItemRule,
  type Signal,
} from "@/features/modules/ventureBeta/compareConfig";
import { BETA_FOLLOW_UP_IDS, betaCoreItems } from "@/features/modules/ventureBeta/registry";
import type { TradeoffsComparisonPerson } from "@/features/modules/tradeoffs/teamParse";

/**
 * Der Vergleich der Beta: beschreibend, symmetrisch, ohne Wert.
 *
 * Er liest nur, was der Team-Lesepfad liefert (die Allowlist der team-sichtbaren Bloecke) - private
 * Felder kommen hier gar nicht an. Es gibt kein Gesamtergebnis, keine Rangfolge von Personen und
 * keinen Mittelwert: Bei drei oder vier Foundern wird je Item der Abstand der Antworten betrachtet
 * (kleinste gegen groesste Stufe), bei ZC02 jedes Paar einzeln.
 */
export type ParsedAnswer =
  | { kind: "option"; optionId: string; date?: string; text?: string }
  | { kind: "options"; optionIds: string[]; texts: Record<string, string> }
  | { kind: "number"; number: number; to?: number; unit: string }
  | { kind: "amount"; amount: number; currency: string }
  | { kind: "missing"; code: string }
  | { kind: "none" };

/** `slot`: die Stelle der Person im Team (feste Farbe), auch wenn eine Anschlussfrage nur einen Teil des Teams betrifft. */
export type CompareCell = { personId: string; name: string; isViewer: boolean; answer: ParsedAnswer; slot?: number };

/**
 * Eine Erwartungsluecke - je Paar, nie ein Teamdurchschnitt. Beta 1: Stunden als Zahlen (`expected`, `offered`).
 * Beta 2: Stunden als Stufen und „ab wann hauptberuflich“ gegen Lage und Plan - dann stehen die Antworten selbst dabei
 * (`expectedFrom`, `offeredFrom`), damit die Oberflaeche sie in der Sprache der Lesenden zeigt; `expected`/`offered` sind dann
 * nur die Stufen (1 = niedrigste) und nie ein Wert fuer sich.
 */
export type PairGap = {
  expectedBy: { personId: string; name: string; isViewer: boolean };
  offeredBy: { personId: string; name: string; isViewer: boolean };
  expected: number;
  offered: number;
  expectedFrom?: { itemId: string; answer: ParsedAnswer };
  offeredFrom?: { itemId: string; answer: ParsedAnswer }[];
};

export type ItemResult = {
  itemId: string;
  signal: Signal;
  cells: CompareCell[];
  pairGaps: PairGap[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function parseAnswer(
  row: { value: Record<string, unknown> | null; missing_reason: string | null } | undefined
): ParsedAnswer {
  if (!row) return { kind: "none" };
  if (row.missing_reason) return { kind: "missing", code: row.missing_reason };
  const value = row.value;
  if (!isRecord(value)) return { kind: "none" };
  if (Array.isArray(value.optionIds)) {
    return {
      kind: "options",
      optionIds: value.optionIds.filter((id): id is string => typeof id === "string"),
      texts: isRecord(value.texts) ? (value.texts as Record<string, string>) : {},
    };
  }
  if (typeof value.optionId === "string") {
    return {
      kind: "option",
      optionId: value.optionId,
      ...(typeof value.date === "string" ? { date: value.date } : {}),
      ...(typeof value.text === "string" ? { text: value.text } : {}),
    };
  }
  if (typeof value.number === "number") {
    return {
      kind: "number",
      number: value.number,
      ...(typeof value.to === "number" ? { to: value.to } : {}),
      unit: typeof value.unit === "string" ? value.unit : "",
    };
  }
  if (typeof value.amount === "number") {
    return { kind: "amount", amount: value.amount, currency: typeof value.currency === "string" ? value.currency : "EUR" };
  }
  return { kind: "none" };
}

/** Ganze Monate von `now` bis zu einem Datum (YYYY-MM-DD); nie negativ. */
export function monthsUntil(date: string, now: Date): number {
  const target = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(target.getTime())) return 0;
  const months = (target.getUTCFullYear() - now.getUTCFullYear()) * 12 + (target.getUTCMonth() - now.getUTCMonth());
  return Math.max(0, months);
}

const strongest = (signals: Signal[]): Signal =>
  signals.reduce<Signal>((best, signal) => (SIGNAL_PRECEDENCE[signal] > SIGNAL_PRECEDENCE[best] ? signal : best), "same");

function stepSignal(distance: number, steps: ItemRule extends infer R ? (R extends { steps: infer S } ? S : never) : never): Signal {
  let signal: Signal = distance === 0 ? "same" : "none";
  for (const step of steps as readonly { minDistance: number; signal: Signal }[]) {
    if (distance >= step.minDistance) signal = step.signal;
  }
  return signal;
}

function rankOf(rule: Extract<ItemRule, { method: "ordinal_distance" }>, answer: ParsedAnswer, now: Date): number | null {
  if (answer.kind !== "option") return null;
  if (rule.scale === "income_months") {
    if (answer.optionId === "M01_o1") return 0;
    if (answer.optionId === "M01_o2") return answer.date ? monthsUntil(answer.date, now) : null;
    if (answer.optionId === "M01_o3") return INCOME_NOT_WITHIN_YEAR_MONTHS;
    return null;
  }
  const index = rule.scale.indexOf(answer.optionId);
  return index >= 0 ? index : null;
}

function evaluate(rule: ItemRule, cells: CompareCell[], now: Date): Signal {
  const answers = cells.map((cell) => cell.answer);
  // Ein Auslassungsgrund oder keine Antwort: nichts Vergleichbares - ein Gespraechsimpuls, kein Urteil.
  if (answers.some((answer) => answer.kind === "missing" || answer.kind === "none")) return "conversation_only";

  switch (rule.method) {
    case "equality": {
      const ids = answers.map((answer) => (answer.kind === "option" ? answer.optionId : ""));
      const identical = ids.every((id) => id === ids[0]);
      if (identical) return rule.conversationOptions?.includes(ids[0]!) ? "conversation_only" : "same";
      if (ids.some((id) => rule.conversationOptions?.includes(id))) return "conversation_only";
      if (ids.some((id) => rule.escalateIfChosen?.includes(id))) return "needs_clarification";
      return rule.difference;
    }

    case "ordinal_distance": {
      const options = answers.map((answer) => (answer.kind === "option" ? answer : null));
      if (options.some((answer) => answer && rule.conversationOptions?.includes(answer.optionId))) {
        const same = options.every((answer) => answer?.optionId === options[0]?.optionId);
        return same ? "same" : "conversation_only";
      }
      const ranks = options.map((answer) => (answer ? rankOf(rule, answer, now) : null));
      if (ranks.some((rank) => rank === null)) return "conversation_only";
      const values = ranks as number[];
      const distance = Math.max(...values) - Math.min(...values);
      const identical = options.every((answer) => answer?.optionId === options[0]?.optionId && answer?.date === options[0]?.date);
      if (identical) return "same";
      return stepSignal(distance, rule.steps);
    }

    case "set_overlap": {
      const sets = answers.map((answer) => (answer.kind === "options" ? [...answer.optionIds].sort() : []));
      const identical = sets.every((set) => set.join("|") === sets[0]!.join("|"));
      if (identical) return "same";
      // Zwei Optionen, die VERSCHIEDENE Personen halten. Haelt eine Person beide, ist das keine Spannung
      // zwischen Menschen - mit drei oder vier Foundern kaeme es sonst haeufiger zu Fehlalarmen.
      for (const [a, b] of rule.escalatePairs ?? []) {
        if (sets.some((set, i) => set.includes(a) && sets.some((other, j) => j !== i && other.includes(b)))) return "needs_clarification";
      }
      return rule.difference;
    }

    case "numeric_range": {
      const numbers = answers.map((answer) => (answer.kind === "number" ? answer.number : null));
      if (numbers.some((value) => value === null)) return "conversation_only";
      const values = numbers as number[];
      if (rule.zeroVersusPositive && values.some((v) => v === 0) && values.some((v) => v > 0)) return "needs_clarification";
      const distance = Math.max(...values) - Math.min(...values);
      return stepSignal(distance, rule.steps);
    }

    case "crosscheck":
      // Wird je Paar ausgewertet (`pairGapsOf`), nicht hier.
      return "none";
  }
}

/** Die Stufe einer Wahlantwort (`C07_o3` -> 3) - nur zum Ordnen innerhalb derselben Skala, nie als Wert. */
const bandOf = (answer: ParsedAnswer): number | null => {
  if (answer.kind !== "option") return null;
  const match = /_o(\d+)$/.exec(answer.optionId);
  return match ? Number(match[1]) : null;
};
const who = (person: TradeoffsComparisonPerson) => ({ personId: person.personId, name: person.name, isViewer: person.isViewer });

/**
 * Erwartung jeder Person gegen das Angebot JEDES anderen aktuellen Mitglieds - nie gegen einen Durchschnitt.
 * Beta 1 (`numbers`): ZC02 gegen ZC01 als Zahlen. Beta 2 (`bands`): C09 gegen C07 als Stufen derselben Skala.
 * Eine Luecke gibt es nur, wenn das Angebot UNTER der Erwartung liegt - ein hoeheres Angebot ist keine.
 */
export function pairGapsOf(expectedItemId: string, againstItemId: string, people: readonly TradeoffsComparisonPerson[]): PairGap[] {
  const gaps: PairGap[] = [];
  const answerOf = (person: TradeoffsComparisonPerson, itemId: string) =>
    parseAnswer(person.answers.find((entry) => entry.item_key === itemId));
  for (const expectedBy of people) {
    const expectation = answerOf(expectedBy, expectedItemId);
    for (const offeredBy of people) {
      if (offeredBy.personId === expectedBy.personId) continue;
      const offer = answerOf(offeredBy, againstItemId);
      if (expectation.kind === "number" && offer.kind === "number") {
        const offered = offer.to ?? offer.number;
        if (offered < expectation.number) gaps.push({ expectedBy: who(expectedBy), offeredBy: who(offeredBy), expected: expectation.number, offered });
        continue;
      }
      const expectedBand = bandOf(expectation);
      const offeredBand = bandOf(offer);
      if (expectedBand !== null && offeredBand !== null && offeredBand < expectedBand) {
        gaps.push({
          expectedBy: who(expectedBy),
          offeredBy: who(offeredBy),
          expected: expectedBand,
          offered: offeredBand,
          expectedFrom: { itemId: expectedItemId, answer: expectation },
          offeredFrom: [{ itemId: againstItemId, answer: offer }],
        });
      }
    }
  }
  return gaps;
}

/**
 * Beta 2, C05: „Ab wann sollten die anderen hauptberuflich dabei sein?“ gegen Lage (A02) und Plan (C10, C11) JEDES anderen.
 *   - „Ab sofort“ (C05_o1) trifft auf jemanden, dessen Haupttaetigkeit nicht das Vorhaben ist.
 *   - „Ab Finanzierung, Meilenstein oder Datum“ (C05_o2-o4) und seit 09.12.2026 „Ab einer bestimmten Auszahlung“ (C05_o7) oder „einer anderen Bedingung“ (C05_o8) trifft auf jemanden, der den Job dauerhaft behalten will (C11_o3)
 *     oder es aktuell nicht plant (C10_o6).
 * „Nebenher ist in Ordnung“ und „haengt von der Rolle ab“ erzeugen nie eine Luecke. Wer seine Lage nicht teilt, wird nicht
 * geraten - dann gibt es fuer dieses Paar keine Luecke.
 */
export function mainOccupationGapsOf(people: readonly TradeoffsComparisonPerson[]): PairGap[] {
  const gaps: PairGap[] = [];
  const answerOf = (person: TradeoffsComparisonPerson, itemId: string) =>
    parseAnswer(person.answers.find((entry) => entry.item_key === itemId));
  for (const expectedBy of people) {
    const expectation = answerOf(expectedBy, "C05");
    if (expectation.kind !== "option") continue;
    for (const offeredBy of people) {
      if (offeredBy.personId === expectedBy.personId) continue;
      const situation = answerOf(offeredBy, "A02");
      const condition = answerOf(offeredBy, "C10");
      const plan = answerOf(offeredBy, "C11");
      const notYetMain = situation.kind === "option" && situation.optionId !== "A02_o1";
      const keepsJob = plan.kind === "option" && plan.optionId === "C11_o3";
      const notPlanned = condition.kind === "options" && condition.optionIds.includes("C10_o6");
      const gap =
        (expectation.optionId === "C05_o1" && notYetMain) ||
        (["C05_o2", "C05_o3", "C05_o4", "C05_o7", "C05_o8"].includes(expectation.optionId) && (keepsJob || notPlanned));
      if (!gap) continue;
      gaps.push({
        expectedBy: who(expectedBy),
        offeredBy: who(offeredBy),
        expected: 0,
        offered: 0,
        expectedFrom: { itemId: "C05", answer: expectation },
        offeredFrom: [
          { itemId: "A02", answer: situation },
          ...(keepsJob ? [{ itemId: "C11", answer: plan }] : []),
          ...(notPlanned ? [{ itemId: "C10", answer: condition }] : []),
        ],
      });
    }
  }
  return gaps;
}

export function compareBeta(
  people: readonly TradeoffsComparisonPerson[],
  options: { now?: Date; items?: readonly RegistryItemV22[] } = {}
): ItemResult[] {
  const now = options.now ?? new Date();
  return (options.items ?? betaCoreItems()).flatMap((item): ItemResult[] => {
    const rule = COMPARE_RULES[item.itemId];
    const cells: CompareCell[] = people.map((person, slot) => ({
      personId: person.personId,
      name: person.name,
      isViewer: person.isViewer,
      slot,
      answer: parseAnswer(person.answers.find((entry) => entry.item_key === item.itemId)),
    }));
    if (!rule) return [{ itemId: item.itemId, signal: "none" as Signal, cells, pairGaps: [] }];
    // Anschlussfragen (Beta 2: C08, C10, C11) gelten nur je nach Ausgangslage: verglichen wird unter denen, fuer die sie gelten.
    // Wer sie nicht bekommen hat, steht nicht als „keine Antwort“ da; gilt sie fuer weniger als zwei, gibt es keinen Vergleich.
    if ((BETA_FOLLOW_UP_IDS as readonly string[]).includes(item.itemId)) {
      const asked = cells.filter((cell) => cell.answer.kind !== "none");
      // Hat niemand sie bekommen, gibt es nichts zu zeigen; hat sie nur eine Person, steht ihre Antwort da - ohne Vergleich.
      if (asked.length === 0) return [];
      return [{ itemId: item.itemId, signal: asked.length < 2 ? ("none" as Signal) : evaluate(rule, asked, now), cells: asked, pairGaps: [] }];
    }
    if (rule.method === "crosscheck") {
      const pairGaps = rule.kind === "main_occupation" ? mainOccupationGapsOf(people) : pairGapsOf(item.itemId, rule.against, people);
      const missing = cells.some((cell) => cell.answer.kind === "missing" || cell.answer.kind === "none");
      const signal: Signal = pairGaps.length > 0 ? "needs_clarification" : missing ? "conversation_only" : "none";
      return [{ itemId: item.itemId, signal, cells, pairGaps }];
    }
    return [{ itemId: item.itemId, signal: evaluate(rule, cells, now), cells, pairGaps: [] }];
  });
}

export { strongest as strongestSignal };
