import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/getLocale";
import { Langbericht } from "@/features/reporting/langbericht/Langbericht";
import { getProfileReadModel } from "@/features/reporting/profileReadModel";
import { getVentureSnapshot, type VentureSnapshot } from "@/features/reporting/ventureSnapshotData";
import { getOwnValues } from "@/features/values/valuesData";
import { loadBetaPageState } from "@/features/modules/ventureBeta/data";
import { betaCardBlocks } from "@/features/modules/ventureBeta/cardBlocks";
import { getMyEmotionalCompetence } from "@/features/instruments/emotional/data";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Der Langbericht: "Dein Gründerprofil" als ausführliches Dokument (Kapitel, Erklärung, Fragen zum Nachdenken), auf dem Bildschirm
 * als Blätter, im Druck eine Seite je Blatt. Nur die eigenen Angaben, dieselben Quellen wie die Profilseite (`profileReadModel`).
 * Noindex: ein persönliches Dokument.
 */
export async function generateMetadata() {
  const t = await getTranslations("profile.founderProfile");
  return { title: t("eyebrow"), robots: { index: false, follow: false } };
}

export default async function LangberichtPage() {
  const locale = await getRequestLocale();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect("/login?next=/me/profile/langbericht");

  const supabase = await createClient();
  const [t, tCapability, modell, own] = await Promise.all([
    getTranslations("profile.founderProfile"),
    getTranslations("capability"),
    getProfileReadModel(supabase, user.id, locale),
    getOwnValues(supabase),
  ]);
  const { core, workstyleV04, strengths, capabilityMap, directionStatements, visibleVentures, freshness } = modell;

  // Das aktuelle Vorhaben wie auf der Profilseite: das zuletzt geänderte, archivierte kommen gar nicht vor.
  const venture = visibleVentures[0] ?? null;
  const snapshot: VentureSnapshot = venture ? await getVentureSnapshot(supabase, user.id, venture.id, locale as AppLocale) : { status: "none" };
  // Die Beta ist die einzige Fassung des Vorhaben-Abgleichs: Was dort steht, steht hier; nur ohne Beta bleiben die früheren Antworten (v1).
  const betaState = venture ? await loadBetaPageState(supabase, user.id, venture.id) : null;
  const betaRows = betaState?.submitted?.answers ?? betaState?.draft?.answers ?? null;
  const tBeta = await getTranslations("ventureBeta");
  const ventureBeta = betaRows
    ? {
        state: betaState?.submitted ? ("submitted" as const) : ("draft" as const),
        blocks: betaCardBlocks(betaRows, (key, values) => (tBeta as unknown as (k: string, v?: Record<string, string>) => string)(key, values), locale as AppLocale),
      }
    : null;
  // Wer schon in einem Team ist, bekommt in den naechsten Schritten den Teamvergleich statt der Einladung.
  const { data: myTeams } = await supabase.from("founder_team_members").select("team_id").eq("user_id", user.id).limit(2);
  const teamHref = !myTeams?.length ? null : myTeams.length === 1 ? `/teams/${encodeURIComponent(myTeams[0].team_id)}/workstyle` : "/teams";
  // Emotionale Kompetenzen (Paket 2): nur der eigene abgeschlossene Durchgang; ein Ladefehler laesst das Kapitel leer statt den Bericht zu brechen.
  const ecState = await getMyEmotionalCompetence().catch(() => null);
  const emotional = {
    state: ecState?.submitted ? ("done" as const) : ecState?.current ? ("started" as const) : ("open" as const),
    answers: ecState?.submitted?.answers ?? null,
  };
  const asOf = freshness ? t("head.asOf", { date: new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(freshness)) }) : null;

  return (
    <main className="report-print-root mx-auto min-h-screen w-full max-w-6xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0">
      <Langbericht
        locale={locale as AppLocale}
        name={core?.display_name?.trim() || t("unnamed")}
        asOf={asOf}
        workstyle={workstyleV04}
        strengths={strengths}
        capabilityMap={capabilityMap}
        areaLabel={(areaId) => tCapability(`areaLabels.${areaId}`)}
        direction={directionStatements}
        values={own.values}
        snapshot={snapshot}
        ventureName={venture?.name ?? null}
        ventureBeta={ventureBeta}
        teamHref={teamHref}
        emotional={emotional}
        ventureAnswersHref={venture ? `/founder-alignment/vorhaben/${ventureBeta ? "beta" : "antworten"}?venture=${encodeURIComponent(venture.id)}` : null}
        backHref="/me/profile"
      />
    </main>
  );
}
