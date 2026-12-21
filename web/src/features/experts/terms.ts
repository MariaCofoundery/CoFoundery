/**
 * Die Bedingungen fuer Fachleute (Bauplan Etappe 2, "Abrechnung von Hand"): Provision, Buchungen melden, Storno. Eigene
 * Zustimmungsart (consent_events, Art expert_terms), getrennt von Kodex und Zusage. Noetig, bevor ein Paket in die
 * Pruefung geht. ENTWURF: Die Provision ist vorlaeufig (Finanzperson), der Text muss juristisch geprueft werden.
 * Aendert sich der Text, gibt es eine neue Fassung - in der App UND in der Datenbank (public.current_expert_terms_version);
 * ein Test haelt beide gleich. Die Saetze stehen in messages/<sprache>/advisor.json unter "offer.terms.items".
 */
export const EXPERT_TERMS_VERSION = "bedingungen-2026-12-21";

export const EXPERT_TERMS_ITEMS = ["broker", "commission", "report", "cancel", "packages", "complaints"] as const;
export type ExpertTermsItem = (typeof EXPERT_TERMS_ITEMS)[number];

/** Vorlaeufige Provision in Prozent vom Nettobetrag (Bauplan, 21.12.2026; Finanzperson klaert Hoehe und Dauer). */
export const EXPERT_COMMISSION_PERCENT = 15;
