import { STORY_LIMITS } from "@/features/experts/story";
import { isExpertTopic, type ExpertTopic } from "@/features/experts/topics";

/**
 * Einmal abfragen statt fuenfmal (Etappe D, 26.12.2026): Wer das Fachleute-Profil zum ersten Mal oeffnet, findet die
 * Felder vorausgefuellt mit dem, was schon einmal geschrieben wurde - Titelzeile und Text ueber dich aus dem eigenen
 * Profil, Themen, Erfahrung und Arbeitsweise aus dem Steckbrief der Aufnahme.
 *
 * Bewusst eine Kopie, kein Abgleich: Erst "Speichern" legt etwas ins Fachleute-Profil, und spaeter aendert sich dort
 * nichts von selbst, wenn das eigene Profil sich aendert. Gilt nur, solange es noch gar kein Fachleute-Profil gibt -
 * ein geleertes Feld kommt nicht wieder.
 */
export type ProfileDraftSources = {
  core: { headline?: string | null; bio?: string | null } | null;
  admission: { topics?: readonly string[] | null; experience?: string | null; how_i_work?: string | null } | null;
};

export type ExpertProfileDraft = {
  headline: string;
  about: string;
  experience: string;
  approach: string;
  topics: ExpertTopic[];
  /** Woher die Vorschlaege kommen - fuer den Hinweis ueber dem Formular. Leer heisst: nichts vorausgefuellt. */
  from: Array<"profile" | "admission">;
};

/**
 * Kuerzt auf die Grenze des Zielfelds, ohne mitten im Wort abzubrechen: zuerst am letzten Satzende, das noch mehr als
 * die Haelfte behaelt, sonst am letzten Leerzeichen mit "…". Kurze Texte bleiben, wie sie sind.
 */
export function fitText(text: string | null | undefined, max: number): string {
  const value = (text ?? "").replace(/\s+/g, " ").trim();
  if (value.length <= max) return value;
  const head = value.slice(0, max);
  const sentenceEnd = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (sentenceEnd + 1 > max / 2) return head.slice(0, sentenceEnd + 1);
  const space = head.slice(0, max - 1).lastIndexOf(" ");
  return `${head.slice(0, space > 0 ? space : max - 1).trimEnd()}…`;
}

export function expertProfileDraft({ core, admission }: ProfileDraftSources): ExpertProfileDraft {
  const headline = fitText(core?.headline, STORY_LIMITS.headline);
  const about = fitText(core?.bio, STORY_LIMITS.about);
  const experience = fitText(admission?.experience, STORY_LIMITS.experience);
  const approach = fitText(admission?.how_i_work, STORY_LIMITS.approach);
  const topics = (admission?.topics ?? []).filter(isExpertTopic);
  const from: ExpertProfileDraft["from"] = [];
  if (headline || about) from.push("profile");
  if (experience || approach || topics.length) from.push("admission");
  return { headline, about, experience, approach, topics, from };
}
