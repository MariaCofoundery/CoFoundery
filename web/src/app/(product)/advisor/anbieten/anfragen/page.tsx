import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ADVISOR_SCOPES } from "@/features/advisor/personAccessData";
import { answerExpertRequestAction, expertBookingAction, offerAccompanimentAction, recordExpertBookingAction } from "@/features/experts/requestActions";
import { getMyExpertRequests } from "@/features/experts/requestData";
import { formatDay, REQUEST_RESULT_KEYS, type ExpertRequest } from "@/features/experts/requestModel";
import { BookingSummary, RequestStatusChip, RequestSummary } from "@/features/experts/RequestParts";
import { reportHref } from "@/features/moderation/reportTarget";
import { button, CARD, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { UserText } from "@/features/ui/UserText";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const OK_RESULTS = ["accepted", "declined", "bookingSaved", "bookingPaid", "bookingChanged", "accompanimentOffered"];
const EXTRA_ALERTS = ["accompanimentScopes"];

/**
 * Anfragen an die Fachperson (Etappe 2, Schritt 4): offene zuerst. Annehmen oeffnet ein Gespraech, absagen braucht
 * einen Satz. Aus einer angenommenen Paket-Anfrage wird eine Buchung (Nettobetrag, Termin); danach bezahlt, abgesagt,
 * verschoben oder erstattet. Rueckmeldungen kann die Fachperson nicht loeschen, nur melden. Keine Antwortzeiten.
 */
export default async function ExpertInboxPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/anbieten/anfragen"));
  const client = await createClient();
  const [{ received }, t, locale, query] = await Promise.all([getMyExpertRequests(client), getTranslations("advisor.support"), getLocale(), searchParams]);
  const result = query.ergebnis && (OK_RESULTS.includes(query.ergebnis) || EXTRA_ALERTS.includes(query.ergebnis) || REQUEST_RESULT_KEYS.includes(query.ergebnis)) ? query.ergebnis : null;
  const open = received.filter((request) => request.status === "open");
  const active = received.filter((request) => request.status === "accepted");
  const closed = received.filter((request) => !["open", "accepted"].includes(request.status));

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/advisor/anbieten" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        {"← "}
        {t("inbox.back")}
      </Link>
      <AdvisorPageHeader title={t("inbox.title")} text={t("inbox.intro")} />

      {result ? (
        <p role={OK_RESULTS.includes(result) ? "status" : "alert"} className={`mt-5 ${notice(OK_RESULTS.includes(result) ? "ok" : "alert")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}

      <section aria-labelledby="open-title" className="mt-8">
        <h2 id="open-title" className="text-heading font-semibold text-ink">
          {t("inbox.open")}
        </h2>
        {open.length === 0 ? <p className="mt-2 text-body text-muted">{t("inbox.noneOpen")}</p> : null}
        <div className="mt-3 grid gap-4">
          {open.map((request) => (
            <Received key={request.id} request={request} locale={locale} />
          ))}
        </div>
      </section>

      {active.length > 0 ? (
        <section aria-labelledby="active-title" className="mt-10">
          <h2 id="active-title" className="text-heading font-semibold text-ink">
            {t("inbox.active")}
          </h2>
          <div className="mt-3 grid gap-4">
            {active.map((request) => (
              <Received key={request.id} request={request} locale={locale} />
            ))}
          </div>
        </section>
      ) : null}

      {closed.length > 0 ? (
        <details className="mt-10">
          <summary className="cursor-pointer text-heading font-semibold text-ink">{t("inbox.closed")}</summary>
          <div className="mt-3 grid gap-4">
            {closed.map((request) => (
              <Received key={request.id} request={request} locale={locale} />
            ))}
          </div>
        </details>
      ) : null}
    </main>
  );
}

async function Received({ request, locale }: { request: ExpertRequest; locale: string }) {
  const [t, tReport, tScopes] = await Promise.all([getTranslations("advisor.support"), getTranslations("moderation.safety.report"), getTranslations("account.personAccess.scopes")]);
  const booking = request.booking;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
  const back = `/advisor/anbieten/anfragen#anfrage-${request.id}`;

  return (
    <article id={`anfrage-${request.id}`} className={`${CARD} scroll-mt-24`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-heading font-semibold text-ink">{request.requester?.name || t("card.formerMember")}</p>
        <RequestStatusChip status={request.status} />
      </div>
      <RequestSummary request={request} locale={locale} />

      {request.status === "open" ? (
        <div className="mt-4 grid gap-3 border-t border-line pt-4">
          <p className="text-small text-muted">{t("inbox.answerHint")}</p>
          <div className="flex flex-wrap items-start gap-3">
            <form action={answerExpertRequestAction.bind(null, true)}>
              <input type="hidden" name="requestId" value={request.id} />
              <button type="submit" className={button("primary", "sm")}>
                {t("inbox.accept")}
              </button>
            </form>
            <details className="min-w-0 flex-1">
              <summary className={`${button("secondary", "sm")} cursor-pointer`}>{t("inbox.decline")}</summary>
              <form action={answerExpertRequestAction.bind(null, false)} className="mt-3 grid gap-2">
                <input type="hidden" name="requestId" value={request.id} />
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("inbox.declineLabel")}</span>
                  <span className={FIELD_HINT}>{t("inbox.declineHint")}</span>
                  <input type="text" name="reason" required minLength={10} maxLength={300} className={FIELD} />
                </label>
                <button type="submit" className={button("secondary", "sm", "w-fit")}>
                  {t("inbox.declineSend")}
                </button>
              </form>
            </details>
          </div>
        </div>
      ) : null}

      {request.status === "declined" && request.declineReason ? (
        <p className="mt-3 text-small text-muted">{t("inbox.yourReason", { reason: request.declineReason })}</p>
      ) : null}

      {request.status === "accepted" ? (
        <div className="mt-4 grid gap-4 border-t border-line pt-4">
          {request.conversationId ? (
            <Link href={`/messages/${request.conversationId}`} className={button("primary", "sm", "w-fit")}>
              {t("openConversation")}
            </Link>
          ) : null}

          {/* Begleitung anbieten (20270714120000): nur eine Frage je Bereich, jede Person gibt selbst frei. */}
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer text-small font-semibold text-ink">{t("inbox.accompany.title")}</summary>
            <form action={offerAccompanimentAction} className="mt-3 grid gap-4">
              <input type="hidden" name="requestId" value={request.id} />
              <p className="text-small text-muted">{t("inbox.accompany.text")}</p>
              {request.teamName ? <p className="text-small text-muted">{t("inbox.accompany.team")}</p> : null}
              <fieldset>
                <legend className={FIELD_LABEL}>{t("inbox.accompany.scopes")}</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ADVISOR_SCOPES.map((scope) => (
                    <label key={scope} className="flex min-h-11 items-center gap-2 text-small text-ink-soft">
                      <input type="checkbox" name="scopes" value={scope} className="h-4 w-4 accent-violet-600" />
                      {tScopes(scope)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="grid gap-1.5">
                <span className={FIELD_LABEL}>{t("inbox.accompany.note")}</span>
                <span className={FIELD_HINT}>{t("inbox.accompany.noteHint")}</span>
                <textarea name="note" maxLength={400} rows={2} className={FIELD} />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className={button("secondary", "sm")}>
                  {t("inbox.accompany.send")}
                </button>
                <Link href="/advisor/begleitung" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
                  {t("inbox.accompany.list")}
                </Link>
              </div>
            </form>
          </details>

          {request.kind === "package" && !booking ? (
            <form action={recordExpertBookingAction} className="grid gap-3 rounded-xl border border-line p-4">
              <input type="hidden" name="requestId" value={request.id} />
              <p className="text-small font-semibold text-ink">{t("inbox.bookTitle")}</p>
              <p className="text-small text-muted">{t("inbox.bookHint")}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("inbox.price")}</span>
                  <input
                    type="text"
                    name="price"
                    inputMode="numeric"
                    required
                    defaultValue={request.packagePriceCents ? String(Math.round(request.packagePriceCents / 100)) : ""}
                    className={FIELD}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("inbox.date")}</span>
                  <input type="date" name="sessionDate" required className={FIELD} />
                </label>
              </div>
              <button type="submit" className={button("secondary", "sm", "w-fit")}>
                {t("inbox.bookSave")}
              </button>
            </form>
          ) : null}

          {booking ? (
            <div className="grid gap-3 rounded-xl border border-line p-4">
              <p className="text-small font-semibold text-ink">{t("booking")}</p>
              <BookingSummary booking={booking} locale={locale} />
              {booking.commissionPercent !== null && booking.status === "paid" ? (
                <p className="text-small text-muted">{t("inbox.commission", { percent: booking.commissionPercent })}</p>
              ) : null}
              <div className="flex flex-wrap items-start gap-2">
                {booking.status === "booked" ? (
                  <form action={expertBookingAction.bind(null, "paid")}>
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <input type="hidden" name="requestId" value={request.id} />
                    <button type="submit" className={button("secondary", "sm")}>
                      {t("inbox.markPaid")}
                    </button>
                  </form>
                ) : null}
                {booking.status === "booked" ? (
                  <details className="min-w-0 basis-full">
                    <summary className="cursor-pointer text-small font-semibold text-muted">{t("inbox.move")}</summary>
                    <form action={expertBookingAction.bind(null, "move")} className="mt-3 grid gap-2 sm:grid-cols-2">
                      <input type="hidden" name="bookingId" value={booking.id} />
                      <input type="hidden" name="requestId" value={request.id} />
                      <label className="grid gap-1.5">
                        <span className={FIELD_LABEL}>{t("inbox.newDate")}</span>
                        <input type="date" name="sessionDate" required min={today} className={FIELD} />
                      </label>
                      <label className="grid gap-1.5">
                        <span className={FIELD_LABEL}>{t("reasonLabel")}</span>
                        <input type="text" name="reason" required minLength={5} maxLength={300} className={FIELD} />
                      </label>
                      <button type="submit" className={button("secondary", "sm", "w-fit")}>
                        {t("inbox.moveSave")}
                      </button>
                    </form>
                  </details>
                ) : null}
                {booking.status === "booked" ? (
                  <details className="min-w-0 basis-full">
                    <summary className="cursor-pointer text-small font-semibold text-muted">{t("inbox.cancel")}</summary>
                    <form action={expertBookingAction.bind(null, "cancel")} className="mt-3 grid gap-2">
                      <input type="hidden" name="bookingId" value={booking.id} />
                      <input type="hidden" name="requestId" value={request.id} />
                      <label className="grid gap-1.5">
                        <span className={FIELD_LABEL}>{t("reasonLabel")}</span>
                        <input type="text" name="reason" required minLength={5} maxLength={300} className={FIELD} />
                      </label>
                      <button type="submit" className={button("danger", "sm", "w-fit")}>
                        {t("inbox.cancelConfirm")}
                      </button>
                    </form>
                  </details>
                ) : null}
                {booking.status === "paid" ? (
                  <details className="min-w-0 basis-full">
                    <summary className="cursor-pointer text-small font-semibold text-muted">{t("inbox.refund")}</summary>
                    <form action={expertBookingAction.bind(null, "refunded")} className="mt-3 grid gap-2">
                      <input type="hidden" name="bookingId" value={booking.id} />
                      <input type="hidden" name="requestId" value={request.id} />
                      <label className="grid gap-1.5">
                        <span className={FIELD_LABEL}>{t("reasonLabel")}</span>
                        <input type="text" name="reason" minLength={5} maxLength={300} className={FIELD} />
                      </label>
                      <button type="submit" className={button("secondary", "sm", "w-fit")}>
                        {t("inbox.refundConfirm")}
                      </button>
                    </form>
                  </details>
                ) : null}
              </div>
              {booking.feedback ? (
                <div className="border-t border-line pt-3">
                  <p className="text-small font-semibold text-ink">{t("inbox.feedbackTitle")}</p>
                  {booking.feedback.hidden ? (
                    <p className="mt-1 text-small text-muted">{t("inbox.feedbackHidden")}</p>
                  ) : (
                    <>
                      <p className="mt-1 whitespace-pre-line text-body text-ink-soft">
                        <UserText text={booking.feedback.body} />
                      </p>
                      <p className="mt-1 text-small text-muted">
                        {formatDay(booking.feedback.createdAt, locale)} ·{" "}
                        <Link href={reportHref("rueckmeldung", booking.feedback.id, back)} className="font-semibold underline underline-offset-4">
                          {tReport("link")}
                        </Link>
                      </p>
                    </>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
