import { redirect } from "next/navigation";

/**
 * Das fruehere Venture-Alignment (v1, 42 Fragen) wird nicht mehr angeboten (Entscheidung vom 12.11.2026):
 * Die Beta ist die einzige Fassung. Gespeicherte Links und alte Wege landen deshalb dort.
 *
 * Die frueheren Antwortseiten (`/vorhaben/antworten`, `/vorhaben/bestaetigen`) sind seit 28.12.2026 entfallen;
 * next.config.mjs leitet sie hierher weiter. Die Daten von `venture-alignment-v1` liegen weiter in der Datenbank.
 */
export default async function VentureAlignmentRedirect({ searchParams }: { searchParams: Promise<{ venture?: string }> }) {
  const { venture } = await searchParams;
  redirect(`/founder-alignment/vorhaben/beta${venture ? `?venture=${encodeURIComponent(venture)}` : ""}`);
}
