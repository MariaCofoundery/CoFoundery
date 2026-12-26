import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { adminSaveOfferAction, adminSetOfferFeaturedAction, adminSetOfferLeadsAction, adminSetOfferStatusAction } from "@/features/offers/adminOfferActions";
import { offerPath } from "@/features/offers/publicOfferModel";
import { adminGetLeadCandidates, adminGetOffer } from "@/features/offers/offerData";
import { ADMIN_OFFER_RESULT_KEYS, OFFER_AREAS, OFFER_AUDIENCES, OFFER_FORMATS, OFFER_KINDS, OFFER_LIMITS } from "@/features/offers/offerModel";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const PROBLEMS = new Set(["invalid", "slugTaken", "leadInvalid", "error"]);
const CHOICE =
  "inline-flex min-h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-small font-medium text-ink-soft transition peer-checked:border-action peer-checked:bg-action-soft peer-checked:text-action-ink peer-focus-visible:ring-2 peer-focus-visible:ring-action";

/**
 * Ein Angebot anlegen oder bearbeiten (Etappe C). "neu" legt an; danach Zustand (Entwurf, veroeffentlicht, archiviert)
 * und Leitung. Geloescht wird nicht: Archivieren nimmt ein Angebot aus dem Katalog, Anfragen dazu bleiben lesbar.
 */
export default async function AdminOfferEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ergebnis?: string }> }) {
  const { id } = await params;
  const isNew = id === "neu";
  if (!isNew && !UUID.test(id)) notFound();
  const client = await requirePlatformAdmin();
  const [offer, candidates, t, tOffers, query] = await Promise.all([
    isNew ? Promise.resolve(null) : adminGetOffer(client, id),
    isNew ? Promise.resolve([]) : adminGetLeadCandidates(client),
    getTranslations("admin.offers"),
    getTranslations("advisor.offers"),
    searchParams,
  ]);
  if (!isNew && !offer) notFound();
  const result = ADMIN_OFFER_RESULT_KEYS.find((key) => key === query.ergebnis) ?? null;
  const leadIds = new Set(offer?.leads.map((lead) => lead.userId));

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/admin/angebote" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        ← {t("edit.back")}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-display font-bold text-ink">{isNew ? t("edit.newTitle") : offer?.title}</h1>
        {offer ? <span className={chip(offer.status === "published" ? "ok" : offer.status === "draft" ? "wait" : "neutral")}>{t(`status.${offer.status}`)}</span> : null}
      </div>

      {result ? (
        <p role={PROBLEMS.has(result) ? "alert" : "status"} className={`mt-5 ${notice(PROBLEMS.has(result) ? "alert" : "ok")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}

      {offer ? (
        <section aria-labelledby="status-title" className={`mt-6 ${CARD}`} data-admin-offer-status>
          <h2 id="status-title" className="text-heading font-semibold text-ink">
            {t("edit.statusTitle")}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {offer.status !== "published" ? (
              <form action={adminSetOfferStatusAction.bind(null, offer.id, "published")}>
                <button type="submit" className={button("primary", "sm")}>
                  {t("edit.publish")}
                </button>
              </form>
            ) : null}
            {offer.status === "published" ? (
              <form action={adminSetOfferStatusAction.bind(null, offer.id, "draft")}>
                <button type="submit" className={button("secondary", "sm")}>
                  {t("edit.unpublish")}
                </button>
              </form>
            ) : null}
            {offer.status !== "archived" ? (
              <form action={adminSetOfferStatusAction.bind(null, offer.id, "archived")}>
                <button type="submit" className={button("quiet", "sm")}>
                  {t("edit.archive")}
                </button>
              </form>
            ) : (
              <form action={adminSetOfferStatusAction.bind(null, offer.id, "draft")}>
                <button type="submit" className={button("secondary", "sm")}>
                  {t("edit.restore")}
                </button>
              </form>
            )}
            <Link href={`/unterstuetzung/angebote/${offer.slug}`} className={button("quiet", "sm")}>
              {t("edit.preview")} →
            </Link>
          </div>
        </section>
      ) : (
        <p className="mt-4 text-small text-muted">{t("edit.saveFirst")}</p>
      )}

      {offer && offer.kind === "workshop" ? (
        <section id="oeffentlich" aria-labelledby="featured-title" className={`mt-4 scroll-mt-24 ${CARD}`} data-admin-offer-featured>
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="featured-title" className="text-heading font-semibold text-ink">
              {t("featured.title")}
            </h2>
            {offer.featured ? <span className={chip("action")}>{t("featured.chip")}</span> : null}
          </div>
          <p className="mt-2 max-w-2xl text-body text-ink-soft">{offer.featured ? t("featured.on") : t("featured.off")}</p>
          {offer.status !== "published" ? <p className="mt-1 text-small text-muted">{t("featured.onlyPublished")}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <form action={adminSetOfferFeaturedAction.bind(null, offer.id, !offer.featured)}>
              <button type="submit" className={button("secondary", "sm")}>
                {offer.featured ? t("featured.unset") : t("featured.set")}
              </button>
            </form>
            {offer.status === "published" ? (
              <Link href={offerPath(offer.slug)} className={button("quiet", "sm")}>
                {t("featured.view")} →
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      <form action={adminSaveOfferAction} className={`mt-6 grid gap-5 ${CARD}`} data-admin-offer-form>
        {offer ? <input type="hidden" name="id" value={offer.id} /> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("edit.kind")}</span>
            <select name="kind" defaultValue={offer?.kind ?? "workshop"} className={FIELD}>
              {OFFER_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {tOffers(`kinds.${kind}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("edit.area")}</span>
            <select name="area" defaultValue={offer?.area ?? ""} className={FIELD}>
              <option value="">{t("edit.noArea")}</option>
              {OFFER_AREAS.map((area) => (
                <option key={area} value={area}>
                  {tOffers(`areas.${area}.name`)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("edit.number")}</span>
            <input type="number" name="number" min={1} max={999} defaultValue={offer?.number ?? ""} className={FIELD} />
          </label>
        </div>
        <p className={`-mt-3 ${FIELD_HINT}`}>{t("edit.numberHint")}</p>

        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("edit.titleLabel")}</span>
          <input type="text" name="title" required minLength={3} maxLength={OFFER_LIMITS.title} defaultValue={offer?.title ?? ""} className={FIELD} />
        </label>
        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("edit.slug")}</span>
          <span className={FIELD_HINT}>{t("edit.slugHint")}</span>
          <input type="text" name="slug" maxLength={OFFER_LIMITS.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={offer?.slug ?? ""} className={`${FIELD} font-mono text-small`} />
        </label>
        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("edit.focus")}</span>
          <span className={FIELD_HINT}>{t("edit.focusHint")}</span>
          <input type="text" name="focus" maxLength={OFFER_LIMITS.focus} defaultValue={offer?.focus ?? ""} className={FIELD} />
        </label>
        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("edit.summary")}</span>
          <span className={FIELD_HINT}>{t("edit.summaryHint")}</span>
          <textarea name="summary" required minLength={10} maxLength={OFFER_LIMITS.summary} rows={3} defaultValue={offer?.summary ?? ""} className={FIELD} />
        </label>
        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("edit.body")}</span>
          <span className={FIELD_HINT}>{t("edit.bodyHint")}</span>
          <textarea name="body" maxLength={OFFER_LIMITS.body} rows={7} defaultValue={offer?.body ?? ""} className={FIELD} />
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <fieldset>
            <legend className={FIELD_LABEL}>{t("edit.audience")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {OFFER_AUDIENCES.map((audience) => (
                <label key={audience} className="cursor-pointer">
                  <input type="checkbox" name="audience" value={audience} defaultChecked={offer ? offer.audience.includes(audience) : audience !== "programs"} className="peer sr-only" />
                  <span className={CHOICE}>{tOffers(`audience.${audience}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className={FIELD_LABEL}>{t("edit.formats")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {OFFER_FORMATS.map((format) => (
                <label key={format} className="cursor-pointer">
                  <input type="checkbox" name="formats" value={format} defaultChecked={offer ? offer.formats.includes(format) : true} className="peer sr-only" />
                  <span className={CHOICE}>{tOffers(`formats.${format}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid content-start gap-1.5">
            <span className={FIELD_LABEL}>{t("edit.duration")}</span>
            <input type="text" name="duration" maxLength={OFFER_LIMITS.duration} defaultValue={offer?.duration ?? ""} className={FIELD} />
            <span className={FIELD_HINT}>{t("edit.durationHint")}</span>
          </label>
          <label className="grid content-start gap-1.5">
            <span className={FIELD_LABEL}>{t("edit.priceNote")}</span>
            <input type="text" name="priceNote" maxLength={OFFER_LIMITS.priceNote} defaultValue={offer?.priceNote ?? ""} className={FIELD} />
            <span className={FIELD_HINT}>{t("edit.priceNoteHint")}</span>
          </label>
        </div>

        <label className="grid gap-1.5 rounded-card bg-wait-soft p-4">
          <span className={FIELD_LABEL}>{t("edit.internalNote")}</span>
          <span className={FIELD_HINT}>{t("edit.internalNoteHint")}</span>
          <textarea name="internalNote" maxLength={OFFER_LIMITS.internalNote} rows={3} defaultValue={offer?.internalNote ?? ""} className={FIELD} />
        </label>

        <div className="border-t border-line pt-5">
          <button type="submit" className={button("primary")}>
            {t("edit.save")}
          </button>
        </div>
      </form>

      {offer ? (
        <section id="leitung" aria-labelledby="leads-title" className={`mt-6 scroll-mt-24 ${CARD}`} data-admin-offer-leads>
          <h2 id="leads-title" className="text-heading font-semibold text-ink">
            {t("edit.leadsTitle")}
          </h2>
          <p className={`mt-1 ${FIELD_HINT}`}>{t("edit.leadsHint")}</p>
          {candidates.length === 0 ? (
            <p className="mt-3 text-body text-muted">{t("edit.noCandidates")}</p>
          ) : (
            <form action={adminSetOfferLeadsAction} className="mt-3 grid gap-4">
              <input type="hidden" name="id" value={offer.id} />
              <div className="flex flex-wrap gap-2">
                {candidates.map((person) => (
                  <label key={person.userId} className="cursor-pointer">
                    <input type="checkbox" name="leads" value={person.userId} defaultChecked={leadIds.has(person.userId)} className="peer sr-only" />
                    <span className={CHOICE}>{person.name || "?"}</span>
                  </label>
                ))}
              </div>
              <div>
                <button type="submit" className={button("secondary", "sm")}>
                  {t("edit.leadsSave")}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : null}
    </main>
  );
}
