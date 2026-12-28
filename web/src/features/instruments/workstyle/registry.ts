/**
 * Workstyle-Fragebogen: nur noch die aktuelle Fassung 8.5a-v5 (29 Produktfragen, kein Forschungsteil).
 * Die frueheren Fassungen v1-v4 und der Forschungsteil von v3 sind seit 28.12.2026 entfernt; ihre Instrument-IDs
 * bleiben in INSTRUMENT_IDS archiviert. Die v4-Datei unter docs/ liest nur noch der v5-Generator.
 */
import manifestV5 from "../../../../docs/founder-workstyle-pretest-8.5a-v5.json";

/** Fassung 5: Zweierwahl (A/B), Einfluss (EXP) und Unruhe (AMB). */
export type WorkstyleResponseFormat = "comparative" | "influence" | "ambiguity_unrest";
export type WorkstyleSourceType = "live_reference" | "adapted" | "new";

export type WorkstyleItem = Readonly<{
  area_key?: string;
  area_status?: "development_area" | "candidate_area" | "research_facet";
  scientific_status?: "core" | "core_research" | "candidate_core" | "research";
  /** Fassung 5, Zweierwahl: zu welchem Pol des Bereichs (oder der ORG-Facette) Option A und B gehoeren. */
  poles?: Readonly<{ A: string; B: string }>;
  options?: readonly Readonly<{ option_id: string; label: string }>[];
  alternatives?: readonly Readonly<{ option_id: string; label: string }>[];
  rendered_order?: readonly string[] | null;
  item_key: string;
  item_version: string;
  assessment_version: string;
  construct: string;
  facet: string | null;
  facet_status: "development_mapping" | "source_defined" | "not_specified";
  prompt: string;
  stem: string | null;
  response_format: WorkstyleResponseFormat;
  missing_reasons: readonly "cannot_assess"[];
  source_type: WorkstyleSourceType;
  source_status: WorkstyleSourceType;
  source_status_explicit: boolean;
  source_note: string;
  development_status: "candidate_for_pretest";
  usage: "core" | "research_only";
  research_only: boolean;
  product_status: "pretest_comparison_candidate" | "excluded";
  form: null;
  note: string | null;
}>;

export type WorkstyleRegistry = Readonly<{
  assessment_key: "founder-workstyle-pretest";
  assessment_version: string;
  pool_version: string;
  registry_version: string;
  source: string;
  status: "candidate_for_pretest" | "archived";
  declared_counts: Readonly<{ pool: number; core: number }>;
  actual_counts: Readonly<{ pool: number; core: number; research_only?: number }>;
  core_item_keys: readonly string[];
  design?: "fixed";
  item_order?: readonly string[];
  presentation_variant?: string;
  /** Fassung 5: Text vor der ersten Frage (de/en). */
  instruction?: Readonly<{ de: string; en: string }>;
  /** Fassung 5: Pol -> Seite der Bereichsskala (links = unteres, rechts = oberes Ende). */
  pole_sides?: Readonly<Record<string, Readonly<Record<string, "left" | "right">>>>;
  scientific_counts?: Readonly<Record<string, number>>;
  forms: Readonly<Record<string, readonly string[]>>;
  response_formats: Readonly<Record<string, readonly Readonly<{ value: number; label: string }>[]>>;
  missing_options: Readonly<{ cannot_assess: string }>;
  scoring: Readonly<{ overall_score: false; construct_scores: false; compatibility_score: false; validated_short_scale: false }>;
  comparison_requirements: readonly string[];
  items: readonly WorkstyleItem[];
}>;

/** Prueft das Manifest der Fassung 5 gegen ihren Vertrag: 29 Produktfragen in fester Reihenfolge, kein Forschungsteil. */
export function validateWorkstyleRegistry(registry: WorkstyleRegistry): void {
  const fail = (reason: string): never => { throw new Error(`workstyle_registry_invalid:${reason}`); };
  if (registry.assessment_key !== "founder-workstyle-pretest" || registry.assessment_version !== "8.5a-v5" || !registry.pool_version) fail("version");
  if (Object.values(registry.scoring).some(value => value !== false)) fail("unsupported_scoring");
  if (!["candidate_for_pretest", "archived"].includes(registry.status)) fail("status");
  const assigned = [...(registry.item_order ?? [])];
  if (registry.design !== "fixed" || Object.keys(registry.forms).length || assigned.length !== 29 || registry.core_item_keys.length !== 29 || registry.actual_counts.research_only !== 0) fail("fixed_design");
  if (new Set(assigned).size !== assigned.length) fail("duplicate_assignment");
  const keys = registry.items.map(item => item.item_key);
  if (new Set(keys).size !== keys.length || keys.length !== assigned.length || assigned.some(key => !keys.includes(key))) fail("item_coverage");
  if (registry.declared_counts.pool !== keys.length || registry.declared_counts.core !== registry.core_item_keys.length) fail("declared_count");
  if (registry.actual_counts.pool !== keys.length || registry.actual_counts.core !== registry.core_item_keys.length) fail("count");
  for (const options of Object.values(registry.response_formats)) {
    if (options.length !== 5 || options.some((option, index) => option.value !== index + 1 || !option.label.trim())) fail("five_ordinal_options");
  }
  for (const item of registry.items) {
    if (!/^(EVI|EXP|EL|VOICE|AMB|ORG)-\d{2}$/.test(item.item_key) || item.item_version !== "v5.0" || item.assessment_version !== registry.assessment_version) fail("item_identity");
    if (!item.prompt.trim() || !item.construct || (!registry.response_formats[item.response_format] && item.response_format !== "comparative")) fail("item_content");
    if (!["live_reference", "adapted", "new"].includes(item.source_type) || item.source_status !== item.source_type) fail("source_type");
    if (item.missing_reasons.length !== 1 || item.missing_reasons.some(reason => reason !== "cannot_assess") || item.stem !== null || item.form !== null) fail("item_contract");
    if (item.scientific_status !== "core" || item.area_status !== "development_area") fail("product_only");
    // Nur Zweierwahl, Einfluss und Unruhe; jede Zweierwahl nennt die Pole beider Optionen.
    if (!["comparative", "influence", "ambiguity_unrest"].includes(item.response_format)) fail("v5_format");
    if ((item.response_format === "comparative") !== Boolean(item.poles)) fail("v5_poles");
    if (item.poles && (item.poles.A === item.poles.B || !item.poles.A || !item.poles.B)) fail("v5_poles_distinct");
    if (item.response_format === "comparative") {
      if (item.options?.length !== 4 || new Set(item.options.map(o => o.option_id)).size !== 4 || item.options.some(o => !o.label)) fail("categorical_options");
      if (JSON.stringify(item.rendered_order) !== '["A","B"]' || item.alternatives?.length !== 2) fail("comparative_presentation");
    }
    if (!registry.core_item_keys.includes(item.item_key) || item.usage !== "core" || item.research_only || item.product_status !== "pretest_comparison_candidate") fail("core_usage");
  }
}

function freezeDeep<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const nested of Object.values(value)) freezeDeep(nested);
    Object.freeze(value);
  }
  return value;
}

validateWorkstyleRegistry(manifestV5 as WorkstyleRegistry);
export const WORKSTYLE_PRETEST_V5 = freezeDeep(manifestV5 as WorkstyleRegistry);

/** Exakte Aufloesung: eine andere Fassung als v5 gibt es nicht mehr und wird nie als v5 gelesen. */
export function workstyleRegistryFor(assessmentVersion: string): WorkstyleRegistry {
  if (assessmentVersion !== WORKSTYLE_PRETEST_V5.assessment_version) throw new Error("unknown_workstyle_assessment_version");
  return WORKSTYLE_PRETEST_V5;
}

/** Die gespeicherte Fassung bestimmt die feste Reihenfolge; keine Zufallsreihenfolge im Browser. */
export function workstyleSessionItems(version: string): readonly WorkstyleItem[] {
  const manifest = workstyleRegistryFor(version);
  return manifest.item_order!.map(key => manifest.items.find(item => item.item_key === key)!);
}

/** Categorical IDs are labels/choices, never numeric scores. */
export function workstyleResponseOptions(item: WorkstyleItem): readonly { value: number | string; label: string }[] {
  if (item.response_format === "comparative") return (item.options ?? []).map(o => ({ value: o.option_id, label: o.label }));
  return workstyleRegistryFor(item.assessment_version).response_formats[item.response_format];
}
