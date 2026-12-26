import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { adminAnswerOfferRequestAction, adminSetOfferRequestNoteAction, adminSetPublicRequestAction } from "@/features/offers/adminOfferActions";
import { adminGetOfferRequests, adminGetPublicRequests } from "@/features/offers/offerData";
import { offerPath, PUBLIC_REQUEST_STATUSES } from "@/features/offers/publicOfferModel";
import { ADMIN_OFFER_RESULT_KEYS, ADMIN_REQUEST_STATUSES, OFFER_LIMITS } from "@/features/offers/offerModel";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PROBLEMS = new Set(["invalid", "error"]);

function berlinDay(value: string, locale: string) {
  return value ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(value)) : "";
}

/**
 * Anfragen an Angebote von Made2Found (Etappe C): offen und im Gespraech zuerst, die aelteste oben. Antwort an die Person
 * (sieht sie unter "Meine Anfragen", dazu eine Mitteilung ohne Inhalt) und eine Notiz, die nur das Team sieht.
 */
export default async function AdminOfferRequestsPage({ searchParams }: { searchParams: Promise<{ ansicht?: string; ergebnis?: string; ohne?: string }> }) {
  const client = await requirePlatformAdmin();
  const query = await searchParams;
  const view = query.ansicht === "alle" ? "all" : "open";
  const publicView = query.ohne === "erledigt" ? "done" : "open";
  const [t, tOffers, locale, requests, publicRequests] = await Promise.all([
    getTranslations("admin.offers"),
    getTranslations("advisor.offers"),
    getLocale(),
    adminGetOfferRequests(client, view),
    adminGetPublicRequests(client, publicView),
  ]);
  const result = ADMIN_OFFER_RESULT_KEYS.find((key) => key === query.ergebnis) ?? null;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/admin/angebote" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        ← {t("edit.back")}
      </Link>
      <h1 className="mt-2 text-display font-bold text-ink">{t("inbox.title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("inbox.intro")}</p>

      {result ? (
        <p role={PROBLEMS.has(result) ? "alert" : "status"} className={`mt-5 ${notice(PROBLEMS.has(result) ? "alert" : "ok")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}

      {/* Anfragen ohne Konto (oeffentliche Workshop-Seite, 20270710120000): Antwort per E-Mail, Notiz nur fuers Team. */}
      <section id="ohne-konto" aria-labelledby="public-requests-title" className="mt-8 scroll-mt-24" data-admin-public-requests>
        <h2 id="public-requests-title" className="text-title font-bold text-ink">
          {t("publicInbox.title")}
        </h2>
        <p className="mt-1 max-w-2xl text-body text-ink-soft">{t("publicInbox.intro")}</p>
        <nav aria-label={t("publicInbox.title")} className="mt-4 flex flex-wrap gap-2 border-b border-line">
          {(["open", "done"] as const).map((item) => (
            <Link
              key={item}
              href={item === "open" ? "/admin/angebote/anfragen#ohne-konto" : "/admin/angebote/anfragen?ohne=erledigt#ohne-konto"}
              aria-current={item === publicView ? "page" : undefined}
              className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-small font-semibold ${item === publicView ? "border-action text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {t(`publicInbox.${item}`)}
            </Link>
          ))}
        </nav>
        {publicRequests === null ? <p role="alert" className={`mt-4 ${notice("alert")}`}>{t("results.error")}</p> : null}
        {publicRequests?.length === 0 ? <p className="mt-4 text-body text-muted">{t("publicInbox.empty")}</p> : null}
        <div className="mt-4 grid gap-4">
          {publicRequests?.map((request) => (
            <article key={request.id} id={`ohne-konto-${request.id}`} className={`${CARD} scroll-mt-24 [overflow-wrap:anywhere]`} data-admin-public-request>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-heading font-semibold text-ink">
                    {request.offerSlug && request.offerTitle ? (
                      <Link href={offerPath(request.offerSlug)} className="underline-offset-4 hover:underline">
                        {request.offerTitle}
                      </Link>
                    ) : (
                      request.offerTitle ?? t("publicInbox.general")
                    )}
                  </p>
                  <p className="mt-1 text-small text-muted">
                    {[request.name, t(`publicInbox.for.${request.forKind}`), request.organization, berlinDay(request.createdAt, locale)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className={chip(request.status === "open" ? "wait" : request.status === "in_contact" ? "action" : "neutral")}>{t(`publicInbox.status.${request.status}`)}</span>
              </div>
              <p className="mt-3 whitespace-pre-line text-body text-ink-soft">{request.message}</p>
              <a
                href={`mailto:${request.email}?subject=${encodeURIComponent(`${t("publicInbox.subject")}${request.offerTitle ? `: ${request.offerTitle}` : ""}`)}`}
                className={`mt-3 ${button("quiet", "sm")}`}
              >
                {t("publicInbox.mail")}: {request.email}
              </a>
              <form action={adminSetPublicRequestAction} className="mt-4 grid gap-3 rounded-card bg-wait-soft p-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
                <input type="hidden" name="requestId" value={request.id} />
                <label className="grid content-start gap-1.5">
                  <span className={FIELD_LABEL}>{t("publicInbox.statusLabel")}</span>
                  <select name="status" defaultValue={request.status === "open" ? "in_contact" : request.status} className={FIELD}>
                    {PUBLIC_REQUEST_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {t(`publicInbox.status.${status}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("publicInbox.note")}</span>
                  <textarea name="note" maxLength={OFFER_LIMITS.note} rows={2} defaultValue={request.note ?? ""} className={FIELD} />
                </label>
                <div className="sm:col-span-2">
                  <button type="submit" className={button("secondary", "sm")}>
                    {t("publicInbox.save")}
                  </button>
                </div>
              </form>
            </article>
          ))}
        </div>
      </section>

      <h2 className="mt-10 text-title font-bold text-ink">{t("inbox.membersTitle")}</h2>
      <nav aria-label={t("inbox.title")} className="mt-4 flex flex-wrap gap-2 border-b border-line">
        {(["open", "all"] as const).map((item) => (
          <Link
            key={item}
            href={item === "open" ? "/admin/angebote/anfragen" : "/admin/angebote/anfragen?ansicht=alle"}
            aria-current={item === view ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-small font-semibold ${item === view ? "border-action text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t(`inbox.${item}`)}
          </Link>
        ))}
      </nav>

      {requests === null ? <p role="alert" className={`mt-5 ${notice("alert")}`}>{t("results.error")}</p> : null}
      {requests?.length === 0 ? <p className="mt-5 text-body text-muted">{t("inbox.empty")}</p> : null}

      <div className="mt-5 grid gap-5">
        {requests?.map((request) => {
          const forName = request.forKind === "team" ? request.teamName : request.forKind === "program" ? request.orgName : null;
          return (
            <article key={request.id} id={`anfrage-${request.id}`} className={`${CARD} scroll-mt-24 [overflow-wrap:anywhere]`} data-admin-offer-request>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-heading font-semibold text-ink">
                    {request.offerSlug ? (
                      <Link href={`/unterstuetzung/angebote/${request.offerSlug}`} className="underline-offset-4 hover:underline">
                        {request.title}
                      </Link>
                    ) : (
                      request.title
                    )}
                  </p>
                  <p className="mt-1 text-small text-muted">
                    {[
                      request.name,
                      request.forKind === "self" ? t("inbox.for.self") : forName ? t(`inbox.for.${request.forKind}`, { name: forName }) : null,
                      berlinDay(request.createdAt, locale),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span className={chip(request.status === "open" ? "wait" : request.status === "in_contact" ? "action" : request.status === "agreed" ? "ok" : "neutral")}>
                  {tOffers(`mine.status.${request.status}`)}
                </span>
              </div>

              <p className="mt-3 whitespace-pre-line text-body text-ink-soft">{request.message}</p>
              <p className="mt-2 text-small text-muted">
                {[`${t("inbox.formatLabel")}: ${tOffers(`detail.formats.${request.preferredFormat}`)}`, request.groupSize ? t("inbox.size", { count: request.groupSize }) : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {request.email ? (
                <a href={`mailto:${request.email}`} className={`mt-3 ${button("quiet", "sm")}`}>
                  {t("inbox.mail")}: {request.email}
                </a>
              ) : null}

              {request.status !== "withdrawn" ? (
                <form action={adminAnswerOfferRequestAction} className="mt-5 grid gap-3 border-t border-line pt-4">
                  <input type="hidden" name="requestId" value={request.id} />
                  <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
                    <label className="grid content-start gap-1.5">
                      <span className={FIELD_LABEL}>{t("inbox.statusLabel")}</span>
                      <select name="status" defaultValue={request.status === "open" ? "in_contact" : request.status} className={FIELD}>
                        {ADMIN_REQUEST_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {tOffers(`mine.status.${status}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1.5">
                      <span className={FIELD_LABEL}>{t("inbox.reply")}</span>
                      <textarea name="reply" maxLength={OFFER_LIMITS.reply} rows={3} defaultValue={request.reply ?? ""} className={FIELD} />
                      <span className={FIELD_HINT}>{t("inbox.replyHint")}</span>
                    </label>
                  </div>
                  <div>
                    <button type="submit" className={button("primary", "sm")}>
                      {t("inbox.answer")}
                    </button>
                  </div>
                </form>
              ) : null}

              <form action={adminSetOfferRequestNoteAction} className="mt-4 grid gap-2 rounded-card bg-wait-soft p-4">
                <input type="hidden" name="requestId" value={request.id} />
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("inbox.note")}</span>
                  <textarea name="note" maxLength={OFFER_LIMITS.note} rows={2} defaultValue={request.note ?? ""} className={FIELD} />
                </label>
                <div>
                  <button type="submit" className={button("secondary", "sm")}>
                    {t("inbox.noteSave")}
                  </button>
                </div>
              </form>
            </article>
          );
        })}
      </div>
    </main>
  );
}
