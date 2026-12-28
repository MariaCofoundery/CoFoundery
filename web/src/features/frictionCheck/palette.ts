import type { MapState } from "@/features/frictionCheck/content";

/**
 * Farben der vier Gruppen der Reibungslandkarte. Keine Ampel, kein Rot, keine Wertung: vier gleichrangige Toene aus der Marke
 * (Tuerkis, Violett, Sand, Blau). Geprueft am 28.12.2026 mit dem dataviz-Validator auf Weiss und auf #f5f4f9: Helligkeit,
 * Saettigung, Farbfehlsichtigkeit (schlechtestes Nachbarpaar dE 19.3), Kontrast >= 3:1 - alles bestanden.
 * Farbe ist nie allein: jede Gruppe hat Titel und eine eigene Form.
 */
export const MAP_COLORS: Record<MapState, string> = { klar: "#0f9aa0", reibung: "#7c3aed", rahmen: "#b7791f", unklar: "#2f6fd0" };
export const MAP_TINTS: Record<MapState, string> = { klar: "#e6f6f6", reibung: "#f1ebfe", rahmen: "#f8f0e3", unklar: "#e8effb" };
/** Formen als zweites Merkmal (Druck in Schwarzweiss, Farbfehlsichtigkeit). */
export const MAP_SHAPES: Record<MapState, "circle" | "wave" | "square" | "ring"> = { klar: "circle", reibung: "wave", rahmen: "square", unklar: "ring" };
export const MAP_GLYPHS: Record<MapState, string> = { klar: "●", reibung: "≈", rahmen: "■", unklar: "○" };
