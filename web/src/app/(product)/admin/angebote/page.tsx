import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { adminSaveOfferFormatAction, adminSetOffersPublicAction, adminSetOffersVisibleAction } from "@/features/offers/adminOfferActions";
import { adminGetFormats, adminGetOffers } from "@/features/offers/offerData";
import { centsToPriceInput, PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { ADMIN_OFFER_RESULT_KEYS, OFFER_STATUSES, type OfferStatus } from "@/features/offers/offerModel";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice, type Tone } from "@/features/ui/design";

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
  const [t, tOffers, offers, switches, formats] = await Promise.all([
    getTranslations("admin.offers"),
    getTranslations("advisor.offers"),
    adminGetOffers(client),
    client.rpc("admin_platform_switches"),
    adminGetFormats(client),
  ]);
  const switchMap = (switches.data ?? {}) as Record<string, { enabled?: boolean }>;
  const gateOn = switchMap.offers_visible?.enabled === true;
  const publicOn = switchMap.offers_public?.enabled === true;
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

      <section id="oeffentlich" aria-labelledby="public-gate-title" className={`mt-4 scroll-mt-24 ${CARD}`} data-offers-public-gate>
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="public-gate-title" className="text-heading font-semibold text-ink">
            {t("publicGate.title")}
          </h2>
          <span className={chip(publicOn ? "ok" : "neutral")}>{publicOn ? t("publicGate.on") : t("publicGate.off")}</span>
        </div>
        <p className="mt-2 max-w-2xl text-body text-ink-soft">{publicOn ? t("publicGate.textOn") : t("publicGate.textOff")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <form action={adminSetOffersPublicAction.bind(null, !publicOn)}>
            <button type="submit" className={button("secondary", "sm")}>
              {publicOn ? t("publicGate.close") : t("publicGate.open")}
            </button>
          </form>
          {publicOn ? (
            <Link href={PUBLIC_BASE} className={button("quiet", "sm")}>
              {t("publicGate.view")} →
            </Link>
          ) : null}
        </div>
      </section>

      <section id="formate" aria-labelledby="formats-title" className={`mt-4 scroll-mt-24 ${CARD}`} data-offers-formats>
        <h2 id="formats-title" className="text-heading font-semibold text-ink">
          {t("formats.title")}
        </h2>
        <p className="mt-2 max-w-2xl text-body text-ink-soft">{t("formats.intro")}</p>
        {formats === null ? <p role="alert" className={`mt-4 ${notice("alert")}`}>{t("formats.error")}</p> : null}
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {formats?.map((format) => (
            <form key={format.key} action={adminSaveOfferFormatAction} className="grid content-start gap-3 rounded-card border border-line p-4" data-offer-format={format.key}>
              <input type="hidden" name="key" value={format.key} />
              <div className="flex items-center justify-between gap-2">
                <span className="text-micro font-semibold uppercase tracking-wide text-muted">{format.key}</span>
                {format.highlighted ? <span className={chip("action")}>{t("formats.highlightedChip")}</span> : null}
              </div>
              <label className="grid gap-1.5">
                <span className={FIELD_LABEL}>{t("formats.titleLabel")}</span>
                <input type="text" name="title" required minLength={2} maxLength={40} defaultValue={format.title} className={FIELD} />
              </label>
              <label className="grid gap-1.5">
                <span className={FIELD_LABEL}>{t("formats.duration")}</span>
                <input type="text" name="duration" required minLength={2} maxLength={80} defaultValue={format.durationNote} className={FIELD} />
              </label>
              <fieldset className="grid gap-2">
                <legend className={`${FIELD_LABEL} mb-1.5`}>{t("formats.details")}</legend>
                {[0, 1, 2, 3].map((index) => (
                  <input key={index} type="text" name="details" maxLength={80} defaultValue={format.details[index] ?? ""} aria-label={`${t("formats.details")} ${index + 1}`} className={FIELD} />
                ))}
              </fieldset>
              <label className="grid gap-1.5">
                <span className={FIELD_LABEL}>{t("formats.price")}</span>
                <input type="text" name="price" inputMode="decimal" pattern="[0-9]{1,6}([.,][0-9]{1,2})?" defaultValue={centsToPriceInput(format.priceFromCents)} className={FIELD} />
                <span className={FIELD_HINT}>{t("formats.priceHint")}</span>
              </label>
              <label className="flex min-h-11 items-center gap-2 text-small text-ink-soft">
                <input type="checkbox" name="highlighted" defaultChecked={format.highlighted} className="h-4 w-4" />
                {t("formats.highlighted")}
              </label>
              <div>
                <button type="submit" className={button("secondary", "sm")}>
                  {t("formats.save")}
                </button>
              </div>
            </form>
          ))}
        </div>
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
                {offer.featured ? <span className={chip("action")}>{t("featured.chip")}</span> : null}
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
