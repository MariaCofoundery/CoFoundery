import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/getLocale";
import { ExampleBanner } from "@/features/examples/ExampleBanner";
import { exampleOwn, exampleOwnVentureRows } from "@/features/examples/exampleReport";
import { betaCardBlocks } from "@/features/modules/ventureBeta/cardBlocks";
import { Langbericht } from "@/features/reporting/langbericht/Langbericht";
import { getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Beispielbericht für eine Person: der Langbericht "Das bist du" mit einer erfundenen Person (Anna), gezeichnet mit denselben
 * Bauteilen wie der echte Bericht. Nichts liegt in der Datenbank. Nur für angemeldete Personen im Produkt.
 */
export default async function ExampleOwnReportPage() {
  const { data: { user } } = await getRequestUser();
  if (!user) redirect("/login?next=/align/beispiel/ich");
  const locale = await getRequestLocale();
  const [tCapability, tBeta] = await Promise.all([getTranslations("capability"), getTranslations("ventureBeta")]);
  const own = exampleOwn(locale === "en" ? "en" : "de");
  // Durchsicht 30.11.2026: Annas Sicht aufs Vorhaben (dieselben Antworten wie im Beispiel-Vergleich), damit das Kapitel nicht leer ist.
  const ventureBeta = {
    state: "submitted" as const,
    blocks: betaCardBlocks(exampleOwnVentureRows(), (key, values) => (tBeta as unknown as (k: string, v?: Record<string, string>) => string)(key, values), locale as AppLocale),
  };
  return (
    <main className="report-print-root mx-auto min-h-screen w-full max-w-6xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0">
      <ExampleBanner kind="own" locale={locale as AppLocale} />
      <Langbericht
        locale={locale as AppLocale}
        name={own.name}
        asOf={null}
        workstyle={own.workstyle}
        strengths={own.strengths}
        capabilityMap={own.capabilityMap}
        areaLabel={(areaId) => tCapability(`areaLabels.${areaId}`)}
        direction={own.direction}
        values={own.values}
        snapshot={{ status: "none" }}
        ventureName={locale === "en" ? "Example team" : "Beispielteam"}
        ventureBeta={ventureBeta}
        ventureAnswersHref={null}
        backHref="/align"
        example
      />
    </main>
  );
}
