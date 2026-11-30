import { redirect } from "next/navigation";
import { getRequestLocale } from "@/i18n/getLocale";
import { ExampleBanner } from "@/features/examples/ExampleBanner";
import { exampleVenturePeople } from "@/features/examples/exampleReport";
import { BetaTeamReport } from "@/features/modules/ui/BetaTeamReport";
import { compareBeta } from "@/features/modules/ventureBeta/compare";
import { getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Beispiel für den Vorhaben-Vergleich: derselbe Bericht wie unter "Euer Vorhaben", mit erfundenen Antworten von Anna, Ben und Carla.
 * Nichts liegt in der Datenbank. Nur für angemeldete Personen.
 */
export default async function ExampleVentureReportPage() {
  const { data: { user } } = await getRequestUser();
  if (!user) redirect("/login?next=/align/beispiel/vorhaben");
  const locale = await getRequestLocale();
  const results = compareBeta(exampleVenturePeople());
  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6">
      <ExampleBanner kind="venture" locale={locale} />
      <BetaTeamReport results={results} teamId="example" links={{ setup: "/align", commitment: "/align", exercises: "/align" }} />
    </main>
  );
}
