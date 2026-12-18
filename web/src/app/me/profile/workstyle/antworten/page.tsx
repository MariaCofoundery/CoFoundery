import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import { getProductWorkstyle } from "@/features/reporting/workstyle/data";
import { WorkstyleSignature } from "@/features/reporting/workstyle/WorkstyleSignature";
import type { AppLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import "@/features/reporting/workstyle/report.css";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("report.workstyle");
  return { title: t("answersTitle"), robots: { index: false, follow: false } };
}

/**
 * Meine Antworten (03.12.2026, Wunsch Maria): jede Frage der Arbeitsweise im Wortlaut und die eigene Antwort, auf einer eigenen,
 * gut erreichbaren Seite statt nur aufgeklappt am Ende des Berichts. Nur das eigene, aktuelle Profil (`getProductWorkstyle` mit der
 * eigenen Id) - dieselbe Darstellung wie "Alle Antworten im Detail", nichts neu gerechnet, keine Zahl.
 */
export default async function MyWorkstyleAnswersPage() {
  const { data: { user } } = await getRequestUser();
  if (!user) redirect("/login?next=%2Fme%2Fprofile%2Fworkstyle%2Fantworten");
  const client = await createClient();
  const [profile, t, locale] = await Promise.all([getProductWorkstyle(client, user.id), getTranslations("report.workstyle"), getRequestLocale()]);
  if (!profile) redirect("/me/profile/workstyle");

  return (
    <main className="ws-report mx-auto max-w-4xl px-4 py-5 sm:px-6 sm:py-6">
      <Link className="ws-no-print inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline" href="/me/profile/workstyle">
        ← {t("answersBack")}
      </Link>
      <header className="mb-5 mt-1 grid gap-2">
        <h1 className="text-2xl sm: text-title font-bold text-balance text-ink md:text-display">{t("answersTitle")}</h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-600">{t("answersIntro")}</p>
      </header>
      <div className="ws-no-print mb-6">
        <PrintReportButton label={t("print")} />
      </div>
      <WorkstyleSignature locale={locale as AppLocale} people={[{ id: user.id, name: t("answersYou"), profile }]} />
    </main>
  );
}
