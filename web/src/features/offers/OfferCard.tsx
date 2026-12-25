import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { Offer } from "@/features/offers/offerModel";
import { CARD_LINK, chip } from "@/features/ui/design";

/**
 * Eine Karte im Katalog: Nummer, Titel, Schwerpunkt, Kurzbeschreibung, fuer wen und wie. Keine Bewertung, keine
 * Beliebtheit, keine Zahl der Anfragen.
 */
export async function OfferCard({ offer }: { offer: Offer }) {
  const t = await getTranslations("advisor.offers");
  return (
    <Link href={`/unterstuetzung/angebote/${offer.slug}`} className={`${CARD_LINK} flex w-full flex-col [overflow-wrap:anywhere]`} data-offer-card>
      <div className="flex items-baseline gap-3">
        {offer.number !== null ? (
          <span aria-hidden="true" className="shrink-0 text-small font-bold tabular-nums text-action-ink">
            {String(offer.number).padStart(2, "0")}
          </span>
        ) : null}
        <h3 className="text-heading font-semibold text-ink">{offer.title}</h3>
      </div>
      {offer.focus ? <p className="mt-1 text-small font-semibold text-muted">{offer.focus}</p> : null}
      <p className="mt-2 line-clamp-3 text-body text-ink-soft">{offer.summary}</p>
      <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
        {offer.audience.map((audience) => (
          <span key={audience} className={chip("neutral")}>
            {t(`audience.${audience}`)}
          </span>
        ))}
        {offer.formats.map((format) => (
          <span key={format} className={chip("neutral")}>
            {t(`formats.${format}`)}
          </span>
        ))}
      </div>
    </Link>
  );
}
