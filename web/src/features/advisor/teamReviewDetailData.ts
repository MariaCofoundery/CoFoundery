import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdvisorGroupReadout, type AdvisorGroupReadout } from "@/features/advisor/groupReadoutData";
import { getAdvisorTeamReviews } from "@/features/advisor/teamReviewData";

/**
 * Der Inhalt einer gemeinsamen Auswertung.
 *
 * ---------------------------------------------------------------------------
 * ZWEI EINWILLIGUNGEN, NICHT EINE
 * ---------------------------------------------------------------------------
 *
 * Die gemeinsame Auswertung entsperrt KEINE neuen Daten. Sie entsperrt das
 * Nebeneinanderstellen. Was von jeder Person zu sehen ist, entscheidet
 * weiterhin ihre eigene Einzelfreigabe:
 *
 *   Die Teamzustimmung sagt: "Ihr dürft uns zusammen ansehen."
 *   Die Einzelfreigabe sagt: "Das hier von mir dürft ihr sehen."
 *
 * Beides muss vorliegen. Wer der gemeinsamen Auswertung zugestimmt, aber
 * seinen Fragebogen nie freigegeben hat, erscheint in der Rollenlage und
 * nicht im Nebeneinander der Selbstbilder - und das steht dann auch dort.
 *
 * Diese Trennung ist der Grund, warum die Teamzustimmung kein Umfang in der
 * Freigabeliste geworden ist: Ein Umfang hätte beides vermischt.
 */

export type TeamReviewDetail = {
  reviewId: string;
  /** Die angefragte Gruppe - der Advisor hat sie selbst zusammengestellt. */
  subjectUserIds: string[];
  group: AdvisorGroupReadout | null;
};

export async function getTeamReviewDetail(
  client: SupabaseClient,
  reviewId: string
): Promise<TeamReviewDetail | null> {
  // Zuerst die Frage, ob es diese Auswertung für diesen Halter überhaupt
  // gibt - und ob alle zugestimmt haben. Die Antwort kommt aus der Datenbank,
  // nicht aus einer Prüfung hier.
  const reviews = await getAdvisorTeamReviews(client);
  const review = reviews.find((entry) => entry.reviewId === reviewId);
  if (!review || review.status !== "active") return null;

  // Bis 28.12.2026 standen hier zusaetzlich die Selbstbilder aus dem alten v1-Fragebogen nebeneinander - Zahlen je Achse.
  // Die Fassung gibt es nicht mehr, und Zahlen je Person passen nicht zur Regel "keine Scores".
  const group = await getAdvisorGroupReadout(client, review.subjectUserIds);

  return {
    reviewId,
    subjectUserIds: review.subjectUserIds,
    group,
  };
}
