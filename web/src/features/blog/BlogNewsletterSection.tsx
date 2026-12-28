import Link from "next/link";
import { Accent } from "@/components/site/Accent";
import s from "@/components/site/site.module.css";
import { getKnowledgePageContent } from "@/data/knowledgePage";
import { blogCopy, type BlogLanguage } from "@/features/blog/blogModel";
import { subscribePublicNewsletterAction } from "@/features/newsletter/publicNewsletterActions";

/**
 * Newsletter-Abschnitt am Ende der Blogseiten, mit denselben Worten wie auf /wissen. Anmeldung nur mit E-Mail, ohne
 * Konto (eigene Liste, Bestaetigungsmail), verstecktes Feld gegen Programme. Keine Cookies, keine Skripte von Dritten.
 */
export function BlogNewsletterSection({ language, returnTo, status }: { language: BlogLanguage; returnTo: string; status: string | null }) {
  const copy = blogCopy(language);
  const c = getKnowledgePageContent(language).newsletter;
  const shown = status && status in copy.newsletterStatus ? (status as keyof typeof copy.newsletterStatus) : null;
  return (
    <section id="newsletter" className={`${s.dk2} ${s.pad}`} aria-labelledby="blog-newsletter">
      <div className={`${s.wrap} ${s.split}`}>
        <div>
          <p className={s.kick} data-r>{c.label}</p>
          <h2 id="blog-newsletter" className={s.big} data-r><Accent text={c.title} accent={c.accent} /></h2>
          <p className={s.tx} style={{ fontSize: 19 }} data-r>{c.text}</p>
        </div>
        <div className={s.form} style={{ alignSelf: "center" }} data-r>
          {shown ? <p role="status" tabIndex={-1} className={shown === "sent" ? s.ok : s.alert}>{copy.newsletterStatus[shown]}</p> : null}
          {shown === "sent" ? null : (
            <form action={subscribePublicNewsletterAction} className={s.form} style={{ padding: 0, background: "none", boxShadow: "none" }} data-public-newsletter>
              <input type="hidden" name="return_to" value={returnTo} />
              <input type="hidden" name="language" value={language} />
              <label className={s.trap} aria-hidden="true">Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
              <label className={s.field}>{copy.newsletterEmail}<input type="email" name="email" required autoComplete="email" maxLength={254} /></label>
              <button type="submit" className={`${s.btn} ${s.btnLight}`} style={{ alignSelf: "flex-start" }} data-mag>{copy.newsletterButton} <span className={s.arr}>→</span></button>
            </form>
          )}
          <p className={s.fine} style={{ marginTop: 0 }}>{copy.newsletterNote} <Link href="/datenschutz">{copy.newsletterPrivacy}</Link>.</p>
        </div>
      </div>
    </section>
  );
}
