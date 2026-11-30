/**
 * Redaktionelle Einordnung der Fähigkeitsbereiche für die Team-Aufstellung (Fassung 2, 30.11.2026).
 *
 * WICHTIG: Das ist ein VORSCHLAG, noch nicht von Fachleuten geprüft. Es gibt keine Studie, die diese Bereiche einzeln einstuft; die
 * Einordnung folgt der Grundlogik aus Untersuchungen (Routinearbeit lässt sich eher ersetzen, Analyse und Führung werden eher
 * ergänzt) und ist eine begründete Meinung mit Stand November 2026. Sie ist ein Anlass zum Gespräch, kein Messwert, kein Versprechen
 * und löst nie von selbst etwas aus. Die Oberfläche sagt das auch ("Fassung 2, noch nicht geprüft").
 *
 * Stufen:
 *   takeover  KI übernimmt vieles - wiederkehrende, regelbasierte Arbeit mit klaren Eingaben und digitalem Ergebnis
 *   support   KI unterstützt - die Maschine bereitet vor, entwirft, wertet aus; Menschen entscheiden und verantworten
 *   human     Mensch bleibt zentral - Beziehung, Urteil, Verantwortung oder körperliche Arbeit
 *
 * Kernbereiche je Art des Vorhabens (Fassung 2): fünf bis acht Bereiche je Art, in denen die VERANTWORTUNG und genug Urteilsfähigkeit im
 * Team liegen sollten. Das heißt nicht, dass das Team die Arbeit selbst ausführt: Ausführung lässt sich oft zukaufen (Komponenten),
 * Verantwortung und Auswahl nicht. Grundlage ist eine Literaturrecherche vom 30.11.2026 (KI-gestützt, nicht von Fachleuten geprüft). Sie
 * findet keine Studie, die eine feste Soll-Besetzung eines Gründungsteams belegt; die Listen sind begründete Vorschläge, kein Befund.
 * Die Idee, Teile als Komponenten einzubinden (Faltin, "Kopf schlägt Kapital", 2008), ist ein Gestaltungsprinzip, empirisch nicht gegen
 * eine intern aufgebaute Alternative getestet. Eine Art ist ein Bedarfsprofil, keine ausschließende Kategorie; Mischformen kommen vor.
 * Ein Bereich ohne Angabe im Team bleibt "unbekannt", nie eine Lücke (siehe componentsModel).
 */
export type AiLevel = "takeover" | "support" | "human";
export type StartupTypeId = "software" | "consumer" | "hardware" | "service" | "platform" | "deeptech" | "lifescience";

/** Version und Stand dieser Einordnung - wird beim Prüfen hochgezählt. */
export const AREA_ASSESSMENT_VERSION = { version: 2, asOf: "2026-11-30", reviewed: false } as const;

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
  { id: "software", de: "Software (B2B)", en: "Software (B2B)", core: ["customer_discovery", "user_research", "product_discovery", "product_management", "b2b_sales", "technical_architecture"] },
  { id: "consumer", de: "Konsumprodukt online", en: "Consumer product online", core: ["customer_discovery", "target_segments", "positioning", "marketing_brand", "b2c_growth"] },
  { id: "hardware", de: "Hardware-Produkt", en: "Hardware product", core: ["product_strategy", "product_management", "prototyping", "hardware_production", "financial_planning", "compliance_regulatory"] },
  { id: "service", de: "Dienstleistung und Beratung", en: "Services and consulting", core: ["industry_domain", "customer_discovery", "b2b_sales", "networking", "service_delivery", "business_model", "pricing"] },
  { id: "platform", de: "Plattform oder Marktplatz", en: "Platform or marketplace", core: ["business_model", "customer_discovery", "b2c_growth", "partnerships", "community", "pricing"] },
  { id: "deeptech", de: "Deep Tech und Forschung", en: "Deep tech and research", core: ["industry_domain", "market_analysis", "ip", "product_strategy", "partnerships", "fundraising", "strategic_planning"] },
  { id: "lifescience", de: "Life Sciences und MedTech", en: "Life sciences and medtech", core: ["industry_domain", "ip", "compliance_regulatory", "product_strategy", "partnerships", "fundraising"] },
];

export const startupTypeById = (id: string | null | undefined) => STARTUP_TYPES.find((entry) => entry.id === id) ?? null;
