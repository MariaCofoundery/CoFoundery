import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { adminAnswerOfferRequestAction, adminSetOfferRequestNoteAction } from "@/features/offers/adminOfferActions";
import { adminGetOfferRequests } from "@/features/offers/offerData";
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
export default async function AdminOfferRequestsPage({ searchParams }: { searchParams: Promise<{ ansicht?: string; ergebnis?: string }> }) {
  const client = await requirePlatformAdmin();
  const query = await searchParams;
  const view = query.ansicht === "alle" ? "all" : "open";
  const [t, tOffers, locale, requests] = await Promise.all([
    getTranslations("admin.offers"),
    getTranslations("advisor.offers"),
    getLocale(),
    adminGetOfferRequests(client, view),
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

      <nav aria-label={t("inbox.title")} className="mt-6 flex flex-wrap gap-2 border-b border-line">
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
