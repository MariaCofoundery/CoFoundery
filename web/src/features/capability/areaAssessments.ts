/**
 * Redaktionelle Einordnung der Fähigkeitsbereiche für die Team-Aufstellung (Fassung 1, 28.11.2026).
 *
 * WICHTIG: Das ist ein VORSCHLAG, noch nicht von Fachleuten geprüft. Es gibt keine Studie, die diese Bereiche einzeln einstuft; die
 * Einordnung folgt der Grundlogik aus Untersuchungen (Routinearbeit lässt sich eher ersetzen, Analyse und Führung werden eher
 * ergänzt) und ist eine begründete Meinung mit Stand November 2026. Sie ist ein Anlass zum Gespräch, kein Messwert, kein Versprechen
 * und löst nie von selbst etwas aus. Die Oberfläche sagt das auch ("Fassung 1, noch nicht geprüft").
 *
 * Stufen:
 *   takeover  KI übernimmt vieles - wiederkehrende, regelbasierte Arbeit mit klaren Eingaben und digitalem Ergebnis
 *   support   KI unterstützt - die Maschine bereitet vor, entwirft, wertet aus; Menschen entscheiden und verantworten
 *   human     Mensch bleibt zentral - Beziehung, Urteil, Verantwortung oder körperliche Arbeit
 *
 * Kernbereiche je Art des Vorhabens: rund zehn Bereiche je Art (9 bis 12), die typischerweise zum Kern gehören. Auch das ist ein Vorschlag.
 * Ein Bereich ohne Angabe im Team bleibt "unbekannt", nie eine Lücke (siehe componentsModel).
 */
export type AiLevel = "takeover" | "support" | "human";
export type StartupTypeId = "software" | "consumer" | "hardware" | "service" | "platform";

/** Version und Stand dieser Einordnung - wird beim Prüfen hochgezählt. */
export const AREA_ASSESSMENT_VERSION = { version: 1, asOf: "2026-11-28", reviewed: false } as const;

export const AI_LEVEL: Record<string, AiLevel> = {
  b2b_sales: "support",
  b2c_growth: "support",
  marketing_brand: "support",
  performance_marketing: "takeover",
  partnerships: "human",
  customer_success: "support",
  community: "human",
  public_speaking: "human",
  facilitation: "human",
  networking: "human",
  difficult_conversations: "human",
  teaching_mentoring: "support",
  customer_discovery: "support",
  user_research: "support",
  market_analysis: "takeover",
  target_segments: "support",
  industry_domain: "support",
  financial_planning: "support",
  unit_economics: "support",
  accounting_controlling: "takeover",
  fundraising: "human",
  investor_relations: "human",
  corporate_legal: "support",
  ip: "support",
  data_protection: "support",
  compliance_regulatory: "support",
  security: "support",
  operations: "support",
  process_design: "takeover",
  recruiting: "support",
  people_management: "human",
  org_design: "human",
  product_discovery: "support",
  product_management: "support",
  product_strategy: "human",
  ux_design: "support",
  prototyping: "takeover",
  business_model: "human",
  pricing: "support",
  positioning: "support",
  strategic_planning: "human",
  software_engineering: "support",
  technical_architecture: "support",
  data_analytics: "support",
  ai_ml: "support",
  hardware_production: "human",
  service_delivery: "support",
  owning_outcomes: "human",
  deciding_under_uncertainty: "human",
  prioritising: "human",
  structuring_work: "support",
  handing_over: "human",
  reviewing_setbacks: "human",
};

export const STARTUP_TYPES: { id: StartupTypeId; de: string; en: string; core: readonly string[] }[] = [
  { id: "software", de: "Software (B2B)", en: "Software (B2B)", core: ["b2b_sales", "customer_success", "customer_discovery", "user_research", "unit_economics", "fundraising", "data_protection", "security", "product_discovery", "pricing", "software_engineering", "technical_architecture"] },
  { id: "consumer", de: "Konsumprodukt online", en: "Consumer product online", core: ["b2c_growth", "marketing_brand", "performance_marketing", "customer_success", "target_segments", "unit_economics", "accounting_controlling", "ip", "operations", "ux_design"] },
  { id: "hardware", de: "Hardware-Produkt", en: "Hardware product", core: ["partnerships", "financial_planning", "fundraising", "ip", "compliance_regulatory", "operations", "product_management", "product_strategy", "prototyping", "hardware_production"] },
  { id: "service", de: "Dienstleistung und Beratung", en: "Services and consulting", core: ["b2b_sales", "facilitation", "networking", "teaching_mentoring", "industry_domain", "people_management", "business_model", "pricing", "positioning", "service_delivery"] },
  { id: "platform", de: "Plattform oder Marktplatz", en: "Platform or marketplace", core: ["b2c_growth", "partnerships", "customer_success", "community", "unit_economics", "fundraising", "data_protection", "product_strategy", "software_engineering", "data_analytics"] },
];

export const startupTypeById = (id: string | null | undefined) => STARTUP_TYPES.find((entry) => entry.id === id) ?? null;
