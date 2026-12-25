import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { getExpertsDoorOpen } from "@/features/experts/requestData";
import { getOffers, getOffersDoorOpen } from "@/features/offers/offerData";
import { groupOffers } from "@/features/offers/offerModel";
import { OfferCard } from "@/features/offers/OfferCard";
import { chip } from "@/features/ui/design";
import { PageHeader } from "@/features/ui/PageHeader";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Angebote von Made2Found (Etappe C, 20270709120000): der Katalog. Nach den fuenf Bereichen aus "The Human Side of
 * Founding" gruppiert, innerhalb nach Nummer. Keine Zahlen ueber Menschen, keine Rangliste. Nur fuer Angemeldete, nicht
 * in Suchmaschinen. Bis zum eigenen Tor fuer Mitglieder nicht da (404); Admins sehen ihn vorher.
 */
export default async function OffersPage() {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/unterstuetzung/angebote"));
  const client = await createClient();
  const [open, expertsOpen] = await Promise.all([getOffersDoorOpen(client), getExpertsDoorOpen(client)]);
  if (!open) notFound();
  const [offers, t, tSupport] = await Promise.all([getOffers(client), getTranslations("advisor.offers"), getTranslations("advisor.support")]);
  const groups = groupOffers(offers);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader title={t("title")} intro={t("intro")} back={expertsOpen ? { href: "/unterstuetzung", label: tSupport("title") } : undefined} />

      {groups.length === 0 ? (
        <p className="mt-6 text-body text-muted">{t("empty")}</p>
      ) : (
        <>
          {groups.length > 1 ? (
            <nav aria-label={t("jump")} className="mt-6 flex flex-wrap gap-2" data-offers-jump>
              {groups.map(({ area }) => (
                <a key={area ?? "other"} href={`#bereich-${area ?? "weitere"}`} className={`${chip("neutral")} min-h-9 px-3.5 text-small hover:border-action/40`}>
                  {area ? t(`areas.${area}.name`) : t("otherArea")}
                </a>
              ))}
            </nav>
          ) : null}

          <div className="mt-10 grid gap-14">
            {groups.map(({ area, offers: items }) => (
              <section key={area ?? "other"} id={`bereich-${area ?? "weitere"}`} aria-labelledby={`titel-${area ?? "weitere"}`} className="scroll-mt-24">
                <div className="max-w-2xl">
                  <h2 id={`titel-${area ?? "weitere"}`} className="text-title font-semibold text-ink">
                    {area ? t(`areas.${area}.name`) : t("otherArea")}
                  </h2>
                  {area ? (
                    <>
                      <p className="mt-1 text-lead text-ink-soft">{t(`areas.${area}.question`)}</p>
                      <p className="mt-1 text-small text-muted">{t(`areas.${area}.focus`)}</p>
                    </>
                  ) : null}
                </div>
                <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                  {items.map((offer) => (
                    <li key={offer.id} className="flex">
                      <OfferCard offer={offer} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}

      <p className="mt-14 border-t border-line pt-5 text-small text-muted">{t("practiceNote")}</p>
      <p className="mt-2">
        <Link href="/unterstuetzung/anfragen#angebote" className="inline-flex min-h-11 items-center text-small font-semibold text-action-ink underline-offset-4 hover:underline">
          {t("detail.alreadyOpenCta")} →
        </Link>
      </p>
    </main>
  );
}
