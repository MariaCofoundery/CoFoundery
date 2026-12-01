import manifest from "../../../../docs/emotional-competence-v1.json";

/**
 * Emotionale Kompetenzen v1 (seit 02.12.2026): die 51 Fragen aus dem eingefrorenen Manifest
 * (`web/docs/emotional-competence-v1.json`, gebaut von `scripts/build-ec-v1-registry.py`).
 * Der Wortlaut steht dort auf Deutsch und Englisch; die Datenbank hat dieselben Fragen (`ec_item_versions`).
 */
export type EcLocale = "de" | "en";
export type Localized = Record<EcLocale, string>;
export type EcArea = "WAHR" | "REG" | "KON" | "FB" | "REF" | "UNS" | "VER" | "BEL" | "QC";
export type EcFormat = "most_least" | "agreement6" | "frequency5" | "recent5" | "care4";
export type EcOptionId = "A" | "B" | "C" | "D";
export type EcCareOption = "very" | "mostly" | "partly" | "casual";
export type EcScenarioOption = { id: EcOptionId; de: string; en: string; tag: Localized };
/** "area": zaehlt im Bereich; "describe": nur beschrieben (Block 7); "self_only": Block 8; "never": Kontrollfragen. */
export type EcReport = "area" | "describe" | "self_only" | "never";
export type EcItem = {
  key: string;
  area: EcArea;
  format: EcFormat;
  prompt: Localized;
  options?: EcScenarioOption[] | Array<{ id: EcCareOption } & Localized>;
  reverse?: boolean;
  did_not_occur?: boolean;
  facet?: string;
  report?: EcReport;
  expected_value?: number;
  item_version: string;
  position: number;
};
type ScaleOption = { value: number } & Localized;
export type EcManifest = {
  instrument_id: "founder-emotional-competence-v1";
  assessment_version: string;
  item_version: string;
  manifest_version: string;
  source: string;
  status: string;
  counts: { items: number; scenarios: number; areas: Record<EcArea, number> };
  strain_block: { first_position: number; item_keys: string[] };
  areas: Record<EcArea, Localized>;
  formats: {
    most_least: { most: Localized; least: Localized };
    agreement6: { options: ScaleOption[] };
    frequency5: { options: ScaleOption[]; did_not_occur: Localized };
    recent5: { options: ScaleOption[] };
    care4: { options: Array<{ id: EcCareOption } & Localized> };
  };
  item_order: string[];
  items: EcItem[];
};

function freezeDeep<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const inner of Object.values(value as Record<string, unknown>)) freezeDeep(inner);
    Object.freeze(value);
  }
  return value;
}

export function validateEcManifest(m: EcManifest) {
  if (m.instrument_id !== "founder-emotional-competence-v1") throw new Error("ec_manifest_instrument");
  if (m.items.length !== 51 || m.item_order.length !== 51) throw new Error("ec_manifest_count");
  m.items.forEach((item, index) => {
    if (item.position !== index || m.item_order[index] !== item.key) throw new Error(`ec_manifest_order:${item.key}`);
    if (!item.prompt.de.trim() || !item.prompt.en.trim()) throw new Error(`ec_manifest_prompt:${item.key}`);
    if (item.format === "most_least" && (item.options?.map(o => o.id).join("") !== "ABCD")) throw new Error(`ec_manifest_options:${item.key}`);
  });
  if (m.items.filter(item => item.format === "most_least").length !== 23) throw new Error("ec_manifest_scenarios");
}

validateEcManifest(manifest as EcManifest);
export const EC_MANIFEST = freezeDeep(manifest as EcManifest);
export const EC_ITEMS: readonly EcItem[] = EC_MANIFEST.items;
export const EC_STRAIN_FIRST = EC_MANIFEST.strain_block.first_position;
export const EC_INSTRUMENT_ID = EC_MANIFEST.instrument_id;
export const EC_ITEM_VERSION = EC_MANIFEST.item_version;

/** Die sieben Bereiche, die im Bericht vorkommen (Block 8 nur fuer die Person selbst, Kontrollfragen nie). */
export const EC_REPORT_AREAS = ["WAHR", "REG", "KON", "FB", "REF", "UNS", "VER"] as const satisfies readonly EcArea[];

export function ecItem(key: string): EcItem | undefined {
  return EC_ITEMS.find(item => item.key === key);
}
export const isStrainItem = (item: Pick<EcItem, "area">) => item.area === "BEL";
