import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EcBetaNote } from "@/features/instruments/emotional/EcBetaNote";
import { EcFlow } from "@/features/instruments/emotional/EcFlow";
import { EC_FLOW_HREF } from "@/features/instruments/emotional/current";
import { getMyEmotionalCompetence } from "@/features/instruments/emotional/data";
import { getRequestLocale } from "@/i18n/getLocale";
import { getRequestUser } from "@/lib/supabase/server";

/** Fragebogen „Emotionale Kompetenzen“ (fuenfter Ich-Teil, seit 02.12.2026). Nur die eigene Person, nichts wird geteilt. */
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("emotional.flow");
  return { title: t("metaTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function EmotionalCompetenceFlowPage() {
  const [locale, t, tBeta] = await Promise.all([getRequestLocale(), getTranslations("emotional.flow"), getTranslations("emotional.beta")]);
  const { data: { user } } = await getRequestUser();
  return <main lang={locale} className="mx-auto max-w-2xl px-5 py-8 text-slate-900 sm:px-8 sm:py-12">
    <h1 className="text-title font-bold text-balance text-ink md:text-display">{t("title")}</h1>
    <EcBetaNote badge={tBeta("badge")} text={tBeta("text")} className="mt-4" />
    {user
      ? <EcFlow initialState={await getMyEmotionalCompetence()} />
      : <div className="mt-6 space-y-4">
          <p className="leading-7">{t("introText")}</p>
          <Link className="underline" href={`/login?next=${encodeURIComponent(EC_FLOW_HREF)}`}>{t("login")}</Link>
        </div>}
  </main>;
}
