/** Display-only overlay. Persisted IDs, versions, order and response values stay unchanged. */
import en from "./display.en.json";
import enV4 from "./display.v4.en.json";
import enV5 from "./display.v5.en.json";
import type { AppLocale } from "@/i18n/config";
import { workstyleResponseOptions, type WorkstyleItem } from "@/features/instruments/workstyle/registry";

type ItemCopy = { prompt: string; alternatives?: Record<string, string>; options?: Record<string, string> };
/** Each version has its own wording; scales and A/B labels are shared. */
const ITEMS: Record<string, Record<string, ItemCopy>> = { "8.5a-v3": en.items, "8.5a-v4": enV4.items, "8.5a-v5": enV5.items };

export function workstyleDisplayItem(item: WorkstyleItem, locale: AppLocale): WorkstyleItem {
  const items = ITEMS[item.assessment_version];
  if (locale !== "en" || !items) return item;
  const copy = items[item.item_key];
  if (!copy) throw new Error(`missing_workstyle_display:${item.item_key}`);
  return {
    ...item, prompt: copy.prompt,
    alternatives: item.alternatives?.map(a => ({ ...a, label: copy.alternatives?.[a.option_id] ?? a.label })),
    options: item.options?.map(o => ({ ...o, label: copy.options?.[o.option_id] ?? (en.comparative as Record<string, string>)[o.option_id] ?? o.label })),
  };
}

export function workstyleDisplayOptions(item: WorkstyleItem, locale: AppLocale) {
  const options = workstyleResponseOptions(item);
  if (locale !== "en" || !ITEMS[item.assessment_version]) return options;
  const display = workstyleDisplayItem(item, locale);
  if (display.options?.length) return display.options.map(o => ({ value: o.option_id, label: o.label }));
  const labels = (en.response_formats as Record<string, string[]>)[item.response_format];
  if (!labels) throw new Error(`missing_workstyle_response_display:${item.response_format}`);
  return options.map((o, index) => ({ ...o, label: labels[index] }));
}

/**
 * Kurze Lesehilfe in Klammern hinter einer Antwort (Probelauf HIT 05.12.2026: bei EL-01 wirkten A und B gleich). Nur Anzeige:
 * Der eingefrorene Fragetext (Quelle, Manifest, Datenbank) bleibt unverändert, die Fassung bleibt dieselbe (Marias Entscheidung 06.12.2026).
 */
const ALTERNATIVE_HINTS: Record<string, Record<string, Record<"de" | "en", Record<string, string>>>> = {
  "8.5a-v5": {
    "EL-01": {
      de: { A: "Direkt mit etwas Kleinem starten, später gegebenenfalls korrigieren.", B: "Erst genauer planen, dann loslegen." },
      en: { A: "Start right away with something small, adjust later if needed.", B: "Plan in more detail first, then get going." },
    },
  },
};

export function workstyleAlternativeHint(item: WorkstyleItem, optionId: string, locale: AppLocale): string | null {
  return ALTERNATIVE_HINTS[item.assessment_version]?.[item.item_key]?.[locale === "en" ? "en" : "de"]?.[optionId] ?? null;
}

export function workstyleMissingLabel(locale: AppLocale) {
  return locale === "en" ? en.cannot_assess : "Kann ich noch nicht einschätzen";
}
