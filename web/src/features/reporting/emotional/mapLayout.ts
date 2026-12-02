import { EC_FAMILIES, EC_MAP_POSITION, type EcFamily } from "@/features/reporting/emotional/families";

/**
 * Feste Geometrie der Landkarte. Zwei Fassungen:
 * - breit (viewBox 600 x 420) mit Beschriftungen in fester Richtung, damit sich in keiner Sprache etwas ueberschneidet;
 * - kompakt (viewBox 360 x 400) fuer das Handy, fast 1:1 gezeichnet: Nummern in den Punkten, die Namen stehen in der Liste.
 * Ein Test rechnet die Beschriftungskaesten der breiten Fassung fuer DE und EN nach (`mapLabelBoxes`).
 */
export type MapGeometry = { width: number; height: number; x0: number; y0: number; x1: number; y1: number; pad: number; dot: number; font: number; charWidth: number };
export const EC_MAP: MapGeometry = { width: 600, height: 420, x0: 56, y0: 12, x1: 588, y1: 356, pad: 24, dot: 17, font: 13.5, charWidth: 7.4 };
export const EC_MAP_COMPACT: MapGeometry = { width: 360, height: 400, x0: 42, y0: 6, x1: 354, y1: 352, pad: 22, dot: 15, font: 13, charWidth: 7.1 };
export type LabelDir = "right" | "left" | "below";
export const EC_LABEL_DIR: Readonly<Record<EcFamily, LabelDir>> = Object.freeze({
  behaupten: "right", ansprechen: "right", struktur: "left", verstehen: "below", abstand: "left", ausgleichen: "below", laufen: "right",
});

export function mapPoint(family: EcFamily, g: MapGeometry = EC_MAP) {
  const p = EC_MAP_POSITION[family];
  const w = g.x1 - g.x0 - 2 * g.pad, h = g.y1 - g.y0 - 2 * g.pad;
  return { x: g.x0 + g.pad + p.x * w, y: g.y1 - g.pad - p.y * h };
}

/** Wo die Beschriftung steht (nur breite Fassung): Ankerpunkt, Ausrichtung und ein geschaetzter Kasten fuer den Test. */
export function mapLabel(family: EcFamily, text: string) {
  const g = EC_MAP, { x, y } = mapPoint(family, g);
  const width = text.length * g.charWidth, gap = g.dot + 8, half = g.font * 0.6;
  switch (EC_LABEL_DIR[family]) {
    case "right": return { x: x + gap, y: y + 5, anchor: "start" as const, box: { l: x + gap, r: x + gap + width, t: y - half, b: y + half } };
    case "left": return { x: x - gap, y: y + 5, anchor: "end" as const, box: { l: x - gap - width, r: x - gap, t: y - half, b: y + half } };
    case "below": return { x, y: y + g.dot + 19, anchor: "middle" as const, box: { l: x - width / 2, r: x + width / 2, t: y + g.dot + 19 - g.font, b: y + g.dot + 23 } };
  }
}

export function mapLabelBoxes(names: Record<EcFamily, string>) {
  return EC_FAMILIES.map(f => ({ family: f, box: mapLabel(f, names[f]).box, dot: mapPoint(f) }));
}
