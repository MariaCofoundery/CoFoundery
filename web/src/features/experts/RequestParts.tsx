import { getTranslations } from "next-intl/server";
import { formatEuro } from "@/features/experts/packageFormat";
import { formatDay, type Booking, type ExpertRequest } from "@/features/experts/requestModel";
import { chip, type Tone } from "@/features/ui/design";
import { UserText } from "@/features/ui/UserText";

/** Gemeinsame Bausteine fuer "Meine Anfragen" (Team) und "Anfragen" (Fachperson). Keine Antwortzeiten als Wert. */

const REQUEST_TONE: Record<ExpertRequest["status"], Tone> = { open: "wait", accepted: "ok", declined: "neutral", withdrawn: "neutral", expired: "neutral" };
const BOOKING_TONE: Record<Booking["status"], Tone> = { booked: "action", paid: "ok", cancelled: "neutral", refunded: "neutral" };

export async function RequestStatusChip({ status }: { status: ExpertRequest["status"] }) {
  const t = await getTranslations("advisor.support.status");
  return <span className={chip(REQUEST_TONE[status])}>{t(status)}</span>;
}

export async function RequestSummary({ request, locale }: { request: ExpertRequest; locale: string }) {
  const t = await getTranslations("advisor.support");
  return (
    <dl className="mt-3 grid gap-2 text-small">
      <div className="flex flex-wrap gap-x-2">
        <dt className="font-semibold text-ink">{t("card.what")}</dt>
        <dd className="text-ink-soft">{request.kind === "package" ? request.packageTitle : t("card.office")}</dd>
      </div>
      {request.teamName ? (
        <div className="flex flex-wrap gap-x-2">
          <dt className="font-semibold text-ink">{t("card.team")}</dt>
          <dd className="text-ink-soft">{request.teamName}</dd>
        </div>
      ) : null}
      {request.wantedBy ? (
        <div className="flex flex-wrap gap-x-2">
          <dt className="font-semibold text-ink">{t("card.wantedBy")}</dt>
          <dd className="text-ink-soft">{formatDay(request.wantedBy, locale)}</dd>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-x-2">
        <dt className="font-semibold text-ink">{t("card.sent")}</dt>
        <dd className="text-ink-soft">{formatDay(request.createdAt, locale)}</dd>
      </div>
      {request.message ? (
        <div className="mt-1">
          <dt className="sr-only">{t("card.message")}</dt>
          <dd className="whitespace-pre-line rounded-xl bg-page p-3 text-body text-ink-soft [overflow-wrap:anywhere]">
            <UserText text={request.message} />
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

export async function BookingSummary({ booking, locale }: { booking: Booking; locale: string }) {
  const t = await getTranslations("advisor.support");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-body text-ink-soft">
      <span className={chip(BOOKING_TONE[booking.status])}>{t(`bookingStatus.${booking.status}`)}</span>
      <span>{formatEuro(booking.netCents, locale)} {t("net")}</span>
      <span>· {formatDay(booking.sessionDate, locale)}</span>
      {booking.teamConfirmation ? <span className="text-small text-muted">· {t(`confirmation.${booking.teamConfirmation}`)}</span> : null}
      {booking.changeReason ? <p className="basis-full text-small text-muted">{t("changeReason", { reason: booking.changeReason })}</p> : null}
    </div>
  );
}
