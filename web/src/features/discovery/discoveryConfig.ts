import { DISCOVERY_COMMITMENT_LEVELS, DISCOVERY_FOUNDER_ROLES, DISCOVERY_REMOTE_MODES, DISCOVERY_VENTURE_GOALS, DISCOVERY_VENTURE_STAGES, type DiscoveryCommitmentLevel, type DiscoveryFounderRole, type DiscoveryRemoteMode, type DiscoveryVentureGoal, type DiscoveryVentureStage } from "@/features/discovery/discoveryTypes";

export const DISCOVERY_TEXT_LIMITS = {
  displayName: 80,
  headline: 160,
  bio: 1200,
  locationRegion: 120,
  industry: 80,
  expertise: 60,
  roleOther: 80,
  availabilityCondition: 200,
  recentStep: 280,
} as const;

export const DISCOVERY_SELECTION_LIMITS = {
  ownRoles: 3,
  seekingRoles: 3,
  industries: 5,
  expertise: 8,
  requiredExpertise: 8,
  // Mehr als zwoelf Bereiche sind keine Suche mehr, sondern eine Liste: Bei
  // 54 Bereichen findet ein Filter ueber die Haelfte davon fast jeden.
  requiredCapabilityAreas: 12,
  priorityWeightsAboveZero: 5,
} as const;

const DISCOVERY_ROLE_LABELS: Record<DiscoveryFounderRole, string> = {
  tech: "Tech",
  product: "Product",
  sales: "Sales",
  growth: "Growth",
  marketing: "Marketing",
  operations: "Operations",
  finance: "Finance",
  design: "Design",
  strategy: "Strategie",
  research: "Research",
  community: "Community",
  other: "Anderer Schwerpunkt",
};

const DISCOVERY_REMOTE_MODE_LABELS: Record<DiscoveryRemoteMode, string> = {
  onsite: "Vor Ort",
  hybrid: "Hybrid",
  remote: "Remote",
  flexible: "Flexibel",
};

const DISCOVERY_COMMITMENT_LABELS: Record<DiscoveryCommitmentLevel, string> = {
  exploring: "Ich orientiere mich noch",
  side_project: "Nebenprojekt",
  part_time: "Teilzeit verbindlich",
  full_time: "Vollzeit",
  all_in: "All-in",
};

const DISCOVERY_VENTURE_STAGE_LABELS: Record<DiscoveryVentureStage, string> = {
  undecided: "Noch offen",
  no_idea_open_to_join: "Keine eigene Idee, offen einzusteigen",
  exploring_ideas: "Ich prüfe Ideen",
  idea_validating: "Ich validiere eine Idee",
  already_building: "Ich baue bereits",
};

const DISCOVERY_VENTURE_GOAL_LABELS: Record<DiscoveryVentureGoal, string> = {
  undecided: "Noch offen",
  explore: "Gemeinsam herausfinden",
  side_project: "Nebenbei aufbauen",
  profitable_business: "Tragfähiges Unternehmen",
  venture_scale: "Stark skalierbares Unternehmen",
  exit_oriented: "Mit klarer Exit-Option",
};

export const DISCOVERY_ROLE_OPTIONS = DISCOVERY_FOUNDER_ROLES.map((value) => ({
  value,
  label: DISCOVERY_ROLE_LABELS[value],
}));

export const DISCOVERY_REMOTE_MODE_OPTIONS = DISCOVERY_REMOTE_MODES.map((value) => ({
  value,
  label: DISCOVERY_REMOTE_MODE_LABELS[value],
}));

export const DISCOVERY_COMMITMENT_OPTIONS = DISCOVERY_COMMITMENT_LEVELS.map((value) => ({
  value,
  label: DISCOVERY_COMMITMENT_LABELS[value],
}));

export const DISCOVERY_VENTURE_STAGE_OPTIONS = DISCOVERY_VENTURE_STAGES.map((value) => ({
  value,
  label: DISCOVERY_VENTURE_STAGE_LABELS[value],
}));

export const DISCOVERY_VENTURE_GOAL_OPTIONS = DISCOVERY_VENTURE_GOALS.map((value) => ({
  value,
  label: DISCOVERY_VENTURE_GOAL_LABELS[value],
}));

/**
 * Die Unterbereiche eines Schwerpunkts - stabile Kennungen, keine Beschriftungen.
 *
 * DIE REIHENFOLGE IST TEIL DES VERTRAGS: `messages/<sprache>/discovery.json` haelt
 * unter `roleHelp.<rolle>.parts` die Beschriftungen in genau dieser Reihenfolge
 * (mit " | " getrennt). Es wird nur hinten angehaengt, nie umsortiert oder
 * gestrichen - gespeichert ist die Kennung, nicht das Wort. So bleibt ein
 * Profil in jeder Sprache lesbar.
 *
 * "Anderer Schwerpunkt" hat keine: Dort steht das freie Feld.
 */
export const DISCOVERY_ROLE_PART_IDS = {
  tech: ["software", "architecture", "data", "ai", "hardware", "security"],
  product: ["discovery", "management", "roadmap", "ux", "prototyping"],
  sales: ["b2b", "b2c", "partnerships", "customer_success"],
  growth: ["performance", "b2c", "partnerships", "data"],
  marketing: ["brand", "performance", "community", "positioning"],
  operations: ["operations", "processes", "recruiting", "leadership", "organization"],
  finance: ["planning", "unit_economics", "controlling", "fundraising", "investor_relations"],
  design: ["ux", "prototyping", "brand_identity"],
  strategy: ["business_model", "pricing", "planning"],
  research: ["interviews", "user_research", "market", "segmentation", "domain"],
  community: ["community", "network", "moderation"],
} as const satisfies Partial<Record<DiscoveryFounderRole, readonly string[]>>;

export type DiscoveryRolePartRole = keyof typeof DISCOVERY_ROLE_PART_IDS;

/** Hoechstens so viele Unterbereiche je Seite (eigene / gesuchte). */
export const DISCOVERY_ROLE_PART_LIMIT = 16;

/** Eine gespeicherte Kennung hat die Form "<rolle>.<teil>", zum Beispiel "product.discovery". */
export function isDiscoveryRolePartId(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const [role, part, ...rest] = value.split(".");
  if (rest.length > 0 || !role || !part) return false;
  const parts = (DISCOVERY_ROLE_PART_IDS as Record<string, readonly string[]>)[role];
  return Boolean(parts?.includes(part));
}

/** Die neun Schwerpunkte, die man in Find waehlen kann (Growth und Community gehen in Marketing und Vertrieb auf). */
export const DISCOVERY_VISIBLE_ROLES = [
  "product", "tech", "design", "sales", "marketing", "finance", "operations", "strategy", "research", "other",
] as const satisfies readonly DiscoveryFounderRole[];

/** Alte Auswahl wird beim naechsten Speichern auf die neun Schwerpunkte gelegt. */
export const DISCOVERY_ROLE_LEGACY_MAP: Partial<Record<DiscoveryFounderRole, DiscoveryFounderRole>> = {
  growth: "marketing",
  community: "marketing",
};
