import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_ITEMS, EC_MANIFEST, EC_REPORT_AREAS, type EcArea, type EcItem, type EcLocale, type EcScenarioOption } from "@/features/instruments/emotional/registry";

/**
 * Bericht „Emotionale Kompetenzen“, Fassung vor der Bewertung durch Fachleute (02.12.2026).
 *
 * Er beschreibt, wie jemand geantwortet hat, und urteilt nicht: keine Zahl, keine Prozent, keine Stufe, keine
 * Gesamtbewertung. Szenarien zeigen die Vorgehensweisen, die jemand am ehesten und am wenigsten waehlt (haeufigste
 * zuerst, ohne Zaehlung). Aussagen und Haeufigkeiten stehen mit der gewaehlten Antwort in Worten da.
 * Stufen wie „Hier lohnt es sich, dranzubleiben“ kommen erst, wenn Fachleute die Antwortoptionen bewertet haben.
 *
 * Regeln: Kontrollfragen kommen nie vor. Block 8 nur im eigenen Bericht. „Kam nicht vor“ zaehlt als fehlend. Hat
 * jemand in einem Bereich weniger als die Haelfte beantwortet, steht dort „noch nicht genug Antworten“; nichts wird
 * aufgefuellt.
 */
export type EcStatementLine = { key: string; text: string; answer: string; facet?: string };
export type EcAreaReport = {
  area: EcArea;
  title: string;
  enough: boolean;
  /** Vorgehensweisen, die jemand in den Szenarien am ehesten waehlt (haeufigste zuerst, hoechstens drei). */
  most: string[];
  /** ... und am wenigsten. */
  least: string[];
  statements: EcStatementLine[];
};
export type EcReport = { areas: EcAreaReport[]; strain: EcStatementLine[] | null };

const MAX_TAGS = 3;

function topTags(items: EcItem[], answers: Map<string, EcStoredAnswer>, pick: "most_option" | "least_option", locale: EcLocale) {
  const counts = new Map<string, { count: number; first: number }>();
  items.forEach((item, index) => {
    const chosen = answers.get(item.key)?.[pick];
    const option = (item.options as EcScenarioOption[] | undefined)?.find(o => o.id === chosen);
    if (!option) return;
    const tag = option.tag[locale];
    const entry = counts.get(tag);
    counts.set(tag, entry ? { count: entry.count + 1, first: entry.first } : { count: 1, first: index });
  });
  return [...counts.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[1].first - b[1].first)
    .slice(0, MAX_TAGS)
    .map(([tag]) => tag);
}

function answerLabel(item: EcItem, answer: EcStoredAnswer | undefined, locale: EcLocale): string | null {
  if (!answer) return null;
  if (answer.did_not_occur) return null;
  const value = answer.scale_value ?? answer.value;
  if (typeof value !== "number") return null;
  const format = item.format === "agreement6" ? EC_MANIFEST.formats.agreement6 : item.format === "frequency5" ? EC_MANIFEST.formats.frequency5 : item.format === "recent5" ? EC_MANIFEST.formats.recent5 : null;
  return format?.options.find(o => o.value === value)?.[locale] ?? null;
}

function hasAnswer(item: EcItem, answer: EcStoredAnswer | undefined) {
  if (!answer || answer.did_not_occur) return false;
  if (item.format === "most_least") return Boolean(answer.most_option && answer.least_option);
  return typeof (answer.scale_value ?? answer.value) === "number";
}

/** Mindestens die Haelfte der Fragen eines Bereichs (und mindestens zwei) muss beantwortet sein. */
export function ecEnough(answered: number, total: number) {
  return answered >= Math.max(2, Math.ceil(total / 2));
}

/** Fuer die Karte unter „Das bist du“: die Vorgehensweisen, die jemand ueber alle Szenarien am ehesten waehlt. */
export function ecOverallMost(answers: EcStoredAnswer[], locale: EcLocale): string[] {
  const byKey = new Map(answers.map(answer => [answer.item_key, answer]));
  return topTags(EC_ITEMS.filter(item => item.format === "most_least"), byKey, "most_option", locale);
}

export function buildEcReport(answers: EcStoredAnswer[], strainAnswers: EcStoredAnswer[] | null, locale: EcLocale): EcReport {
  const byKey = new Map(answers.map(answer => [answer.item_key, answer]));
  const areas = EC_REPORT_AREAS.map(area => {
    const items = EC_ITEMS.filter(item => item.area === area && item.report !== "never");
    const answered = items.filter(item => hasAnswer(item, byKey.get(item.key))).length;
    const scenarios = items.filter(item => item.format === "most_least");
    const statements = items
      .filter(item => item.format !== "most_least")
      .flatMap(item => {
        const answer = answerLabel(item, byKey.get(item.key), locale);
        return answer ? [{ key: item.key, text: item.prompt[locale], answer, ...(item.facet ? { facet: item.facet } : {}) }] : [];
      });
    return {
      area,
      title: EC_MANIFEST.areas[area][locale],
      enough: ecEnough(answered, items.length),
      most: topTags(scenarios, byKey, "most_option", locale),
      least: topTags(scenarios, byKey, "least_option", locale),
      statements,
    } satisfies EcAreaReport;
  });
  const strain = strainAnswers && strainAnswers.length > 0
    ? EC_ITEMS.filter(item => item.area === "BEL").flatMap(item => {
        const answer = answerLabel(item, strainAnswers.find(a => a.item_key === item.key), locale);
        return answer ? [{ key: item.key, text: item.prompt[locale], answer }] : [];
      })
    : null;
  return { areas, strain };
}
