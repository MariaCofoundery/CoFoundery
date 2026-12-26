import Link from "next/link";
import ps from "@/components/marketing/psychology.module.css";
import { psychologyPage } from "@/data/psychologyPage";
import { submitPublicOfferRequestAction } from "@/features/offers/publicOfferActions";
import { ScrollToRequest } from "@/features/offers/public/ScrollToRequest";
import { PUBLIC_FOR, PUBLIC_REQUEST_ERRORS, PUBLIC_REQUEST_LIMITS, type PublicRequestError } from "@/features/offers/publicOfferModel";

type Topic = { id: string; title: string };

/**
 * Anfrage ohne Konto. Ein normales Formular (geht auch ohne JavaScript), ein unsichtbares Feld gegen Programme,
 * die Zeit des Seitenaufbaus fuer die Mindestzeit. Nach dem Absenden kommt man an dieselbe Stelle zurueck.
 */
export function PublicRequestForm({ back, topics, offerId, sent, error }: { back: string; topics?: readonly Topic[]; offerId?: string; sent: boolean; error: string | null }) {
  const c = psychologyPage.request;
  const errorKey = PUBLIC_REQUEST_ERRORS.includes(error as PublicRequestError) ? (error as PublicRequestError) : null;
  return (
    <form action={submitPublicOfferRequestAction} className={`${ps.card} ${ps.form}`} data-public-offer-request>
      {sent ? <p role="status" tabIndex={-1} className={ps.ok}>{c.sent}</p> : null}
      {errorKey ? <p role="alert" tabIndex={-1} className={ps.alert}>{c.errors[errorKey]}</p> : null}
      {sent || errorKey ? <ScrollToRequest /> : null}
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="t" value={String(Date.now())} />
      <label className={ps.trap} aria-hidden="true">{c.honeypot}<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      <div className={ps.two}>
        <label className={ps.field}>{c.name}<input type="text" name="name" required minLength={2} maxLength={PUBLIC_REQUEST_LIMITS.name} autoComplete="name" /></label>
        <label className={ps.field}>{c.email}<input type="email" name="email" required maxLength={PUBLIC_REQUEST_LIMITS.email} autoComplete="email" /></label>
      </div>
      <fieldset className={ps.choices}>
        <legend>{c.forLegend}</legend>
        {PUBLIC_FOR.map((value, index) => (
          <label key={value} className={ps.choice}><input type="radio" name="for" value={value} defaultChecked={index === 0} required /> {c.for[value]}</label>
        ))}
      </fieldset>
      <label className={ps.field}>
        <span>{c.organization} <span className={ps.optional}>{c.optional}</span></span>
        <input type="text" name="organization" maxLength={PUBLIC_REQUEST_LIMITS.organization} autoComplete="organization" />
      </label>
      {offerId ? <input type="hidden" name="offer" value={offerId} /> : topics && topics.length ? (
        <label className={ps.field}>
          <span>{c.topic} <span className={ps.optional}>{c.optional}</span></span>
          <select name="offer" defaultValue="">
            <option value="">{c.topicNone}</option>
            {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
          </select>
        </label>
      ) : null}
      <label className={ps.field}>
        {c.message}
        <textarea name="message" rows={4} required minLength={PUBLIC_REQUEST_LIMITS.messageMin} maxLength={PUBLIC_REQUEST_LIMITS.messageMax} placeholder={c.messageHint} />
      </label>
      <label className={ps.check}>
        <input type="checkbox" name="privacy" required />
        <span>{c.privacyBefore}<Link href="/datenschutz">{c.privacyLink}</Link>{c.privacyAfter}</span>
      </label>
      <button type="submit" className={`${ps.btn} ${ps.btnDark}`}>{c.submit}</button>
      <p className={ps.fine} style={{ textAlign: "center", marginTop: 0 }}>{c.fine}</p>
    </form>
  );
}
