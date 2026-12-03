import { AREAS, type AreaKey } from "@/features/reporting/workstyle/model";
import { TRY_NOTE, teamCopyFor } from "@/features/reporting/workstyle/reportCopyV5";
const TOPICS: Record<string, string> = { EVI: "decision_rights", EXP: "decision_rights", EL: "decision_rights", VOICE: "communication", AMB: "decision_rights", ORG: "roles_responsibilities" };
/** Allowlisted topic/question only. No raw answers in URLs or automatic writes. */
export function workstyleSetupHandoff(area: string, locale: "de" | "en" = "de") {
  const definition = AREAS.find(a => a.key === area);
  if (!definition || !TOPICS[area]) return null;
  // Entwurf fuer das Besprechungsfeld (03.12.2026): die Frage und der Vorschlag zum Ausprobieren - nur aus festen Texten, nie aus
  // Antworten. Das Team aendert ihn oder loescht ihn; gespeichert wird erst, wenn jemand ihn selbst abschickt.
  const copy = teamCopyFor(area as AreaKey, locale, "team");
  const draft = locale === "en"
    ? `${copy.opposite.question}\n\nSuggestion from the team comparison: ${copy.proposal} ${TRY_NOTE.en}`
    : `${copy.opposite.question}\n\nVorschlag aus dem Teamvergleich: ${copy.proposal} ${TRY_NOTE.de}`;
  return { topic: TOPICS[area], question: definition.question, draft };
}
export function workstyleSetupHref(teamId: string, area: string) {
  const handoff = workstyleSetupHandoff(area);
  return handoff ? `/teams/${encodeURIComponent(teamId)}/setup/${handoff.topic}?workstyle=${encodeURIComponent(area)}#discussion` : `/teams/${encodeURIComponent(teamId)}/setup`;
}
