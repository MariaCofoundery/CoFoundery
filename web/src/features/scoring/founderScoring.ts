import { scoreFounderAlignmentV2 } from "@/features/scoring/founderCompatibilityScoringV2";

export type Answer = {
  question_id: string;
  dimension: string;
  value: number;
};

export type PersonAnswers = Answer[];

export type TeamScoringInput = {
  personA: PersonAnswers;
  personB: PersonAnswers;
};

export type ConflictRiskLevel = "low" | "medium" | "high" | "insufficient_data";
export type FitCategory = "very_high" | "high" | "mixed" | "low" | "insufficient_data";
export type TensionCategory = "low" | "moderate" | "elevated" | "insufficient_data";
export type PatternCategory =
  | "aligned"
  | "hidden_difference"
  | "moderate_difference"
  | "clear_difference"
  | "insufficient_data";
export type ReportInsight = {
  kind: "strength" | "complementary_dynamic" | "tension";
  dimension: string | null;
  title: string;
  priorityScore: number;
  source: string;
};

export type ExecutiveInsights = {
  topStrength: ReportInsight | null;
  topComplementaryDynamic: ReportInsight | null;
  topTension: ReportInsight | null;
};

export type DimensionResult = {
  dimension: string;
  scoreA: number | null;
  scoreB: number | null;
  jointState?:
    | "BOTH_LOW"
    | "BOTH_MID"
    | "BOTH_HIGH"
    | "LOW_MID"
    | "MID_HIGH"
    | "OPPOSITE"
    | null;
  hasSharedBlindSpotRisk?: boolean;
  meanDistance: number | null;
  distance: number | null;
  itemDistance: number | null;
  oppositionCount: number;
  hiddenDifferenceScore: number | null;
  hasHiddenDifferences: boolean;
  patternCategory: PatternCategory;
  alignment: number | null;
  alignmentCategory: FitCategory;
  complementarity: number | null;
  teamFit: number | null;
  fitCategory: FitCategory;
  conflictRisk: ConflictRiskLevel;
  tensionScore: number | null;
  tensionCategory: TensionCategory;
  dynamicLabel: string | null;
  isComplementaryDynamic: boolean;
  // Internal markers kept for technical checks. Later report/UI should prefer the
  // structured fields below instead of rendering "red/green flag" labels directly.
  redFlags: string[];
  greenFlags: string[];
  collaborationStrengths: string[];
  complementaryDynamics: string[];
  potentialTensionAreas: string[];
};

export type TeamScoringResult = {
  dimensions: DimensionResult[];
  overallFit: number | null;
  overallTension: number | null;
  alignmentScore?: number | null;
  workingCompatibilityScore?: number | null;
  sharedBlindSpotRisk?: boolean;
  sharedBlindSpotDimensions?: string[];
  // Deprecated compatibility alias. Active V2 report logic should read overallTension.
  conflictRiskIndex: number | null;
  overallRedFlags: string[];
  overallGreenFlags: string[];
  overallCollaborationStrengths: string[];
  overallComplementaryDynamics: string[];
  overallPotentialTensionAreas: string[];
  executiveInsights: ExecutiveInsights;
};

const DIMENSION_ORDER = [
  "Unternehmenslogik",
  "Entscheidungslogik",
  "Risikoorientierung",
  "Arbeitsstruktur & Zusammenarbeit",
  "Commitment",
  "Konfliktstil",
] as const;

type KnownDimension = (typeof DIMENSION_ORDER)[number];

function normalizeDimensionKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\w\s&]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const DIMENSION_ALIASES: Record<string, KnownDimension> = {
  "unternehmenslogik": "Unternehmenslogik",
  "unternehmens logik": "Unternehmenslogik",
  "vision & unternehmenshorizont": "Unternehmenslogik",
  "vision unternehmenshorizont": "Unternehmenslogik",
  "vision": "Unternehmenslogik",
  "unternehmenshorizont": "Unternehmenslogik",
  "entscheidungslogik": "Entscheidungslogik",
  "entscheidung": "Entscheidungslogik",
  "entscheidungen": "Entscheidungslogik",
  "risikoorientierung": "Risikoorientierung",
  "risiko": "Risikoorientierung",
  "arbeitsstruktur & zusammenarbeit": "Arbeitsstruktur & Zusammenarbeit",
  "arbeitsstruktur zusammenarbeit": "Arbeitsstruktur & Zusammenarbeit",
  "zusammenarbeit": "Arbeitsstruktur & Zusammenarbeit",
  "arbeitsstruktur": "Arbeitsstruktur & Zusammenarbeit",
  "commitment": "Commitment",
  "konfliktstil": "Konfliktstil",
  "konflikt": "Konfliktstil",
};

export function normalizeDimensionName(dimension: string): string {
  const normalized = normalizeDimensionKey(dimension);
  return DIMENSION_ALIASES[normalized] ?? dimension.trim();
}

export function scoreFounderAlignment(input: TeamScoringInput): TeamScoringResult {
  return scoreFounderAlignmentV2(input);
}

/*
Example usage:

const result = scoreFounderAlignment({
  personA: [
    { question_id: "q1", dimension: "Unternehmenslogik", value: 100 },
    { question_id: "q2", dimension: "Unternehmenslogik", value: 75 },
    { question_id: "q3", dimension: "Commitment", value: 100 },
  ],
  personB: [
    { question_id: "q1", dimension: "Unternehmenslogik", value: 75 },
    { question_id: "q2", dimension: "Unternehmenslogik", value: 75 },
    { question_id: "q3", dimension: "Commitment", value: 50 },
  ],
});

console.log(result.overallFit);
console.log(result.dimensions[0]);
*/
