import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getPublicLegalText } from "@/features/legal/legalData";
import { TermsAcceptCard } from "@/features/legal/TermsAcceptCard";
import { getMyTermsStatus } from "@/features/legal/termsData";
import { safeReturnPath } from "@/features/moderation/accessGate";
import { LegalTextBody } from "@/features/legal/LegalTextBody";
import { formatDay } from "@/features/experts/requestModel";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { EntryFrame } from "@/features/ui/EntryFrame";
import { notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Nutzungsbedingungen aus dem Admin (Rechtstexte, 20270704120000). Solange es keine veroeffentlichte Fassung gibt, steht
 * hier der Entwurf mit dem Hinweis "noch nicht verbindlich" - nicht verlinkt und nicht in Suchmaschinen, und niemand
 * stimmt zu. Ab einer Fassung koennen Angemeldete unter dem Text zustimmen (20270706120000); ?weiter= fuehrt danach
 * zurueck, etwa zur Anfrage an eine Fachperson.
 */
export async function generateMetadata(): Promise<Metadata> {
  const [text, t] = await Promise.all([getPublicLegalText("terms"), getTranslations("common.legalTexts")]);
  return { title: t("termsMetaTitle"), robots: text?.state === "published" ? undefined : { index: false, follow: false } };
}

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ zustimmung?: string; weiter?: string }> }) {
  const [text, t, locale, query, { data: auth }] = await Promise.all([
    getPublicLegalText("terms"),
    getTranslations("common.legalTexts"),
    getLocale(),
    searchParams,
    getRequestUser(),
  ]);
  if (!text) notFound();
  const status = text.state === "published" && auth.user ? await getMyTermsStatus(await createClient()) : null;
  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <h1 className="text-title font-bold text-balance text-ink">{t("termsTitle")}</h1>
      {text.state === "draft" ? (
        <p role="note" className={`mt-4 ${notice("wait")}`}>
          {t("draftNotice")}
        </p>
      ) : (
        <p className="mt-2 text-small text-muted">{t("version", { number: text.versionNo, date: formatDay(text.publishedAt, locale) })}</p>
      )}
      {locale !== "de" ? <p className="mt-3 text-small text-muted">{t("germanOnly")}</p> : null}
      <div className="mt-7 rounded-card border border-line bg-surface p-5 md:p-6">
        <LegalTextBody body={text.body} />
      </div>
      {status ? <TermsAcceptCard status={status} result={query.zustimmung ?? null} back={safeReturnPath(query.weiter)} /> : null}
    </EntryFrame>
  );
}
