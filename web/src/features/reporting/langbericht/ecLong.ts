import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_FAMILIES } from "@/features/reporting/emotional/families";
import { buildEcReport, type EcGlanceRow } from "@/features/reporting/emotional/model";
import type { EcTeamModel } from "@/features/reporting/emotional/teamModel";
import { EC_LB } from "@/features/reporting/langbericht/copy";

/**
 * Saetze fuer das Kapitel „Im Miteinander“ im ausfuehrlichen Bericht (Paket 2, 04.12.2026); die Darstellung steht in EcLongChapter.tsx.
 * Nie Vertrauen (VER) oder Erholung (BEL).
 */
export type Loc = "de" | "en";
export const loc = (locale: string): Loc => (locale === "en" ? "en" : "de");
/** Im Bericht der Person ohne Vertrauen und Erholung (den ausfuehrlichen Bericht druckt oder zeigt man im Team). */
export const LB_GLANCE_ORDER = ["REG", "KON", "UNS", "FB", "WAHR", "REF"] as const;
export const listOf = (locale: Loc, items: string[]) => new Intl.ListFormat(locale, { type: "conjunction" }).format(items);
export const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

export function ecLongGlance(answers: EcStoredAnswer[]): EcGlanceRow[] {
  const rows = buildEcReport(answers, null).glance;
  return LB_GLANCE_ORDER.flatMap((area) => rows.filter((row) => row.area === area));
}

/** Ein Satz je Bereich im Team: fetter Anfang, je Weg ein eigener Halbsatz, gleiche Wege zusammengefasst. */
export function ecTeamAreaSentences(model: EcTeamModel, locale: string): { area: string; lead: string; text: string }[] {
  const l = loc(locale);
  const copy = EC_LB[l];
  return model.areas.flatMap((area) => {
    if (area.area === "UNS") return [];
    const table = (area.area === "REF" ? copy.phrases.REF : copy.phrases[area.area]) as Record<string, [string, string, string]>;
    const groups = new Map<string, string[]>();
    for (const person of area.people) {
      const key = person.top && person.top in table ? String(person.top) : "mixed";
      groups.set(key, [...(groups.get(key) ?? []), person.name]);
    }
    const lead = copy.leads[area.area];
    if (groups.size === 1 && area.people.length >= 2) {
      const [key] = [...groups.keys()];
      const [, plural, rest] = table[key];
      const all = copy.all[Math.min(4, Math.max(2, area.people.length)) as 2 | 3 | 4];
      return [{ area: area.area, lead, text: l === "de" ? `${plural} ${all} ${rest}.` : `${all} ${plural} ${rest}.` }];
    }
    const clauses = [...groups.entries()].map(([key, people], index) => {
      const [singular, plural, rest] = table[key];
      const verb = people.length === 1 ? singular : plural;
      const names = listOf(l, people);
      return l === "de" && index === 0 ? `${verb} ${names} ${rest}` : `${names} ${verb} ${rest}`;
    });
    const text = clauses.length <= 2 ? clauses.join(", ") : `${clauses.slice(0, -1).join(", ")} ${copy.and} ${clauses.at(-1)}`;
    return [{ area: area.area, lead, text: `${text}.` }];
  });
}

/** Team: was ihr gut einbringt - Ruhe reinbringen (Aussage) und Wege, die jemand oft waehlt, mit "so …". Hoechstens drei Zeilen. */
export function ecTeamStrengthLines(model: EcTeamModel, locale: string): string[] {
  const l = loc(locale);
  const copy = EC_LB[l];
  const lines: string[] = [];
  const uns = model.areas.find((area) => area.area === "UNS");
  const steady = uns ? uns.people.filter((p) => p.uns?.steadying).map((p) => p.name) : [];
  if (steady.length > 0) lines.push(fill(copy.steady.template, { verb: steady.length === 1 ? copy.steady.singular : copy.steady.plural, names: listOf(l, steady) }));
  const byFamily = EC_FAMILIES.map((family) => ({ family, people: model.people.filter((p) => p.states?.[family] === "oft").map((p) => p.name) }))
    .filter((entry) => entry.people.length > 0)
    .sort((a, b) => b.people.length - a.people.length);
  for (const { family, people } of byFamily) {
    if (lines.length >= 3) break;
    const [singular, plural] = copy.wayOften[family];
    lines.push(fill(copy.wayLine, { names: listOf(l, people), verb: people.length === 1 ? singular : plural, so: copy.waySo[family] }));
  }
  return lines;
}
