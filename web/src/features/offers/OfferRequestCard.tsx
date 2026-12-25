import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { withdrawOfferRequestAction } from "@/features/offers/offerActions";
import { isOpenRequest, type MyOfferRequest, type OfferRequestStatus } from "@/features/offers/offerModel";
import { button, CARD, chip, type Tone } from "@/features/ui/design";

const TONE: Record<OfferRequestStatus, Tone> = { open: "wait", in_contact: "action", agreed: "ok", declined: "neutral", withdrawn: "neutral", closed: "neutral" };

function berlinDay(value: string, locale: string) {
  return value ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(value)) : "";
}

/** Eine eigene Anfrage an ein Angebot von Made2Found: Stand, eigener Text, Antwort des Teams. Nie dessen Notiz. */
export async function OfferRequestCard({ request, locale }: { request: MyOfferRequest; locale: string }) {
  const t = await getTranslations("advisor.offers");
  const forName = request.forKind === "team" ? request.teamName : request.forKind === "program" ? request.orgName : null;
  return (
    <article id={`angebot-${request.id}`} className={`${CARD} scroll-mt-24 [overflow-wrap:anywhere]`} data-offer-request>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-heading font-semibold text-ink">
          {request.offerPublished ? (
            <Link href={`/unterstuetzung/angebote/${request.offerSlug}`} className="underline-offset-4 hover:underline">
              {request.title}
            </Link>
          ) : (
            request.title
          )}
        </p>
        <span className={chip(TONE[request.status])}>{t(`mine.status.${request.status}`)}</span>
      </div>
      <p className="mt-1 text-small text-muted">
        {[request.forKind === "self" ? t("mine.for.self") : forName ? t(`mine.for.${request.forKind}`, { name: forName }) : null, t("mine.sentOn", { date: berlinDay(request.createdAt, locale) })]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <p className="mt-3 whitespace-pre-line text-body text-ink-soft">{request.message}</p>
      {request.reply ? (
        <div className="mt-4 rounded-card bg-action-soft px-4 py-3">
          <p className="text-small font-semibold text-ink">{t("mine.replyTitle")}</p>
          <p className="mt-1 whitespace-pre-line text-body text-ink">{request.reply}</p>
        </div>
      ) : null}
      {isOpenRequest(request.status) ? (
        <form action={withdrawOfferRequestAction} className="mt-4">
          <input type="hidden" name="requestId" value={request.id} />
          <button type="submit" className={button("quiet", "sm")}>
            {t("mine.withdraw")}
          </button>
        </form>
      ) : null}
    </article>
  );
}
