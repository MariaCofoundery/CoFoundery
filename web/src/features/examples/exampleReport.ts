import { buildCapabilityMap } from "@/features/reporting/capabilityMapModel";
import type { AreaSourcing, CapabilityArea, CapabilityEntry, CapabilityFamily, OwnershipWish } from "@/features/capability/capabilityTypes";
import { PRODUCT_ITEMS, type AreaKey, type ProductMember, type ProductProfile, type ProductTeam } from "@/features/reporting/workstyle/model";
import { WORKSTYLE_PRETEST_V5, type WorkstyleItem } from "@/features/instruments/workstyle/registry";
import type { PersonStrength } from "@/features/capability/strengthData";
import type { DirectionStatement } from "@/features/direction/directionStatementData";
import type { PersonValue } from "@/features/values/valuesModel";
import type { TradeoffsComparisonPerson } from "@/features/modules/tradeoffs/teamParse";
import { BETA_BLOCKS, BETA_CORE_ITEM_IDS, findBetaItem } from "@/features/modules/ventureBeta/registry";
import { clarifyFromPeople } from "@/features/modules/ventureBeta/clarifyModel";
import ventureBetaDe from "../../../messages/de/ventureBeta.json";
import ventureBetaEn from "../../../messages/en/ventureBeta.json";

/**
 * Der Beispielbericht (30.11.2026): ein erfundenes Team aus drei Personen, mit denselben Bauteilen gezeichnet wie ein echter Bericht.
 * Nichts davon liegt in der Datenbank, nichts gehört echten Menschen. Wer den Bericht liest, sieht, was er bekommt, wenn er seine
 * Angaben macht und das Team teilt. Das Beispiel ist so gewählt, dass mehrere Zustände vorkommen (ähnlich, etwas verschieden,
 * entgegengesetzt, offene Verantwortung) - eine Anschauung, keine Aussage über echte Menschen und kein Maßstab.
 * Fassung 5 des Arbeitsprofils; ändert sich der Bericht, ändert sich das Beispiel mit.
 */
export const EXAMPLE_PEOPLE = ["Anna", "Ben", "Carla"] as const;

/** Die Antwortoption einer Zweierwahl auf der linken oder rechten Seite ihres Bereichs (wie in den Tests der Auswertung). */
function optionOnSide(item: WorkstyleItem, side: "left" | "right", strong = false): string {
  const sides = WORKSTYLE_PRETEST_V5.pole_sides?.[item.area_key ?? ""];
  const a = item.poles ? sides?.[item.poles.A] : undefined;
  const pickA = a ? a === side : side === "left";
  return `${strong ? "strong" : "lean"}_${pickA ? "a" : "b"}`;
}

/** Je Bereich ein Grundwert 1..5 (1 = links, 3 = Mitte, 5 = rechts), einzelne Fragen können abweichen. */
function profile(personId: string, base: Partial<Record<AreaKey, number>>, overrides: Record<string, number> = {}): ProductProfile {
  return {
    person_id: personId,
    assessment_id: `example-${personId}`,
    instrument_id: "founder-workstyle-pretest-8-5a-v5",
    manifest_version: "5.0.0",
    item_version: "v5.0",
    completed_at: "2026-11-20T10:00:00Z",
    answers: PRODUCT_ITEMS.map((item) => {
      const value = overrides[item.item_key] ?? base[item.area_key as AreaKey] ?? 3;
      return {
        item_key: item.item_key,
        item_version: item.item_version,
        value: item.response_format === "comparative" ? { optionId: optionOnSide(item, value >= 3 ? "right" : "left") } : { scale: value },
        missing_reason: null,
      };
    }),
  } as ProductProfile;
}

const FAMILIES: CapabilityFamily[] = [
  ["customer_market", 1],
  ["product_value", 2],
  ["strategy_business_model", 3],
  ["technology_delivery", 4],
  ["commercial_growth", 5],
  ["finance_funding", 6],
  ["operations_people", 7],
].map(([family_id, sort_order]) => ({ family_id: family_id as string, sort_order: sort_order as number }));

const AREA_LIST: [string, string, AreaSourcing][] = [
  ["customer_discovery", "customer_market", "internal_only"],
  ["user_research", "customer_market", "component"],
  ["product_management", "product_value", "internal_only"],
  ["ux_design", "product_value", "component"],
  ["business_model", "strategy_business_model", "internal_only"],
  ["pricing", "strategy_business_model", "depends"],
  ["software_engineering", "technology_delivery", "depends"],
  ["technical_architecture", "technology_delivery", "depends"],
  ["b2b_sales", "commercial_growth", "depends"],
  ["marketing_brand", "commercial_growth", "component"],
  ["financial_planning", "finance_funding", "component"],
  ["fundraising", "finance_funding", "depends"],
  ["recruiting", "operations_people", "component"],
  ["data_protection", "operations_people", "component"],
];

export const EXAMPLE_AREAS: CapabilityArea[] = AREA_LIST.map(([area_id, family_id, sourcing], index) => ({ area_id, family_id, sourcing, sort_order: index + 1 }));

type Cap = [string, number | null, OwnershipWish | null];
const caps = (rows: Cap[]) => rows.map(([area_id, application_level, ownership_wish]) => ({ area_id, application_level, ownership_wish })) as ProductMember["capabilities"];

const ANNA: Cap[] = [
  ["customer_discovery", 5, "own"],
  ["user_research", 4, "contribute"],
  ["product_management", 4, "own"],
  ["business_model", 3, "contribute"],
  ["b2b_sales", 3, "own"],
  ["fundraising", 2, "prefer_other"],
  ["data_protection", 1, "prefer_external"],
];
const BEN: Cap[] = [
  ["software_engineering", 5, "own"],
  ["technical_architecture", 5, "own"],
  ["product_management", 3, "contribute"],
  ["ux_design", 2, "prefer_external"],
  ["financial_planning", 2, "prefer_other"],
  ["recruiting", 2, "grow_into"],
];
const CARLA: Cap[] = [
  ["marketing_brand", 4, "own"],
  ["b2b_sales", 4, "own"],
  ["pricing", 3, "contribute"],
  ["customer_discovery", 3, "contribute"],
  ["fundraising", 3, "grow_into"],
  ["recruiting", 3, "contribute"],
];

export function exampleTeam(locale: "de" | "en" = "de"): ProductTeam {
  const people: ProductMember[] = [
    { person_id: "example-anna", name: "Anna", workstyle: profile("example-anna", { EVI: 5, EXP: 3, EL: 5, VOICE: 5, AMB: 2, ORG: 4 }, {}), capabilities: caps(ANNA), alignment: null },
    { person_id: "example-ben", name: "Ben", workstyle: profile("example-ben", { EVI: 1, EXP: 3, EL: 1, VOICE: 2, AMB: 4, ORG: 2 }), capabilities: caps(BEN), alignment: null },
    { person_id: "example-carla", name: "Carla", workstyle: profile("example-carla", { EVI: 4, EXP: 4, EL: 3, VOICE: 4, AMB: 3, ORG: 3 }), capabilities: caps(CARLA), alignment: null },
  ];
  return {
    status: "ready",
    team_id: "example",
    team_name: locale === "en" ? "Example team" : "Beispielteam",
    team_context: "existing_team",
    people,
    taxonomy: { areas: EXAMPLE_AREAS, families: FAMILIES },
    setup_available: false,
    // Durchsicht 30.11.2026: Damit das Kapitel "Was ihr schon vereinbart habt" im Beispiel nicht leer ist - zwei erfundene, bestätigte Themen.
    setup: [
      { item_key: "time_commitment", resolution_status: "clarified", note: locale === "en" ? "For the next twelve weeks: Anna 30, Carla 20, Ben 12 hours. We look at it again in the check-in." : "Für die nächsten zwölf Wochen: Anna 30, Carla 20, Ben 12 Stunden. Im Check-in schauen wir wieder drauf.", confirmed_at: "2026-11-20T10:00:00Z" },
      { item_key: "communication", resolution_status: "documented", note: locale === "en" ? "Monday 30 minutes of planning, otherwise asynchronous in the chat." : "Montags 30 Minuten Planung, sonst asynchron im Chat.", confirmed_at: "2026-11-24T10:00:00Z" },
    ],
  } as ProductTeam;
}

/** Anna als einzelne Person - für den Beispiel-Langbericht "Das bist du". */
export function exampleOwn(locale: "de" | "en" = "de") {
  const en = locale === "en";
  const anna = exampleTeam(locale).people[0]!;
  const entries: CapabilityEntry[] = ANNA.map(([area_id, application_level, ownership_wish], index) => ({ id: `example-${index}`, area_id, application_level: application_level as CapabilityEntry["application_level"], ownership_wish, evidence: [] }));
  const strengths: PersonStrength[] = [
    { id: "s1", label: en ? "Asks before proposing a solution" : "Fragt nach, bevor sie eine Lösung vorschlägt", statement: en ? "I ask before I suggest something." : "Ich frage nach, bevor ich etwas vorschlage.", origin: "own_words", selfFrequency: "often", reflectedFrequency: "almost_always", reflectedWho: "current_colleagues" },
    { id: "s2", label: en ? "Sticks with a topic" : "Bleibt an einem Thema dran", statement: en ? "I stay on it, even when it gets tough." : "Ich bleibe dran, auch wenn es zäh wird.", origin: "own_words", selfFrequency: "almost_always", reflectedFrequency: "often", reflectedWho: "former_colleagues" },
    { id: "s3", label: en ? "Says early when something does not add up" : "Sagt früh, wenn etwas nicht aufgeht", statement: en ? "I say early when something does not add up." : "Ich sage früh, wenn etwas nicht aufgeht.", origin: "own_words", selfFrequency: "sometimes", reflectedFrequency: "often", reflectedWho: "current_colleagues" },
  ] as PersonStrength[];
  const direction: DirectionStatement[] = [
    { id: "d1", facet: "problem_cared_about", statement: en ? "Care teams lose time on documentation nobody reads." : "Pflegeteams verlieren Zeit an Dokumentation, die niemand liest.", confidence: "stated", origin: "own_words" },
    { id: "d2", facet: "meaningful_outcome", statement: en ? "Make work that depends on people more reliable." : "Arbeit, die an Menschen hängt, verlässlicher machen.", confidence: "recurring", origin: "own_words" },
  ];
  const values: PersonValue[] = [
    { key: "ehrlichkeit", label: null, meaning: en ? "Say uncomfortable things early, before they grow." : "Auch unbequeme Dinge früh sagen, bevor sie größer werden." },
    { key: "verantwortung", label: null, meaning: en ? "I keep what I promise." : "Was ich zusage, halte ich." },
    { key: "lernen", label: null, meaning: en ? "Show mistakes, make something of them and not look for blame." : "Fehler zeigen, daraus etwas machen und nicht nach Schuld suchen." },
  ];
  return { name: "Anna", workstyle: anna.workstyle, capabilityMap: buildCapabilityMap(entries, EXAMPLE_AREAS, FAMILIES), strengths, direction, values };
}

/**
 * Der Vorhaben-Vergleich des Beispielteams - seit der Durchsicht 30.11.2026 aus denselben erfundenen Antworten wie der Beispiel-Vergleich und
 * Annas Ich-Beispiel, mit derselben Rechnung wie der echte Bericht (`clarifyFromPeople`). Vorher stand hier etwas von Hand, das Annas
 * eigenen Antworten widersprach.
 */
export function exampleVenture(locale: "de" | "en" = "de") {
  const blocksCopy = (locale === "en" ? ventureBetaEn : ventureBetaDe).blocks as Record<string, { title: string }>;
  const { items, hours, hoursGrid } = clarifyFromPeople(exampleVenturePeople(), locale);
  return {
    status: "ready" as const,
    hours,
    hoursGrid,
    blocks: BETA_BLOCKS.flatMap((block) => {
      const inBlock = items.filter((item) => item.blockKey === block.key);
      return inBlock.length ? [{ key: block.key, title: blocksCopy[block.key]?.title ?? block.key, items: inBlock }] : [];
    }),
  };
}
export const EXAMPLE_VENTURE = exampleVenture("de");

/**
 * Die erfundenen Antworten von Anna, Ben und Carla auf die Fragen zum Vorhaben (Beta) - für den Beispiel-Vergleich. Je Frage eine andere,
 * aber gültige Wahl (ohne Freitext- und Datumsoptionen), Zahlen für Stunden und Monate; so kommen Übereinstimmungen und Unterschiede vor.
 */
export function exampleVenturePeople(): TradeoffsComparisonPerson[] {
  // Beta 2 (07.12.2026): Anna macht das Vorhaben schon hauptberuflich, Ben hat einen Vollzeitjob und will ihn behalten, Carla studiert.
  // So zeigt das Beispiel Tims realen Fall: Anna erwartet „ab Finanzierung hauptberuflich“, Ben plant das nicht (Positionen 0-basiert).
  const picks: Record<string, [number, number, number]> = {
    A01: [0, 1, 2],
    A02: [0, 1, 4],
    C07: [4, 2, 3],
    C09: [4, 2, 2],
    C05: [1, 4, 3],
    C06: [1, 0, 2],
  };
  const numbers: Record<string, [number, number, number]> = { M03: [6, 3, 6] };
  // Die Anschlussfragen je nach Ausgangslage: nur Ben (Job) und Carla (Studium) bekommen sie.
  const followUps: Record<number, { item_key: string; value: Record<string, unknown>; missing_reason: null }[]> = {
    0: [],
    1: [
      { item_key: "C08", value: { optionId: "C08_o5" }, missing_reason: null },
      { item_key: "C10", value: { optionIds: ["C10_o2"] }, missing_reason: null },
      { item_key: "C11", value: { optionId: "C11_o3" }, missing_reason: null },
    ],
    2: [
      { item_key: "C08", value: { optionId: "C08_o4" }, missing_reason: null },
      { item_key: "C10", value: { optionIds: ["C10_o1"] }, missing_reason: null },
    ],
  };
  const plain = (itemId: string) => (findBetaItem(itemId)?.options ?? []).filter((option) => !option.requiresText && !(option as { requiresDate?: boolean }).requiresDate);
  const answersFor = (index: number) =>
    BETA_CORE_ITEM_IDS.flatMap((itemId) => {
      const item = findBetaItem(itemId);
      if (!item) return [];
      if (numbers[itemId]) {
        return [{ item_key: itemId, value: { number: numbers[itemId]![index]!, unit: item.unit ?? "" } as Record<string, unknown>, missing_reason: null }];
      }
      const options = plain(itemId);
      if (options.length === 0) return [];
      const base = picks[itemId] ?? [0, Math.min(1, options.length - 1), 0];
      const option = options[Math.min(base[index]!, options.length - 1)]!;
      return [
        {
          item_key: itemId,
          value: (item.answerFormat === "multi_choice" ? { optionIds: [option.optionId] } : { optionId: option.optionId }) as Record<string, unknown>,
          missing_reason: null,
        },
      ];
    });
  return EXAMPLE_PEOPLE.map((name, index) => ({ personId: `example-${name.toLowerCase()}`, name, isViewer: index === 0, answers: [...answersFor(index), ...(followUps[index] ?? [])] }));
}

/** Beispiel für "Eure Stärken" im Team-Bericht: erfundene Personen, in ihren Worten, ohne Rangfolge. */
export function exampleTeamStrengths(locale: "de" | "en" = "de") {
  const en = locale === "en";
  const own = exampleOwn(locale);
  return [
    // Anna wie in ihrem Ich-Beispiel (dieselben Stärken und derselbe Antrieb), damit beide Beispiele zusammenpassen.
    { personId: "example-anna", name: "Anna", isViewer: false, strengths: own.strengths.map((strength) => ({ label: strength.label, statement: strength.statement })), direction: own.direction.map((entry) => ({ facet: entry.facet, statement: entry.statement })) },
    { personId: "example-ben", name: "Ben", isViewer: false, strengths: [{ label: en ? "Speaks up early" : "Sagt früh Bescheid", statement: en ? "I say early when something does not add up." : "Ich sage früh, wenn etwas nicht aufgeht." }, { label: en ? "Moves fast" : "Macht Tempo", statement: en ? "I get going quickly and prefer to test rather than plan for long." : "Ich gehe schnell ins Handeln und teste lieber, als lange zu planen." }, { label: en ? "Settles disputes" : "Klärt Streit", statement: en ? "I address tension before it gets big." : "Ich spreche Spannungen an, bevor sie groß werden." }], direction: [] },
    { personId: "example-carla", name: "Carla", isViewer: false, strengths: [{ label: en ? "Brings people together" : "Bringt Menschen zusammen", statement: en ? "I know the right people and introduce them to each other." : "Ich kenne die richtigen Leute und stelle sie einander vor." }], direction: [{ facet: "desired_change", statement: en ? "That founding teams in the region find the right people faster." : "Dass Gründungsteams in der Region schneller die richtigen Leute finden." }] },
  ];
}
export const EXAMPLE_TEAM_STRENGTHS = exampleTeamStrengths("de");

/** Annas eigene Antworten zum Vorhaben (dieselben wie im Beispiel-Vergleich) als Zeilen, wie sie die Profilkarte und der Ich-Langbericht lesen. */
export function exampleOwnVentureRows() {
  const anna = exampleVenturePeople()[0]!;
  return anna.answers.map((answer) => ({ block_id: answer.item_key, value: answer.value, missing_code: null }));
}

/** Beispiel für "Eure Werte" im Team-Bericht: Anna wie in ihrem Ich-Beispiel, Ben und Carla erfunden. Keine Plätze im Vergleich. */
export function exampleTeamValues(locale: "de" | "en" = "de") {
  const en = locale === "en";
  const anna = exampleOwn(locale).values;
  const row = (userId: string, slot: number, value: PersonValue) => ({ ...value, userId, slot });
  return {
    rows: [
      ...anna.map((value, index) => row("example-anna", index + 1, value)),
      row("example-ben", 1, { key: "tempo", label: null, meaning: en ? "Try things out instead of planning for weeks." : "Ausprobieren statt wochenlang planen." }),
      row("example-ben", 2, { key: "ehrlichkeit", label: null, meaning: en ? "Saying what does not work." : "Sagen, was nicht funktioniert." }),
      row("example-ben", 3, { key: "freiheit", label: null, meaning: null }),
      row("example-carla", 1, { key: "zusammenhalt", label: null, meaning: en ? "Nobody is left alone with a problem." : "Niemand bleibt mit einem Problem allein." }),
      row("example-carla", 2, { key: "verantwortung", label: null, meaning: null }),
      row("example-carla", 3, { key: "nachhaltigkeit", label: null, meaning: null }),
    ],
    sharing: EXAMPLE_PEOPLE.map((name) => ({ userId: `example-${name.toLowerCase()}`, name, shared: true, isSelf: false })),
  };
}
