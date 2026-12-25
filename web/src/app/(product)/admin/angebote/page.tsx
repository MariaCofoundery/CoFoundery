import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { adminSetOffersVisibleAction } from "@/features/offers/adminOfferActions";
import { adminGetOffers } from "@/features/offers/offerData";
import { ADMIN_OFFER_RESULT_KEYS, OFFER_STATUSES, type OfferStatus } from "@/features/offers/offerModel";
import { button, CARD, chip, notice, type Tone } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS_TONE: Record<OfferStatus, Tone> = { draft: "wait", published: "ok", archived: "neutral" };
const PROBLEMS = new Set(["invalid", "slugTaken", "leadInvalid", "error"]);

/**
 * Angebote von Made2Found pflegen (Etappe C, 20270709120000): alle Angebote nach Bereich und Nummer, oben das eigene
 * Tor. Filter nach Zustand ueber ?zustand=. Interne Notizen sind nur hier zu sehen.
 */
export default async function AdminOffersPage({ searchParams }: { searchParams: Promise<{ zustand?: string; ergebnis?: string }> }) {
  const client = await requirePlatformAdmin();
  const query = await searchParams;
  const [t, tOffers, offers, switches] = await Promise.all([
    getTranslations("admin.offers"),
    getTranslations("advisor.offers"),
    adminGetOffers(client),
    client.rpc("admin_platform_switches"),
  ]);
  const gateOn = ((switches.data ?? {}) as Record<string, { enabled?: boolean }>).offers_visible?.enabled === true;
  const filter = OFFER_STATUSES.find((status) => status === query.zustand) ?? null;
  const shown = (offers ?? []).filter((offer) => !filter || offer.status === filter);
  const openRequests = (offers ?? []).reduce((sum, offer) => sum + offer.openRequests, 0);
  const result = ADMIN_OFFER_RESULT_KEYS.find((key) => key === query.ergebnis) ?? null;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/admin" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        ← {t("back")}
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-display font-bold text-ink">{t("title")}</h1>
          <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/angebote/anfragen" className={button("secondary", "sm")}>
            {t("requests")}
            {openRequests ? <span className={chip("wait")}>{t("requestsOpen", { count: openRequests })}</span> : null}
          </Link>
          <Link href="/admin/angebote/neu" className={button("primary", "sm")}>
            {t("new")}
          </Link>
        </div>
      </div>

      {result ? (
        <p role={PROBLEMS.has(result) ? "alert" : "status"} className={`mt-5 ${notice(PROBLEMS.has(result) ? "alert" : "ok")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}

      <section aria-labelledby="gate-title" className={`mt-6 ${CARD}`} data-offers-gate>
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="gate-title" className="text-heading font-semibold text-ink">
            {t("gate.title")}
          </h2>
          <span className={chip(gateOn ? "ok" : "neutral")}>{gateOn ? t("gate.on") : t("gate.off")}</span>
        </div>
        <p className="mt-2 max-w-2xl text-body text-ink-soft">{gateOn ? t("gate.textOn") : t("gate.textOff")}</p>
        <form action={adminSetOffersVisibleAction.bind(null, !gateOn)} className="mt-4">
          <button type="submit" className={button("secondary", "sm")}>
            {gateOn ? t("gate.close") : t("gate.open")}
          </button>
        </form>
      </section>

      <nav aria-label={t("title")} className="mt-8 flex flex-wrap gap-2 border-b border-line">
        {([null, ...OFFER_STATUSES] as const).map((status) => (
          <Link
            key={status ?? "all"}
            href={status ? `/admin/angebote?zustand=${status}` : "/admin/angebote"}
            aria-current={status === filter ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 px-3 text-small font-semibold ${status === filter ? "border-action text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {status ? t(`status.${status}`) : t("inbox.all")}
            <span className="text-micro text-muted">{(offers ?? []).filter((offer) => !status || offer.status === status).length}</span>
          </Link>
        ))}
      </nav>

      {offers === null ? <p role="alert" className={`mt-5 ${notice("alert")}`}>{t("results.error")}</p> : null}
      {offers?.length === 0 ? <p className="mt-5 text-body text-muted">{t("empty")}</p> : null}

      <ul className="mt-5 grid gap-2" data-admin-offers>
        {shown.map((offer) => (
          <li key={offer.id}>
            <Link href={`/admin/angebote/${offer.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-line bg-surface px-4 py-3 hover:border-action/40">
              <span className="w-7 text-small font-bold tabular-nums text-action-ink">{offer.number !== null ? String(offer.number).padStart(2, "0") : "–"}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-ink">{offer.title}</span>
                <span className="block text-small text-muted">
                  {[offer.area ? tOffers(`areas.${offer.area}.name`) : null, tOffers(`kinds.${offer.kind}`), t("leadsCount", { count: offer.leads.length })].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                {offer.internalNote ? <span className={chip("neutral")}>{t("noteChip")}</span> : null}
                {offer.openRequests ? <span className={chip("wait")}>{t("openCount", { count: offer.openRequests })}</span> : null}
                <span className={chip(STATUS_TONE[offer.status])}>{t(`status.${offer.status}`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
