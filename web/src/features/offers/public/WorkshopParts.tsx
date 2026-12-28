import s from "@/components/site/site.module.css";
import { psychologyPage as c } from "@/data/psychologyPage";
import { formatPriceFrom, type PublicFormat } from "@/features/offers/publicOfferModel";
import { PublicRequestForm } from "@/features/offers/public/PublicRequestForm";

/**
 * Gemeinsame Teile der Workshop-Seiten im Erscheinungsbild der oeffentlichen Seiten (28.12.2026).
 * Preise: Die Ab-Preise aus dem Admin sind Endpreise pro Gruendungsteam, inklusive Umsatzsteuer.
 */
export function PriceCards({ formats, cta }: { formats: readonly PublicFormat[]; cta?: string }) {
  return (
    <>
      <div className={s.grid3}>
        {formats.map((format) => {
          const price = formatPriceFrom(format.priceFromCents);
          return (
            <div key={format.key} className={`${s.card} ${s.priceCard} ${format.highlighted ? s.cardDark : ""}`} data-public-format={format.key} data-glow data-r>
              {format.highlighted ? <span className={s.badge}>{c.formats.highlighted}</span> : null}
              <span className={s.muted}>{format.durationNote}</span>
              <h3 className={s.cardTitle}>{format.title}</h3>
              <div className={s.amt}>{price ?? c.formats.onRequest}</div>
              {price ? <span className={s.amtNote}>{c.formats.vat}</span> : null}
              {format.details.length ? <ul className={s.ticks}>{format.details.map((d) => <li key={d}>{d}</li>)}</ul> : null}
              {format.highlighted && cta ? <a href="#anfrage" className={`${s.btn} ${s.btnLight}`} style={{ marginTop: 18, alignSelf: "flex-start" }}>{cta}</a> : null}
            </div>
          );
        })}
      </div>
      <Pilot />
    </>
  );
}

/** Pilotpreis, nur solange der Schalter in psychologyPage an ist. */
function Pilot() {
  return c.pilot.on ? (
    <div className={s.pilot} data-r>
      <span className={`${s.tag} ${s.tagV}`}>{c.pilot.label}</span>
      <b>{c.pilot.title}</b>
      <p>{c.pilot.text}</p>
    </div>
  ) : null;
}

/** Die drei Formate als eine ruhige Leiste, fuer die Seite eines einzelnen Workshops (28.12.2026). */
export function PriceBar({ formats }: { formats: readonly PublicFormat[] }) {
  return (
    <>
      <div className={s.priceBar} data-r>
        {formats.map((format) => {
          const price = formatPriceFrom(format.priceFromCents);
          return (
            <div key={format.key} className={`${s.priceCell} ${format.highlighted ? s.priceCellHi : ""}`} data-public-format={format.key}>
              {format.highlighted ? <span className={s.badge}>{c.formats.highlighted}</span> : null}
              <span className={s.priceName}>{format.title}</span>
              <span className={s.muted}>{format.durationNote}</span>
              <span className={s.priceAmt}>{price ?? c.formats.onRequest}</span>
              {price ? <span className={s.amtNote}>{c.formats.vat}</span> : null}
            </div>
          );
        })}
      </div>
      <Pilot />
    </>
  );
}

/** Anfrage ohne Konto, unten auf jeder Workshop-Seite. */
export function RequestSection({ id, title, accent, back, topics, offerId, sent, error }: {
  id: string;
  title: string;
  accent?: string;
  back: string;
  topics?: ReadonlyArray<{ id: string; title: string }>;
  offerId?: string;
  sent: boolean;
  error: string | null;
}) {
  return (
    <section id="anfrage" className={`${s.dk2} ${s.pad}`} aria-labelledby={id}>
      <div className={`${s.wrap} ${s.split}`}>
        <div>
          <p className={s.kick} data-r>{c.request.label}</p>
          <h2 id={id} className={s.big} data-r>{title}{accent ? <> <em className={s.serif}>{accent}</em></> : null}</h2>
          <p className={s.lead} style={{ marginTop: 26 }} data-r>{c.request.text}</p>
          <ul className={s.promise} data-r>{c.request.promises.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
        <PublicRequestForm back={back} topics={topics} offerId={offerId} sent={sent} error={error} />
      </div>
    </section>
  );
}
