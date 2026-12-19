/**
 * Der Kodex von Made2Found (Oekosystem-Konzept, abgestimmt am 18.12.2026).
 *
 * Alle bestaetigen ihn beim Eintritt. Die Bestaetigung steht im Zustimmungsprotokoll (consent_events, Art
 * community_code) mit genau dieser Fassung. Aendert sich der Text, bekommt er eine neue Fassung - und alle bestaetigen
 * neu. Die Saetze selbst stehen in messages/<sprache>/common.json unter "kodex".
 */
export const KODEX_TEXT_VERSION = "kodex-2026-12-18";

export const KODEX_ITEMS = ["eyeLevel", "safeSpace", "advice", "limits", "confidential", "help", "speakUp"] as const;
export type KodexItem = (typeof KODEX_ITEMS)[number];
