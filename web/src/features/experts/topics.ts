/**
 * Die zehn Themenfelder der Fachleute (Bauplan Etappe 2, 20.12.2026). Dieselbe Liste steht in der Datenbank
 * (public.expert_topic_keys, Migration 20270627120000) - ein Test haelt beide gleich. Die Namen stehen in
 * messages/<sprache>/advisor.json unter "offer.topics".
 */
export const EXPERT_TOPICS = [
  "strategy",
  "finance",
  "legal",
  "sales",
  "product",
  "data_ai",
  "team",
  "leadership",
  "brand",
  "founding",
] as const;

export type ExpertTopic = (typeof EXPERT_TOPICS)[number];

/** Hoechstens drei Felder je Steckbrief (die Datenbank prueft es auch). */
export const MAX_EXPERT_TOPICS = 3;

export function isExpertTopic(value: unknown): value is ExpertTopic {
  return typeof value === "string" && (EXPERT_TOPICS as readonly string[]).includes(value);
}
