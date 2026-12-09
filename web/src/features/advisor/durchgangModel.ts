import type { AppLocale } from "@/i18n/config";
import { setupTopicFor } from "@/features/modules/ventureBeta/handoff";
import { reportText } from "@/features/reporting/workstyle/display";

/**
 * Der gefuehrte Durchgang im Team-Arbeitsplatz der Begleitung (09.12.2026): die Auswertung des Teams, ein Thema nach dem anderen - live im
 * Gespraech. Reine Umformung ohne Datenbank: alles kommt fertig herein (dieselben Leser wie der ausfuehrliche Bericht), hier entstehen nur die Schritte.
 *
 * Kein Gesamtwert, keine Wertung, kein Fortschrittsbalken in Prozent: Die Woerter beschreiben nur, wie nah die Angaben beieinander liegen.
 * Jeder Schritt nennt hoechstens ein Setup-Thema als Vorschlag fuer den Hinweis - es entsteht nie eine Vereinbarung (die kommt nur vom Team).
 */
export type StepGroup = "work" | "capability" | "strengths" | "values" | "venture" | "setup";
export type StepTone = "similar" | "nuance" | "opposite" | "insufficient" | "talk" | "clarify";

export type DurchgangStep = {
  key: string;
  group: StepGroup;
  title: string;
  tone: StepTone | null;
  /** Ein Satz zum Einstieg. */
  lead: string | null;
  /** Je Person (oder je Frage) eine Zeile: links wer oder was, rechts die Antwort. */
  rows: { label: string; text: string }[];
  /** Fragen fuers Gespraech - hoechstens drei. */
  questions: string[];
  /** Hinweis fuer die Begleitung (dritte Person), falls es einen gibt. */
  note: string | null;
  /** Ein Vorschlag, zu welchem Setup-Thema der Hinweis passt. */
  setupTopic: string | null;
  link: { href: string; label: string } | null;
  /**
   * Die Grafik des Schritts (09.12.2026, Rueckmeldung: „nur Text“): dieselben Bilder wie im ausfuehrlichen Bericht - die Linien je Person
   * (Arbeitsweise), das Stundenbild (Vorhaben), Chips je Person (Werte, Staerken, Faehigkeiten). Die Seite zeichnet sie; hier steht nur, welche.
   */
  visual?: { kind: "workstyle"; area: string } | { kind: "hours" } | { kind: "chips" } | null;
  /**
   * Ein Bereich ohne Inhalt (09.12.2026, Rueckmeldung: „erkennen, da fehlt noch was“): `program` - das Programm darf ihn nicht sehen;
   * `team` - noch nicht alle haben ihn ausgefuellt oder freigegeben. Sobald alles da ist, steht hier der echte Schritt.
   */
  missing?: "program" | "team";
};

export const GROUP_ORDER: readonly StepGroup[] = ["work", "capability", "strengths", "values", "venture", "setup"];

export function groupTitle(group: StepGroup, locale: AppLocale): string {
  const r = (de: string, en: string) => reportText(locale, de, en);
  switch (group) {
    case "work": return r("Arbeitsweise", "Work style");
    case "capability": return r("Fähigkeiten & Verantwortung", "Skills & responsibility");
    case "strengths": return r("Stärken & Antrieb", "Strengths & drive");
    case "values": return r("Werte", "Values");
    case "venture": return r("Vorhaben", "Venture");
    case "setup": return r("Founder Setup", "Founder Setup");
  }
}

export function toneWord(tone: StepTone, locale: AppLocale): string {
  const r = (de: string, en: string) => reportText(locale, de, en);
  switch (tone) {
    case "similar": return r("ähnlich", "similar");
    case "nuance": return r("etwas verschieden", "a bit different");
    case "opposite": return r("entgegengesetzt", "opposite");
    case "insufficient": return r("noch zu wenige Antworten", "not enough answers yet");
    case "talk": return r("zum Besprechen", "to talk about");
    case "clarify": return r("zu klären", "to clarify");
  }
}

const SETUP_FOR_AREA: Record<string, string> = { EVI: "decision_rights", EXP: "decision_rights", EL: "decision_rights", VOICE: "communication", AMB: "decision_rights", ORG: "roles_responsibilities" };

export type WorkstyleInput = {
  key: string;
  name: string;
  finding: { kind: "insufficient" | "similar" | "nuance" | "opposite"; summary: string; question: string | null; hint: string | null; proposal: string | null };
  words: { name: string; word: string }[];
};

export function workstyleSteps(areas: readonly WorkstyleInput[], locale: AppLocale): DurchgangStep[] {
  return areas.map((area) => ({
    key: `work-${area.key.toLowerCase()}`,
    group: "work" as const,
    title: area.name,
    tone: area.finding.kind,
    lead: area.finding.summary || null,
    rows: area.words.map((entry) => ({ label: entry.name, text: entry.word })),
    questions: area.finding.question ? [area.finding.question] : [],
    note: [area.finding.hint, area.finding.proposal].filter((text): text is string => Boolean(text)).join(" ") || null,
    setupTopic: SETUP_FOR_AREA[area.key] ?? null,
    link: null,
    visual: { kind: "workstyle" as const, area: area.key },
  })).map((step) => ({ ...step, title: step.title || groupTitle("work", locale) }));
}

export function capabilityStep(open: readonly { name: string; several: boolean }[], locale: AppLocale): DurchgangStep {
  const r = (de: string, en: string) => reportText(locale, de, en);
  return {
    key: "capability",
    group: "capability",
    title: groupTitle("capability", locale),
    tone: open.length > 0 ? "talk" : null,
    lead: open.length > 0
      ? r("Bei diesen Bereichen ist die Verantwortung noch nicht geklärt: Niemand oder mehrere Personen wollen sie übernehmen.", "For these areas responsibility is not settled yet: nobody, or several people, want to take it on.")
      : r("Für die Bereiche, die das Team angegeben hat, ist die Verantwortung klar verteilt.", "For the areas the team named, responsibility is clearly split."),
    rows: open.map((entry) => ({ label: entry.name, text: entry.several ? r("mehrere wollen es übernehmen", "several want to take it on") : r("noch niemand im Team", "nobody in the team yet") })),
    questions: open.length > 0 ? [r("Wer übernimmt das, und wer unterstützt – oder kaufen wir es zu?", "Who takes it on, who supports, or do we source it?")] : [],
    note: null,
    setupTopic: "roles_responsibilities",
    link: null,
    visual: { kind: "chips" },
  };
}

export function strengthsStep(people: readonly { name: string; strengths: string[]; drive: string | null }[], locale: AppLocale): DurchgangStep {
  const r = (de: string, en: string) => reportText(locale, de, en);
  return {
    key: "strengths",
    group: "strengths",
    title: groupTitle("strengths", locale),
    tone: null,
    lead: r("Was die Einzelnen als ihre Stärken und ihren Antrieb festgehalten haben, nebeneinander.", "What each person noted as their strengths and drive, side by side."),
    rows: people.map((person) => ({ label: person.name, text: [...person.strengths, ...(person.drive ? [r(`Antrieb: ${person.drive}`, `Drive: ${person.drive}`)] : [])].join(" · ") })).filter((row) => row.text),
    questions: [r("Wo ergänzt ihr euch, und wo wollt ihr dasselbe?", "Where do you complement each other, and where do you want the same?")],
    note: null,
    setupTopic: "roles_responsibilities",
    link: null,
    visual: { kind: "chips" },
  };
}

export function valuesStep(report: { people: { name: string; values: { name: string; meaning: string | null }[] }[]; shared: string[]; questions: string[] }, locale: AppLocale): DurchgangStep {
  const r = (de: string, en: string) => reportText(locale, de, en);
  return {
    key: "values",
    group: "values",
    title: groupTitle("values", locale),
    tone: report.shared.length > 0 ? "similar" : null,
    lead: report.shared.length > 0 ? r(`Das nennen mehrere: ${report.shared.join(", ")}.`, `Several name: ${report.shared.join(", ")}.`) : r("Ihr nennt verschiedene Begriffe. Das ist kein Gegensatz – schaut, was dahinter steckt.", "You name different terms. That is not a contradiction – look at what is behind them."),
    rows: report.people.map((person) => ({ label: person.name, text: person.values.map((value) => value.name).join(" · ") })).filter((row) => row.text),
    questions: report.questions.slice(0, 3),
    note: null,
    setupTopic: null,
    link: null,
    visual: { kind: "chips" },
  };
}

export type VentureInput = { key: string; title: string; items: { itemId: string; kind: "clarify" | "talk"; prompt: string; answers: { name: string; text: string }[] }[] };

export function ventureSteps(blocks: readonly VentureInput[], locale: AppLocale): DurchgangStep[] {
  const r = (de: string, en: string) => reportText(locale, de, en);
  return blocks.map((block) => {
    const first = block.items[0]!;
    const tone: StepTone = block.items.some((item) => item.kind === "clarify") ? "clarify" : "talk";
    // Ein Block kann mehrere Fragen haben: je Frage eine Zeile mit allen Antworten, davor die Frage als Etikett.
    const rows = block.items.flatMap((item) => [
      { label: item.prompt, text: "" },
      ...item.answers.map((answer) => ({ label: answer.name, text: answer.text })),
    ]);
    return {
      key: `venture-${block.key}`,
      group: "venture" as const,
      title: block.title,
      tone,
      lead: tone === "clarify" ? r("Hier liegen die Antworten so, dass ihr es vor dem Gründen klären solltet.", "Here the answers are far enough apart that you should settle it before founding.") : r("Hier unterscheiden sich die Antworten – gut zum Besprechen.", "Here the answers differ – good to talk about."),
      rows,
      questions: [],
      note: null,
      setupTopic: setupTopicFor(first.itemId, true),
      link: null,
    };
  });
}

/** Das Stundenbild als eigener Schritt am Anfang des Vorhabens - nur, wenn es Stufen gibt (die Seite prueft das). */
export function hoursStep(locale: AppLocale): DurchgangStep {
  const r = (de: string, en: string) => reportText(locale, de, en);
  return {
    key: "venture-hours",
    group: "venture",
    title: r("Zeit: einbringen und erwarten", "Time: putting in and expecting"),
    tone: null,
    lead: r("Je Person: wie viele Stunden pro Woche sie in den nächsten zwölf Wochen einbringen kann, und wie viele sie von jeder anderen Person erwartet.", "Per person: how many hours a week they can put in over the next twelve weeks, and how many they expect from each other person."),
    rows: [],
    questions: [r("Was heißt das für die nächsten zwölf Wochen – und was, wenn jemand weniger Zeit hat als erwartet?", "What does this mean for the next twelve weeks – and what if someone has less time than expected?")],
    note: null,
    setupTopic: "time_commitment",
    link: null,
    visual: { kind: "hours" },
  };
}

export function setupStep(href: string, locale: AppLocale): DurchgangStep {
  const r = (de: string, en: string) => reportText(locale, de, en);
  return {
    key: "setup",
    group: "setup",
    title: groupTitle("setup", locale),
    tone: null,
    lead: r("Hier hält das Team fest, was es vereinbart. Vereinbarungen gelten erst, wenn alle bestätigt haben. Du kannst Hinweise zu den Themen geben, die gerade besprochen wurden.", "This is where the team records what it agrees. Agreements only count once everyone has confirmed. You can give hints on the topics you just discussed."),
    rows: [],
    questions: [],
    note: null,
    setupTopic: null,
    link: { href, label: r("Founder Setup ansehen", "View Founder Setup") },
  };
}

/** Was das Programm je Bereich sehen muss, damit es einen Schritt gibt. */
const VIEW_OF: Record<Exclude<StepGroup, "setup">, readonly string[]> = {
  work: ["team_compare"],
  capability: ["capability"],
  strengths: ["strengths", "direction"],
  values: ["values"],
  venture: ["venture_compare"],
};
/** Welche Schritte der Checkliste je Bereich zeigen, wer noch fehlt. */
const CHECK_OF: Record<Exclude<StepGroup, "setup">, readonly string[]> = {
  work: ["work"],
  capability: ["capability"],
  strengths: ["strengths", "direction"],
  values: ["values"],
  venture: ["venture"],
};

/** Wer hat einen der Schritte noch offen? Namen aus der Checkliste des Programms (nur wer zugestimmt hat). */
export function openNames(members: readonly { name: string; consented: boolean; steps: Record<string, boolean> }[], checks: readonly string[]): string[] {
  return members.filter((m) => m.consented && checks.some((key) => m.steps[key] === false)).map((m) => m.name).filter(Boolean);
}

/**
 * Platzhalter fuer Bereiche, zu denen es noch keinen Schritt gibt - damit man im Gespraech sieht, was fehlt, statt dass es still wegfaellt.
 * `present`: Bereiche, die schon einen Schritt haben. Keine Zahl, keine Wertung; nur Namen derer, die noch etwas offen haben.
 */
export function missingSteps(input: { present: ReadonlySet<StepGroup>; views: readonly string[]; members: readonly { name: string; consented: boolean; steps: Record<string, boolean> }[] }, locale: AppLocale): DurchgangStep[] {
  const r = (de: string, en: string) => reportText(locale, de, en);
  const list = (names: string[]) => new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(names);
  return (Object.keys(VIEW_OF) as Exclude<StepGroup, "setup">[]).flatMap((group): DurchgangStep[] => {
    if (input.present.has(group)) return [];
    const seen = VIEW_OF[group].some((view) => input.views.includes(view));
    const names = seen ? openNames(input.members, CHECK_OF[group]) : [];
    const base = { key: `missing-${group}`, group, title: groupTitle(group, locale), tone: null, questions: [] as string[], note: null, setupTopic: null, link: null, visual: null };
    if (!seen) {
      return [{ ...base, missing: "program", rows: [], lead: r("Diesen Bereich sieht das Programm nicht: Er gehört nicht zu dem, was das Team dem Programm freigegeben hat.", "The programme does not see this area: it is not part of what the team shared with the programme.") }];
    }
    return [{
      ...base,
      missing: "team",
      rows: names.map((name) => ({ label: name, text: r("noch offen", "still open") })),
      lead: names.length > 0
        ? r(`Hier fehlt noch etwas: ${list(names)} ${names.length === 1 ? "hat" : "haben"} das noch nicht ausgefüllt. Sobald alle ausgefüllt und freigegeben haben, steht es hier.`, `Something is still missing: ${list(names)} ${names.length === 1 ? "has" : "have"} not filled this in yet. Once everyone has filled it in and shared it, it appears here.`)
        : r("Hier fehlt noch etwas: Sobald alle im Team das ausgefüllt und freigegeben haben, steht es hier.", "Something is still missing: once everyone in the team has filled this in and shared it, it appears here."),
    }];
  });
}

/** Bei einem Schritt mit Inhalt: wer noch fehlt (z. B. Werte von zwei der drei Personen) - als Satz in `note`. */
export function withOpenNames(step: DurchgangStep, members: readonly { name: string; consented: boolean; steps: Record<string, boolean> }[], locale: AppLocale): DurchgangStep {
  if (step.group === "setup" || step.group === "work" || step.group === "venture") return step;
  const names = openNames(members, CHECK_OF[step.group]);
  if (names.length === 0) return step;
  const list = new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(names);
  const line = reportText(locale, `Noch nicht dabei: ${list}.`, `Not included yet: ${list}.`);
  return { ...step, note: step.note ? `${step.note} ${line}` : line };
}

export function orderSteps(steps: readonly DurchgangStep[]): DurchgangStep[] {
  // Stabile Sortierung nach Gruppe; im Vorhaben steht das Stundenbild vorn.
  const rank = (step: DurchgangStep) => GROUP_ORDER.indexOf(step.group) * 2 + (step.key === "venture-hours" ? 0 : 1);
  return [...steps].sort((a, b) => rank(a) - rank(b));
}

export function neighbours(steps: readonly DurchgangStep[], key: string | undefined): { index: number; current: DurchgangStep | null; previous: DurchgangStep | null; next: DurchgangStep | null } {
  const found = steps.findIndex((step) => step.key === key);
  const index = found >= 0 ? found : 0;
  return { index, current: steps[index] ?? null, previous: steps[index - 1] ?? null, next: steps[index + 1] ?? null };
}
