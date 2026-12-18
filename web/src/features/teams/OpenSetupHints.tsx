import Link from "next/link";
import { getTranslations } from "next-intl/server";

/**
 * Offene Hinweise der Begleitung zum Founder Setup - auf der Setup-Uebersicht und (seit 09.12.2026) auf der Teamseite, solange etwas offen ist.
 * Nur die Themen; der Hinweis selbst steht am Thema. Kein Zaehler ueber das Team, keine Wertung.
 */
export async function OpenSetupHints({ teamId, itemKeys }: { teamId: string; itemKeys: string[] }) {
  if (itemKeys.length === 0) return null;
  const [tHints, tSetup] = await Promise.all([getTranslations("teams.programHints"), getTranslations("teams.setup")]);
  return (
    <section className="mt-4 rounded-card border border-amber-200 bg-amber-50 px-4 py-3" aria-labelledby="setup-hints-title" data-setup-open-hints>
      <h2 id="setup-hints-title" className="text-small font-semibold text-amber-950">{tHints("overviewTitle")}</h2>
      <p className="mt-0.5 text-small text-amber-950">{tHints("overviewText")}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {itemKeys.map((key) => (
          <li key={key}>
            <Link href={`/teams/${teamId}/setup/${key}#program-hints-title`} className="inline-flex min-h-9 items-center rounded-full bg-surface px-3 text-small font-medium text-amber-950 ring-1 ring-amber-200 hover:bg-amber-100">
              {tSetup(`items.${key}.title`)} →
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
