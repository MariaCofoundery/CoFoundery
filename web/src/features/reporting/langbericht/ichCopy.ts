import type { PersonStrength, ReflectedGroup, StrengthFrequency } from "@/features/capability/strengthData";

/**
 * Saetze fuer die uebrigen Kapitel des Ich-Berichts (Paket 4 der ausfuehrlichen Berichte, abgenommen am 04.12.2026,
 * https://claude.ai/artifact/771SXK5nYgD9mCXRbGCE7x). Im Bericht steht alles in der Du-Form; der Profil-Editor behaelt
 * seine Ich-Form, deshalb eigene Texte statt der Editor-Uebersetzungen.
 */
type Loc = "de" | "en";
const loc = (locale: string): Loc => (locale === "en" ? "en" : "de");

const FREQ: Record<Loc, Record<StrengthFrequency, string>> = {
  de: { rarely: "selten", sometimes: "manchmal", often: "oft", almost_always: "fast immer" },
  en: { rarely: "rarely", sometimes: "sometimes", often: "often", almost_always: "almost always" },
};
/** Wer etwas ueber die Staerke sagen wuerde: Nominativ mit Verbform (die Familie steht in der Einzahl). */
const GROUP: Record<Loc, Record<ReflectedGroup, { name: string; plural: boolean }>> = {
  de: {
    former_colleagues: { name: "Frühere Kolleg:innen", plural: true },
    current_colleagues: { name: "Jetzige Kolleg:innen", plural: true },
    managers: { name: "Vorgesetzte", plural: true },
    friends: { name: "Freundinnen und Freunde", plural: true },
    family: { name: "Die Familie", plural: false },
  },
  en: {
    former_colleagues: { name: "Former colleagues", plural: true },
    current_colleagues: { name: "Current colleagues", plural: true },
    managers: { name: "Managers", plural: true },
    friends: { name: "Friends", plural: true },
    family: { name: "Your family", plural: false },
  },
};

/** Eine Staerke in ein oder zwei Saetzen statt „Du selbst: Fast immer · Jetzige Kolleg:innen: Fast immer“. */
export function strengthLine(strength: Pick<PersonStrength, "selfFrequency" | "reflectedFrequency" | "reflectedWho">, locale: string): string {
  const l = loc(locale);
  const self = strength.selfFrequency;
  const parts: string[] = [];
  parts.push(
    self
      ? l === "de" ? `Zeigt sich bei dir ${FREQ.de[self]}.` : `Shows up in you ${FREQ.en[self]}.`
      : l === "de" ? "Wie oft, hast du noch nicht angegeben." : "You haven't said how often yet.",
  );
  if (strength.reflectedWho && strength.reflectedFrequency) {
    const group = GROUP[l][strength.reflectedWho];
    const other = strength.reflectedFrequency;
    if (self && self === other) {
      parts.push(l === "de" ? `${group.name} ${group.plural ? "sehen" : "sieht"} das genauso.` : `${group.name} ${group.plural ? "see" : "sees"} it the same way.`);
    } else {
      parts.push(l === "de" ? `${group.name} ${group.plural ? "würden" : "würde"} sagen: ${FREQ.de[other]}.` : `${group.name} would say: ${FREQ.en[other]}.`);
    }
  }
  return parts.join(" ");
}

/** Gibt es eine Staerke, bei der andere es anders sehen? Nur dann steht der Satz zum Gespraech darunter. */
export function strengthsDiffer(strengths: Pick<PersonStrength, "selfFrequency" | "reflectedFrequency" | "reflectedWho">[]): boolean {
  return strengths.some((s) => s.selfFrequency && s.reflectedWho && s.reflectedFrequency && s.selfFrequency !== s.reflectedFrequency);
}

/** Die Unterueberschriften beim Antrieb in der Du-Form (im Profil-Editor stehen sie in der Ich-Form). */
export const DIRECTION_FACETS_YOU: Record<Loc, Record<string, string>> = {
  de: {
    recurring_theme: "Themen, die bei dir wiederkehren",
    problem_cared_about: "Probleme, die dir wichtig sind",
    people_cared_about: "Menschen, um die es dir geht",
    desired_change: "Veränderung, die du gern bewirkst",
    meaningful_outcome: "Wirkung, die dir etwas bedeutet",
    energising_activity: "Arbeit, die dir Energie gibt",
    preferred_contribution: "Wie du am liebsten beiträgst",
    frustrating_condition: "Umstände, die dich aufhalten",
    recurring_tension: "Spannungen, die immer wieder auftauchen",
    open_question: "Noch offen",
  },
  en: {
    recurring_theme: "Themes that keep coming back for you",
    problem_cared_about: "Problems that matter to you",
    people_cared_about: "People you care about",
    desired_change: "Change you like to bring about",
    meaningful_outcome: "Impact that means something to you",
    energising_activity: "Work that gives you energy",
    preferred_contribution: "How you like to contribute best",
    frustrating_condition: "Conditions that hold you back",
    recurring_tension: "Tensions that keep coming up",
    open_question: "Still open",
  },
};
export const facetYou = (facet: string, locale: string) => DIRECTION_FACETS_YOU[loc(locale)][facet] ?? facet;
