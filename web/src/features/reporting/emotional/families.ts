import type { EcOptionId } from "@/features/instruments/emotional/registry";

/**
 * Die sieben Vorgehensweisen des Berichts „Emotionale Kompetenzen“ (Textkatalog, abgenommen am 02.12.2026).
 *
 * Jede Antwortoption eines Szenarios gehoert zu genau einer Vorgehensweise oder zu keiner (`null`): REG-05 D und REG-08 C
 * passen zu keiner ehrlich und zaehlen deshalb nicht. Jedes Szenario gehoert zu einer Station des Bogens.
 * Diese Zuordnung ist Teil der Auswertung, nicht des Fragebogens: Sie darf sich aendern, ohne dass die Fragen eine neue
 * Fassung brauchen.
 */
export const EC_FAMILIES = ["verstehen", "ansprechen", "struktur", "abstand", "behaupten", "ausgleichen", "laufen"] as const;
export type EcFamily = (typeof EC_FAMILIES)[number];
export type EcStation = 1 | 2 | 3 | 4;

type Row = { station: EcStation; options: Record<EcOptionId, EcFamily | null> };
const row = (station: EcStation, A: EcFamily | null, B: EcFamily | null, C: EcFamily | null, D: EcFamily | null): Row => ({ station, options: { A, B, C, D } });

export const EC_SCENARIOS: Readonly<Record<string, Row>> = Object.freeze({
  "WAHR-01": row(1, "abstand", "verstehen", "laufen", "struktur"),
  "WAHR-02": row(1, "laufen", "verstehen", "ausgleichen", "laufen"),
  "WAHR-03": row(1, "behaupten", "verstehen", "abstand", "ansprechen"),
  "WAHR-04": row(1, "laufen", "verstehen", "struktur", "ausgleichen"),
  "WAHR-05": row(1, "behaupten", "verstehen", "ausgleichen", "struktur"),
  "WAHR-06": row(1, "behaupten", "verstehen", "ausgleichen", "struktur"),
  "REG-05": row(2, "behaupten", "abstand", "laufen", null),
  "REG-06": row(2, "behaupten", "laufen", "verstehen", "ansprechen"),
  "REG-07": row(2, "behaupten", "abstand", "struktur", "laufen"),
  "KON-01": row(2, "abstand", "struktur", "behaupten", "ausgleichen"),
  "KON-04": row(2, "struktur", "behaupten", "ausgleichen", "abstand"),
  "KON-02": row(3, "behaupten", "ansprechen", "laufen", "ausgleichen"),
  "KON-05": row(3, "behaupten", "ansprechen", "laufen", "behaupten"),
  "KON-07": row(3, "struktur", "behaupten", "struktur", "laufen"),
  "KON-10": row(3, "verstehen", "ausgleichen", "abstand", "ausgleichen"),
  "FB-06": row(3, "laufen", "ansprechen", "ausgleichen", "behaupten"),
  "FB-07": row(3, "behaupten", "verstehen", "behaupten", "ausgleichen"),
  "FB-08": row(3, "ansprechen", "laufen", "struktur", "ausgleichen"),
  "REG-08": row(4, "abstand", "verstehen", null, "laufen"),
  "KON-06": row(4, "laufen", "ansprechen", "ausgleichen", "behaupten"),
  "FB-05": row(4, "behaupten", "verstehen", "laufen", "struktur"),
  "REF-05": row(4, "behaupten", "verstehen", "ausgleichen", "laufen"),
  "REF-06": row(4, "laufen", "struktur", "ausgleichen", "behaupten"),
});

/**
 * Feste Plaetze auf der Landkarte (angelehnt an das Dual-Concern-Modell der Konfliktforschung):
 * x = Anliegen der anderen aufnehmen, y = eigenes Anliegen einbringen, beides 0 bis 1. Nie ein Punkt „fuer dich“.
 */
export const EC_MAP_POSITION: Readonly<Record<EcFamily, { x: number; y: number }>> = Object.freeze({
  behaupten: { x: 0.12, y: 0.86 },
  ansprechen: { x: 0.62, y: 0.86 },
  struktur: { x: 0.84, y: 0.64 },
  verstehen: { x: 0.82, y: 0.38 },
  abstand: { x: 0.44, y: 0.36 },
  ausgleichen: { x: 0.74, y: 0.12 },
  laufen: { x: 0.17, y: 0.14 },
});

/** Die Farben je Vorgehensweise (Profilkarten-Palette; keine Ampel, keine Wertung). */
export const EC_FAMILY_COLOR: Readonly<Record<EcFamily, string>> = Object.freeze({
  verstehen: "#4f46e5",
  ansprechen: "#7c3aed",
  struktur: "#0e7490",
  abstand: "#047857",
  behaupten: "#b45309",
  ausgleichen: "#a21caf",
  laufen: "#475569",
});
