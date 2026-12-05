import type { AreaKey } from "@/features/reporting/workstyle/model";

/**
 * Arbeitsweise einer Person in der dritten Person, fuer alle, die sie mit Freigabe lesen (Begleitung, Programm) - abgenommen am 05.12.2026,
 * https://claude.ai/artifact/DMyhN719kriK3D2YyvPay9. Nur Fassung 5. `{name}` ist der Vorname; die Saetze kommen ohne „er“ und „sie“ aus,
 * weil wir nicht wissen, wie jemand angesprochen werden moechte. Die Frage zum Weiterdenken bleibt in der Du-Form (die Begleitung stellt sie
 * direkt), deshalb steht sie hier nicht. Die Zweierwahlen (EVI, EL, VOICE, ORG) kennen keine Mitte; ihre Mitte-Saetze sind nur Rueckfall.
 */
type Band = "upper" | "middle" | "lower";
export type OtherCopyV5 = {
  short: Record<Band, string>;
  direction: Record<Band, string>;
  mixedBy: Record<"both" | "upper" | "lower", string>;
  bands: Record<Band, string>;
  clearer?: { upper: string; lower: string };
  note?: string;
};

export const ICH_V5_OTHER: Record<AreaKey, OtherCopyV5> = {
  EVI: {
    short: { upper: "{name} schaut lieber noch einmal genauer hin.", lower: "{name} lässt eine erste Einschätzung eher stehen.", middle: "Meist irgendwo dazwischen." },
    direction: {
      upper: "{name} schaut lieber noch einmal genauer hin, bevor etwas festgelegt wird, und auch danach noch, wenn etwas Neues auftaucht. Ein nachvollziehbarer Gegenpunkt ist für {name} ein guter Grund, die eigene Einschätzung zu überprüfen.",
      lower: "Wenn eine Einschätzung einmal steht, lässt {name} sie meistens auch stehen und macht damit weiter. Neue Infos nimmt {name} schon mit, aber sie sind selten ein Anlass, alles noch mal aufzumachen.",
      middle: "Ob {name} genauer prüft oder eine Einschätzung stehen lässt, bleibt meistens offen.",
    },
    mixedBy: {
      both: "Mal schaut {name} bei einer Entscheidung noch einmal genauer hin, mal bleibt sie einfach stehen. Das hängt ziemlich von der Situation ab.",
      upper: "Manches prüft {name} noch einmal genauer, bei anderem gibt es keine klare Richtung.",
      lower: "Manches lässt {name} eher stehen, bei anderem gibt es keine klare Richtung.",
    },
    bands: { upper: "Hier prüft {name} eher noch einmal", middle: "Hier kommt es darauf an", lower: "Hier lässt {name} es eher stehen" },
  },
  EXP: {
    short: { upper: "{name} baut auf Erfahrung.", lower: "{name} schätzt eher frisch ein.", middle: "Erfahrung zählt mit." },
    direction: {
      upper: "Was {name} schon erlebt hat, prägt das Urteil ziemlich stark. Kommt eine Situation bekannt vor, lässt {name} sich davon leiten, auch wenn eine Lösung auf dem Papier überzeugt oder noch Informationen fehlen.",
      lower: "Frühere Erfahrungen spielen für {name} eher eine Nebenrolle. {name} schaut sich eine Situation lieber so an, wie sie jetzt ist, auch wenn sie bekannt vorkommt.",
      middle: "Frühere Erfahrungen zählen bei {name} mit, geben aber selten allein den Ausschlag. Sie sind eher ein Hinweis unter mehreren.",
    },
    mixedBy: {
      both: "Manchmal stützt {name} sich stark auf frühere Erfahrungen, in anderen Situationen spielen sie kaum eine Rolle.",
      upper: "In manchen Situationen stützt {name} sich stark auf Erfahrung, in anderen nur teilweise.",
      lower: "In manchen Situationen spielt Erfahrung für {name} kaum eine Rolle, in anderen zählt sie ein Stück weit mit.",
    },
    bands: { upper: "Hier zählt Erfahrung für {name} stark", middle: "Hier zählt sie teilweise", lower: "Hier zählt sie für {name} wenig" },
    clearer: { upper: "zählt Erfahrung für {name} deutlich mehr", lower: "zählt Erfahrung für {name} deutlich weniger" },
  },
  EL: {
    short: { upper: "{name} probiert lieber erst aus.", lower: "{name} klärt lieber erst.", middle: "Meist irgendwo dazwischen." },
    direction: {
      upper: "Wenn sich etwas mit wenig Aufwand testen lässt, probiert {name} es lieber im Kleinen aus, als noch länger darüber zu reden. Ein echter Versuch sagt {name} meistens mehr als die nächste Runde am Tisch.",
      lower: "Offene Fragen klärt {name} lieber erst, im Gespräch oder durch Nachdenken, bevor etwas ausprobiert wird. Auch wenn sich etwas im Kleinen testen ließe, will {name} vorher wissen, was genau dabei herauskommen soll.",
      middle: "Ob {name} erst ausprobiert oder erst klärt, bleibt in den meisten Situationen offen.",
    },
    mixedBy: {
      both: "Mal probiert {name} etwas einfach aus, mal soll es vorher geklärt sein. Das hängt ziemlich von der Situation ab.",
      upper: "Manchmal testet {name} lieber zuerst, in anderen Situationen gibt es keine klare Richtung.",
      lower: "Manchmal klärt {name} lieber zuerst, in anderen Situationen gibt es keine klare Richtung.",
    },
    bands: { upper: "Hier probiert {name} eher aus", middle: "Hier kommt es darauf an", lower: "Hier klärt {name} eher erst" },
  },
  VOICE: {
    short: { upper: "{name} spricht Dinge gleich an.", lower: "{name} wartet eher ab.", middle: "Meist irgendwo dazwischen." },
    direction: {
      upper: "Fällt {name} etwas Wichtiges auf, kommt es zur Sprache, auch wenn die anderen sich eigentlich schon einig sind oder fast fertig. Lieber kommt ein Punkt jetzt auf den Tisch als irgendwann später.",
      lower: "Bei einem Gegenpunkt wartet {name} eher erst mal ab, gerade wenn die Runde schon einig ist oder abschließen möchte. Von sich aus spricht {name} ihn dann eher nicht gleich an.",
      middle: "Ob {name} einen Einwand gleich anspricht, bleibt in den meisten Situationen offen.",
    },
    mixedBy: {
      both: "{name} spricht manches gleich an und wartet bei anderem lieber erst mal ab.",
      upper: "{name} spricht manches gleich an, bei anderem gibt es keine klare Richtung.",
      lower: "Bei manchem wartet {name} eher ab, bei anderem gibt es keine klare Richtung.",
    },
    bands: { upper: "Hier spricht {name} es eher an", middle: "Hier kommt es darauf an", lower: "Hier wartet {name} eher ab" },
  },
  AMB: {
    short: { upper: "Offenes macht {name} eher unruhig.", lower: "Offenes lässt {name} eher ruhig.", middle: "Offenes macht {name} etwas unruhig." },
    direction: {
      upper: "Wenn wichtige Fragen offen bleiben und sich gerade nicht klären lassen, macht das {name} eher unruhig. Etwa wenn Rückmeldungen sich widersprechen oder es mehrere mögliche Erklärungen gibt.",
      lower: "Offene Fragen, die sich gerade nicht klären lassen, machen {name} eher nicht unruhig. Widersprüchliche Rückmeldungen oder mehrere mögliche Erklärungen bringen {name} nicht so schnell aus der Ruhe.",
      middle: "Wenn wichtige Fragen offen bleiben, macht das {name} etwas unruhig, aber nicht sehr.",
    },
    mixedBy: {
      both: "Manche offenen Situationen machen {name} ziemlich unruhig, andere kaum.",
      upper: "Manche offenen Situationen machen {name} ziemlich unruhig, andere nur etwas.",
      lower: "Manche offenen Situationen lassen {name} ziemlich ruhig, andere machen etwas unruhig.",
    },
    bands: { upper: "Das macht {name} eher unruhig", middle: "Das macht {name} etwas unruhig", lower: "Das lässt {name} eher ruhig" },
    clearer: { upper: "macht das {name} deutlich unruhiger", lower: "lässt das {name} deutlich ruhiger" },
    note: "Das beschreibt ein Empfinden, nicht, wie {name} in der Situation handelt.",
  },
  ORG: {
    short: { upper: "{name} hält eher Kurs.", lower: "{name} bleibt eher flexibel.", middle: "Meist irgendwo dazwischen." },
    direction: {
      upper: "Bei mehreren Aufgaben oder Abweichungen hält {name} lieber Kurs, bleibt bei dem, was gerade läuft, konzentriert sich auf wenige Dinge und ändert den Plan erst, wenn eine Abweichung wirklich ins Gewicht fällt.",
      lower: "{name} bleibt lieber beweglich, hält mehrere Dinge gleichzeitig in Bewegung, kümmert sich auch mal sofort um etwas Neues und passt den Plan früh an, wenn etwas anders läuft.",
      middle: "Ob {name} Kurs hält oder den Plan anpasst, bleibt meistens offen.",
    },
    mixedBy: {
      both: "{name} hält mal eher Kurs und passt den Plan mal ziemlich schnell an, je nachdem, worum es gerade geht.",
      upper: "Bei manchem hält {name} Kurs, bei anderem gibt es keine klare Richtung.",
      lower: "Bei manchem passt {name} eher flexibel an, bei anderem gibt es keine klare Richtung.",
    },
    bands: { upper: "Hier hält {name} eher Kurs", middle: "Hier kommt es darauf an", lower: "Hier passt {name} eher flexibel an" },
  },
};

export const ICH_V5_OTHER_EN: Record<AreaKey, OtherCopyV5> = {
  EVI: {
    short: { upper: "{name} prefers another close look.", lower: "{name} tends to keep the first assessment.", middle: "Usually somewhere in between." },
    direction: {
      upper: "{name} would rather take another close look before anything is settled, and again afterwards if something new comes up. A reasonable counterpoint is a good reason for {name} to check the assessment again.",
      lower: "Once an assessment stands, {name} usually lets it stand and keeps going. {name} does take new information on board, but it rarely leads to reopening everything.",
      middle: "Whether {name} checks more closely or lets an assessment stand mostly stays open.",
    },
    mixedBy: {
      both: "Sometimes {name} takes another close look at a decision, sometimes it simply stands. That depends quite a bit on the situation.",
      upper: "Some things {name} takes another close look at; on others there is no clear direction.",
      lower: "Some assessments {name} tends to let stand; on others there is no clear direction.",
    },
    bands: { upper: "Here {name} tends to check again", middle: "Here it depends", lower: "Here {name} tends to let it stand" },
  },
  EXP: {
    short: { upper: "{name} draws on experience.", lower: "{name} prefers a fresh assessment.", middle: "Experience counts too." },
    direction: {
      upper: "What {name} has experienced shapes the judgement quite strongly. When a situation feels familiar, {name} lets that guide the way, even when a solution looks convincing on paper or information is missing.",
      lower: "Past experience plays more of a side role for {name}. {name} would rather look at a situation as it is now, even if it feels familiar.",
      middle: "Past experience counts for {name}, but rarely decides on its own. It's more one hint among several.",
    },
    mixedBy: {
      both: "Sometimes {name} leans heavily on past experience, in other situations it hardly plays a role.",
      upper: "In some situations {name} relies strongly on experience, in others only partly.",
      lower: "In some situations experience hardly plays a role for {name}, in others it counts to some extent.",
    },
    bands: { upper: "Experience matters strongly to {name} here", middle: "Experience plays some part here", lower: "Experience matters less to {name} here" },
    clearer: { upper: "experience counts clearly more for {name}", lower: "experience counts clearly less for {name}" },
  },
  EL: {
    short: { upper: "{name} prefers trying it first.", lower: "{name} prefers clarifying first.", middle: "Usually somewhere in between." },
    direction: {
      upper: "When something can be tested with little effort, {name} would rather try it on a small scale than keep talking about it. A real test usually tells {name} more than another round at the table.",
      lower: "{name} would rather clarify open questions first, in conversation or by thinking them through, before anything is tried. Even when something could be tested on a small scale, {name} wants to know beforehand what it's supposed to show.",
      middle: "Whether {name} tries something first or clarifies first stays open in most situations.",
    },
    mixedBy: {
      both: "Sometimes {name} just tries something, sometimes it should be clarified first. That depends quite a bit on the situation.",
      upper: "Sometimes {name} prefers to test first; in other situations there is no clear direction.",
      lower: "Sometimes {name} prefers to clarify first; in other situations there is no clear direction.",
    },
    bands: { upper: "Here {name} tends to try it", middle: "Here it depends", lower: "Here {name} tends to clarify first" },
  },
  VOICE: {
    short: { upper: "{name} raises things straight away.", lower: "{name} tends to wait and see.", middle: "Usually somewhere in between." },
    direction: {
      upper: "When {name} notices something important, it gets raised, even if the others have basically agreed or are almost done. Better to put a point on the table now than at some later stage.",
      lower: "With a counterpoint, {name} tends to wait first, especially when the group already agrees or wants to wrap up. {name} is less likely to raise it straight away.",
      middle: "Whether {name} raises a concern straight away stays open in most situations.",
    },
    mixedBy: {
      both: "{name} raises some things right away and would rather wait a bit with others.",
      upper: "{name} raises some things straight away; on others there is no clear direction.",
      lower: "On some things {name} tends to wait and see; on others there is no clear direction.",
    },
    bands: { upper: "Here {name} tends to raise it", middle: "Here it depends", lower: "Here {name} tends to wait" },
  },
  AMB: {
    short: { upper: "Open questions tend to make {name} uneasy.", lower: "Open questions tend not to unsettle {name}.", middle: "Open questions make {name} a little uneasy." },
    direction: {
      upper: "When important questions stay open and can't be settled right now, that tends to make {name} uneasy. For example when feedback is contradictory or there are several possible explanations.",
      lower: "Open questions that can't be settled right now tend not to make {name} uneasy. Contradictory feedback or several possible explanations don't easily unsettle {name}.",
      middle: "When important questions stay open, that makes {name} a little uneasy, but not much.",
    },
    mixedBy: {
      both: "Some open situations make {name} quite uneasy, others hardly at all.",
      upper: "Some open situations make {name} quite uneasy, others only a little.",
      lower: "Some open situations hardly unsettle {name}, others cause a little unease.",
    },
    bands: { upper: "This tends to make {name} uneasy", middle: "This makes {name} a little uneasy", lower: "This tends not to unsettle {name}" },
    clearer: { upper: "{name} is clearly more uneasy", lower: "{name} is clearly less unsettled" },
    note: "This describes a feeling, not how {name} acts in the situation.",
  },
  ORG: {
    short: { upper: "{name} tends to hold a steady course.", lower: "{name} tends to stay flexible.", middle: "Usually somewhere in between." },
    direction: {
      upper: "With several tasks or deviations, {name} would rather hold a steady course, stay with what's under way, focus on a few things and change the plan only when a deviation really matters.",
      lower: "{name} would rather stay flexible, keep several things moving at once, sometimes jump straight to something new and adjust the plan early when things go differently.",
      middle: "Whether {name} holds the course or adjusts the plan mostly stays open.",
    },
    mixedBy: {
      both: "{name} sometimes holds a steady course and sometimes adjusts the plan quite quickly, depending on what's at stake.",
      upper: "On some things {name} holds a steady course; on others there is no clear direction.",
      lower: "On some things {name} adjusts flexibly; on others there is no clear direction.",
    },
    bands: { upper: "Here {name} tends to hold course", middle: "Here it depends", lower: "Here {name} tends to adjust flexibly" },
  },
};

/** Eine Situation ohne klare Richtung, bei sonst klarer Richtung. */
export const LESS_DEFINITE_OTHER = { de: "Nur in einer Situation ist {name} weniger eindeutig: {sit}.", en: "Only in one situation is {name} less definite: {sit}." } as const;

export const fillName = (text: string, name: string) => text.replaceAll("{name}", name);

/** Vorname fuer die Saetze; heisst im Team noch jemand so, der volle Name (05.12.2026). */
export function shortNameFor(name: string, team: readonly string[] = []): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  if (!first) return name;
  const clash = team.some((other) => other !== name && other.trim().split(/\s+/)[0] === first);
  return clash ? name : first;
}

/**
 * Einzelne Zweierwahlen, die in Fassung 5 als eigener Satz unter „Mehr dazu“ stehen (ORG-01, ORG-02), in der dritten Person.
 * `{eher}` wird zu „eher“ oder „deutlich eher“ (EN `{preference}`: "tends to" / "strongly prefers to").
 */
export const PREFERENCES_OTHER: Record<string, { A: string; B: string }> = {
  "ORG-01": {
    A: "Vor einem größeren Vorhaben legt {name} sich {eher} zuerst konkrete Schritte zurecht, bevor es richtig losgeht.",
    B: "Vor einem größeren Vorhaben startet {name} {eher} direkt mit einem Einstieg und sortiert den Rest unterwegs.",
  },
  "ORG-02": {
    A: "Läuft eine Aufgabe über mehrere Wochen ohne feste Zwischentermine, arbeitet {name} {eher} im eigenen Rhythmus auf das Ziel zu und merkt an der Sache selbst, ob es zeitlich passt.",
    B: "Läuft eine Aufgabe über mehrere Wochen ohne feste Zwischentermine, setzt {name} sich {eher} selbst feste Zwischenziele, um zu prüfen, ob der Zeitplan hält.",
  },
};
export const PREFERENCES_OTHER_EN: Record<string, { A: string; B: string }> = {
  "ORG-01": {
    A: "Facing a larger undertaking, {name} {preference} work out concrete steps first before really getting going.",
    B: "Facing a larger undertaking, {name} {preference} start right away with a first foothold and sort out the rest along the way.",
  },
  "ORG-02": {
    A: "When a task runs for several weeks without fixed checkpoints, {name} {preference} work toward the goal at their own rhythm and sense from the work itself whether the timing fits.",
    B: "When a task runs for several weeks without fixed checkpoints, {name} {preference} set fixed intermediate goals to check whether the schedule holds.",
  },
};
