import { buildCapabilityMap } from "@/features/reporting/capabilityMapModel";
import type { AreaSourcing, CapabilityArea, CapabilityEntry, CapabilityFamily, OwnershipWish } from "@/features/capability/capabilityTypes";
import { PRODUCT_ITEMS, type AreaKey, type ProductMember, type ProductProfile, type ProductTeam } from "@/features/reporting/workstyle/model";
import { WORKSTYLE_PRETEST_V5, type WorkstyleItem } from "@/features/instruments/workstyle/registry";
import type { PersonStrength } from "@/features/capability/strengthData";
import type { DirectionStatement } from "@/features/direction/directionStatementData";
import type { PersonValue } from "@/features/values/valuesModel";
import type { TradeoffsComparisonPerson } from "@/features/modules/tradeoffs/teamParse";
import { BETA_CORE_ITEM_IDS, findBetaItem } from "@/features/modules/ventureBeta/registry";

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

export function exampleTeam(): ProductTeam {
  const people: ProductMember[] = [
    { person_id: "example-anna", name: "Anna", workstyle: profile("example-anna", { EVI: 5, EXP: 3, EL: 5, VOICE: 5, AMB: 2, ORG: 4 }, {}), capabilities: caps(ANNA), alignment: null },
    { person_id: "example-ben", name: "Ben", workstyle: profile("example-ben", { EVI: 1, EXP: 3, EL: 1, VOICE: 2, AMB: 4, ORG: 2 }), capabilities: caps(BEN), alignment: null },
    { person_id: "example-carla", name: "Carla", workstyle: profile("example-carla", { EVI: 4, EXP: 4, EL: 3, VOICE: 4, AMB: 3, ORG: 3 }), capabilities: caps(CARLA), alignment: null },
  ];
  return {
    status: "ready",
    team_id: "example",
    team_name: "Beispielteam",
    team_context: "existing_team",
    people,
    taxonomy: { areas: EXAMPLE_AREAS, families: FAMILIES },
    setup_available: false,
    setup: [],
  } as ProductTeam;
}

/** Anna als einzelne Person - für den Beispiel-Langbericht "Dein Gründerprofil". */
export function exampleOwn() {
  const anna = exampleTeam().people[0]!;
  const entries: CapabilityEntry[] = ANNA.map(([area_id, application_level, ownership_wish], index) => ({ id: `example-${index}`, area_id, application_level: application_level as CapabilityEntry["application_level"], ownership_wish, evidence: [] }));
  const strengths: PersonStrength[] = [
    { id: "s1", label: "Fragt nach, bevor sie eine Lösung vorschlägt", statement: "Ich frage nach, bevor ich etwas vorschlage.", origin: "own_words", selfFrequency: "often", reflectedFrequency: "almost_always", reflectedWho: "current_colleagues" },
    { id: "s2", label: "Bleibt an einem Thema dran", statement: "Ich bleibe dran, auch wenn es zäh wird.", origin: "own_words", selfFrequency: "almost_always", reflectedFrequency: "often", reflectedWho: "former_colleagues" },
    { id: "s3", label: "Sagt früh, wenn etwas nicht aufgeht", statement: "Ich sage früh, wenn etwas nicht aufgeht.", origin: "own_words", selfFrequency: "sometimes", reflectedFrequency: "often", reflectedWho: "current_colleagues" },
  ] as PersonStrength[];
  const direction: DirectionStatement[] = [
    { id: "d1", facet: "problem_cared_about", statement: "Pflegeteams verlieren Zeit an Dokumentation, die niemand liest.", confidence: "stated", origin: "own_words" },
    { id: "d2", facet: "meaningful_outcome", statement: "Arbeit, die an Menschen hängt, verlässlicher machen.", confidence: "recurring", origin: "own_words" },
  ];
  const values: PersonValue[] = [
    { key: "ehrlichkeit", label: null, meaning: "Auch unbequeme Dinge früh sagen, bevor sie größer werden." },
    { key: "verantwortung", label: null, meaning: "Was ich zusage, halte ich." },
    { key: "lernen", label: null, meaning: "Fehler zeigen, daraus etwas machen und nicht nach Schuld suchen." },
  ];
  return { name: "Anna", workstyle: anna.workstyle, capabilityMap: buildCapabilityMap(entries, EXAMPLE_AREAS, FAMILIES), strengths, direction, values };
}

/** Der Vorhaben-Vergleich des Beispielteams: drei erfundene Themen, bei denen ein Gespräch lohnt. */
export const EXAMPLE_VENTURE = {
  status: "ready" as const,
  blocks: [
    {
      key: "time",
      title: "Zeit und Commitment",
      items: [
        {
          itemId: "C01",
          prompt: "Wie viele Stunden pro Woche kannst du in den nächsten zwölf Wochen realistisch und verlässlich einplanen?",
          answers: [
            { name: "Anna", text: "30 Stunden pro Woche" },
            { name: "Ben", text: "12 Stunden pro Woche" },
            { name: "Carla", text: "20 Stunden pro Woche" },
          ],
        },
      ],
    },
    {
      key: "money",
      title: "Geld und Risiko",
      items: [
        {
          itemId: "M02",
          prompt: "Wie viel eigenes Geld wärst du bereit, zusätzlich in das Vorhaben zu stecken?",
          answers: [
            { name: "Anna", text: "Bis 2.000 €" },
            { name: "Ben", text: "Kein zusätzliches eigenes Geld" },
            { name: "Carla", text: "Über 2.000 € bis 10.000 €" },
          ],
        },
      ],
    },
  ],
};

/**
 * Die erfundenen Antworten von Anna, Ben und Carla auf die Fragen zum Vorhaben (Beta) - für den Beispiel-Vergleich. Je Frage eine andere,
 * aber gültige Wahl (ohne Freitext- und Datumsoptionen), Zahlen für Stunden und Monate; so kommen Übereinstimmungen und Unterschiede vor.
 */
export function exampleVenturePeople(): TradeoffsComparisonPerson[] {
  const picks: Record<string, [number, number, number]> = {};
  const numbers: Record<string, [number, number, number]> = { C01: [30, 12, 20], C02: [30, 25, 20], M03: [6, 3, 6] };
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
  return EXAMPLE_PEOPLE.map((name, index) => ({ personId: `example-${name.toLowerCase()}`, name, isViewer: index === 0, answers: answersFor(index) }));
}

/** Beispiel für "Eure Stärken" im Team-Bericht: erfundene Personen, in ihren Worten, ohne Rangfolge. */
export const EXAMPLE_TEAM_STRENGTHS = [
  { personId: "example-anna", name: "Anna", isViewer: false, strengths: [{ label: "Fragt nach", statement: "Ich frage nach, bevor ich eine Lösung vorschlage." }, { label: "Bleibt dran", statement: "Ich bleibe an einem Thema dran, auch wenn es zäh wird." }], direction: [] },
  { personId: "example-ben", name: "Ben", isViewer: false, strengths: [{ label: "Sagt früh Bescheid", statement: "Ich sage früh, wenn etwas nicht aufgeht." }, { label: "Macht Tempo", statement: "Ich gehe schnell ins Handeln und teste lieber, als lange zu planen." }, { label: "Klärt Streit", statement: "Ich spreche Spannungen an, bevor sie groß werden." }], direction: [] },
  { personId: "example-carla", name: "Carla", isViewer: false, strengths: [{ label: "Bringt Menschen zusammen", statement: "Ich kenne die richtigen Leute und stelle sie einander vor." }], direction: [] },
];
