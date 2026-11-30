import { redirect } from "next/navigation";
import { getRequestLocale } from "@/i18n/getLocale";
import { ExampleBanner } from "@/features/examples/ExampleBanner";
import { exampleTeam, exampleTeamStrengths, exampleVenture } from "@/features/examples/exampleReport";
import { TeamLangbericht } from "@/features/reporting/langbericht/TeamLangbericht";
import { getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Beispielbericht für ein Team: der Team-Langbericht mit erfundenen Personen (Anna, Ben, Carla), gezeichnet mit denselben Bauteilen wie der
 * echte Bericht. Nichts liegt in der Datenbank. Nur für angemeldete Personen im Produkt - er zeigt, was man bekommt, wenn man seine Angaben
 * macht und das Team teilt.
 */
export default async function ExampleTeamReportPage({ searchParams }: { searchParams: Promise<{ art?: string }> }) {
  const { data: { user } } = await getRequestUser();
  if (!user) redirect("/login?next=/align/beispiel/team");
  const [locale, query] = await Promise.all([getRequestLocale(), searchParams]);
  return (
    <main className="report-print-root mx-auto min-h-screen w-full max-w-6xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0">
      <ExampleBanner kind="team" locale={locale} />
      <TeamLangbericht
        team={exampleTeam(locale === "en" ? "en" : "de")}
        locale={locale}
        asOf={null}
        startupType={query.art ?? null}
        typeHref={(id) => `/align/beispiel/team${id ? `?art=${encodeURIComponent(id)}` : ""}#s4`}
        backHref="/align"
        reportHref="/align"
        venture={exampleVenture(locale === "en" ? "en" : "de")}
        ventureHref="/align"
        strengths={{ people: exampleTeamStrengths(locale === "en" ? "en" : "de"), ownShared: true }}
        example
      />
    </main>
  );
}
