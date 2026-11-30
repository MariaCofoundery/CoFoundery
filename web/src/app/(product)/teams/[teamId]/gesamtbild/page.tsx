import { redirect } from "next/navigation";

/**
 * Das frühere Gesamtbild "Ich, Du, Unser Startup" gibt es nicht mehr als eigene Seite (30.11.2026): Sein Inhalt steht als "Wir auf einen
 * Blick" oben auf der Team-Startseite, im selben Kartenstil wie das Ich-Profil. Gespeicherte Links landen dort. Die Lesepfade und der Zugriff
 * sind dieselben geblieben; die Team-Startseite prüft die Mitgliedschaft selbst.
 */
export default async function GesamtbildRedirect({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  redirect(`/teams/${encodeURIComponent(teamId)}#blick`);
}
