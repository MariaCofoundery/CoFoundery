import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { EcReportView } from "@/features/reporting/emotional/EcReportView";
import { EC_REPORT_HREF } from "@/features/instruments/emotional/current";
import { getMyEmotionalCompetence } from "@/features/instruments/emotional/data";
import { getRequestLocale } from "@/i18n/getLocale";
import { getRequestUser } from "@/lib/supabase/server";

/** Ergebnis „Emotionale Kompetenzen“: nur fuer die Person selbst. Kein Teilen, kein FIND, keine Advisor oder Programme. */
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("emotional.report");
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function EmotionalCompetenceReportPage() {
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(EC_REPORT_HREF)}`);
  const [locale, state] = await Promise.all([getRequestLocale(), getMyEmotionalCompetence()]);
  return <EcReportView state={state} locale={locale === "en" ? "en" : "de"} />;
}
