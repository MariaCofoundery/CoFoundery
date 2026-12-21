/**
 * Die Zusage der Fachleute zur Erreichbarkeit (mit Maria abgestimmt am 21.12.2026): "Niemand soll bei uns ins Leere
 * fragen." Sie ist eine eigene Zustimmungsart (consent_events, Art expert_pledge), getrennt vom Kodex, und erst ab Stufe 2
 * moeglich. Aendert sich der Text, gibt es eine neue Fassung - in der App UND in der Datenbank
 * (public.current_expert_pledge_version); ein Test haelt beide gleich. Die Saetze stehen in messages/<sprache>/advisor.json
 * unter "offer.pledge.items".
 */
export const EXPERT_PLEDGE_VERSION = "zusage-2026-12-21";

export const EXPERT_PLEDGE_ITEMS = ["answer", "reach", "pause", "no", "appointments"] as const;
export type ExpertPledgeItem = (typeof EXPERT_PLEDGE_ITEMS)[number];
