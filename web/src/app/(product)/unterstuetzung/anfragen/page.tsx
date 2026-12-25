import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { givePackageFeedbackAction, teamBookingAction, withdrawExpertRequestAction } from "@/features/experts/requestActions";
import { getMyExpertRequests } from "@/features/experts/requestData";
import { REQUEST_RESULT_KEYS, type ExpertRequest } from "@/features/experts/requestModel";
import { BookingSummary, RequestStatusChip, RequestSummary } from "@/features/experts/RequestParts";
import { reportHref } from "@/features/moderation/reportTarget";
import { getMyOfferRequests } from "@/features/offers/offerData";
import { OfferRequestCard } from "@/features/offers/OfferRequestCard";
import { button, CARD, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { PageHeader } from "@/features/ui/PageHeader";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const OK_RESULTS = ["sent", "withdrawn", "confirmed", "bookingCancelled", "feedbackSaved", "offerSent", "offerWithdrawn"];

/**
 * Meine Anfragen an Fachleute (Etappe 2, Schritt 4). Wer abgesagt wurde oder keine Antwort bekam, kommt mit einem
 * Klick zurueck zu den Vorschlaegen. Buchungen bestaetigt das Team ("stimmt so"/"stimmt nicht") oder sagt sie mit
 * Grund ab. Nach "bezahlt" eine Frage zur Rueckmeldung, ohne Sterne. Beschwerden gehen in die Moderation.
 * Die Seite bleibt auch nach dem Tor erreichbar: Wer angefragt hat, soll seine Anfragen immer finden.
 * Seit Etappe C: darunter die Anfragen an Angebote von Made2Found (#angebote), mit der Antwort des Teams.
 */
export default async function MyExpertRequestsPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/unterstuetzung/anfragen"));
  const client = await createClient();
  const [{ sent }, offerRequests, t, tOffers, locale, query, tReport] = await Promise.all([
    getMyExpertRequests(client),
    getMyOfferRequests(client),
    getTranslations("advisor.support"),
    getTranslations("advisor.offers"),
    getLocale(),
    searchParams,
    getTranslations("moderation.safety.report"),
  ]);
  const result = query.ergebnis && (OK_RESULTS.includes(query.ergebnis) || REQUEST_RESULT_KEYS.includes(query.ergebnis)) ? query.ergebnis : null;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader title={t("mine.title")} intro={t("mine.intro")} back={{ href: "/unterstuetzung", label: t("title") }} />

      {result ? (
        <p role={OK_RESULTS.includes(result) ? "status" : "alert"} className={`mt-5 ${notice(OK_RESULTS.includes(result) ? "ok" : "alert")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}

      {sent.length === 0 && offerRequests.length > 0 ? null : sent.length === 0 ? (
        <p className="mt-6 text-body text-muted">{t("mine.empty")}</p>
      ) : (
        <div className="mt-6 grid gap-4">
          {sent.map((request) => (
            <SentRequest key={request.id} request={request} locale={locale} reportLabel={tReport("link")} />
          ))}
        </div>
      )}

      {offerRequests.length ? (
        <section id="angebote" aria-labelledby="offers-title" className="mt-12 scroll-mt-24" data-my-offer-requests>
          <h2 id="offers-title" className="text-heading font-semibold text-ink">
            {tOffers("mine.title")}
          </h2>
          <div className="mt-4 grid gap-4">
            {offerRequests.map((request) => (
              <OfferRequestCard key={request.id} request={request} locale={locale} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

async function SentRequest({ request, locale, reportLabel }: { request: ExpertRequest; locale: string; reportLabel: string }) {
  const t = await getTranslations("advisor.support");
  const booking = request.booking;
  const againHref = `/unterstuetzung${request.topic ? `?thema=${request.topic}` : ""}`;
  const back = `/unterstuetzung/anfragen#anfrage-${request.id}`;

  return (
    <article id={`anfrage-${request.id}`} className={`${CARD} scroll-mt-24`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-heading font-semibold text-ink">
          {request.expert ? (
            <Link href={`/fachleute/${request.expert.userId}`} className="underline-offset-4 hover:underline">
              {request.expert.name}
            </Link>
          ) : (
            t("card.formerMember")
          )}
        </p>
        <RequestStatusChip status={request.status} />
      </div>
      <RequestSummary request={request} locale={locale} />

      {request.status === "open" ? (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-small text-muted">{t("mine.openText")}</p>
          <form action={withdrawExpertRequestAction} className="mt-3">
            <input type="hidden" name="requestId" value={request.id} />
            <button type="submit" className={button("quiet", "sm")}>
              {t("mine.withdraw")}
            </button>
          </form>
        </div>
      ) : null}

      {request.status === "declined" || request.status === "expired" ? (
        <div className="mt-4 border-t border-line pt-4">
          {request.status === "declined" && request.declineReason ? (
            <p className="text-body text-ink-soft">{t("mine.declined", { reason: request.declineReason })}</p>
          ) : (
            <p className="text-body text-ink-soft">{t("mine.expired")}</p>
          )}
          <Link href={againHref} className={`mt-3 ${button("secondary", "sm")}`}>
            {t("mine.again")}
          </Link>
        </div>
      ) : null}

      {request.status === "accepted" ? (
        <div className="mt-4 grid gap-4 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-body text-ink-soft">{t("mine.accepted")}</p>
            {request.conversationId ? (
              <Link href={`/messages/${request.conversationId}`} className={button("primary", "sm")}>
                {t("openConversation")}
              </Link>
            ) : null}
          </div>

          {booking ? (
            <div className="grid gap-3 rounded-xl border border-line p-4">
              <p className="text-small font-semibold text-ink">{t("booking")}</p>
              <BookingSummary booking={booking} locale={locale} />
              {booking.status === "booked" || booking.status === "paid" ? (
                <div className="flex flex-wrap gap-2">
                  {booking.teamConfirmation !== "ok" ? (
                    <form action={teamBookingAction.bind(null, "ok")}>
                      <input type="hidden" name="bookingId" value={booking.id} />
                      <input type="hidden" name="requestId" value={request.id} />
                      <button type="submit" className={button("secondary", "sm")}>
                        {t("mine.confirmOk")}
                      </button>
                    </form>
                  ) : null}
                  {booking.teamConfirmation !== "disputed" ? (
                    <form action={teamBookingAction.bind(null, "disputed")}>
                      <input type="hidden" name="bookingId" value={booking.id} />
                      <input type="hidden" name="requestId" value={request.id} />
                      <button type="submit" className={button("quiet", "sm")}>
                        {t("mine.confirmDisputed")}
                      </button>
                    </form>
                  ) : null}
                </div>
              ) : null}
              {booking.status === "booked" ? (
                <details>
                  <summary className="cursor-pointer text-small font-semibold text-muted">{t("mine.cancel")}</summary>
                  <form action={teamBookingAction.bind(null, "cancel")} className="mt-3 grid gap-2">
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <input type="hidden" name="requestId" value={request.id} />
                    <label className="grid gap-1.5">
                      <span className={FIELD_LABEL}>{t("reasonLabel")}</span>
                      <input type="text" name="reason" required minLength={5} maxLength={300} className={FIELD} />
                    </label>
                    <button type="submit" className={button("danger", "sm", "w-fit")}>
                      {t("mine.cancelConfirm")}
                    </button>
                  </form>
                </details>
              ) : null}

              {booking.status === "paid" && !booking.feedback ? (
                <form action={givePackageFeedbackAction} className="grid gap-3 border-t border-line pt-3">
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <input type="hidden" name="requestId" value={request.id} />
                  <label className="grid gap-1.5">
                    <span className={FIELD_LABEL}>{t("feedback.question")}</span>
                    <span className={FIELD_HINT}>{t("feedback.hint")}</span>
                    <textarea name="body" required minLength={10} maxLength={300} rows={3} className={FIELD} />
                  </label>
                  <fieldset className="grid gap-1">
                    <legend className="sr-only">{t("feedback.nameLegend")}</legend>
                    <label className="flex min-h-10 cursor-pointer items-center gap-3 text-body text-ink">
                      <input type="radio" name="showName" value="no" defaultChecked className="h-5 w-5 accent-[#6D49E0]" />
                      {t("feedback.anonymous")}
                    </label>
                    <label className="flex min-h-10 cursor-pointer items-center gap-3 text-body text-ink">
                      <input type="radio" name="showName" value="yes" className="h-5 w-5 accent-[#6D49E0]" />
                      {t("feedback.withName")}
                    </label>
                    <p className={FIELD_HINT}>{t("feedback.anonymousHint")}</p>
                  </fieldset>
                  <button type="submit" className={button("primary", "sm", "w-fit")}>
                    {t("feedback.send")}
                  </button>
                </form>
              ) : null}
              {booking.feedback ? <p className="text-small text-muted">{t("feedback.given")}</p> : null}
            </div>
          ) : null}

          {request.expert ? (
            <p className="text-small text-muted">
              {t("mine.complaint")}{" "}
              <Link href={reportHref("profil", request.expert.userId, back)} className="font-semibold text-muted underline underline-offset-4">
                {reportLabel}
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
