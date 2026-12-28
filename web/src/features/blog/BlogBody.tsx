import s from "@/components/site/site.module.css";
import b from "@/features/blog/blog.module.css";
import { blogButtonHref, blogCopy, type BlogBlock, type BlogLanguage } from "@/features/blog/blogModel";
import { parseInline, parseRich, type Inline } from "@/features/blog/blogMarkup";
import { blogImageUrl } from "@/features/blog/blogData";
import { subscribePublicNewsletterAction } from "@/features/newsletter/publicNewsletterActions";

/**
 * Der Inhalt eines Beitrags - gebaut aus Daten (React-Elemente), nie aus HTML-Text. Links nur auf https oder auf diese App.
 * Gestaltet als helle Lesespalte im Signature-Erscheinungsbild (blog.module.css), muss also in einem .site-Rahmen stehen.
 */
function InlineView({ items }: { items: Inline[] }) {
  return <>{items.map((item, index) => {
    if (item.kind === "strong") return <strong key={index}>{item.text}</strong>;
    if (item.kind === "em") return <em key={index}>{item.text}</em>;
    if (item.kind === "link") return <a key={index} href={item.href} rel="noopener noreferrer">{item.text}</a>;
    return <span key={index}>{item.text}</span>;
  })}</>;
}

export function BlogBody({ blocks, appOrigin, language = "de", returnTo = "/blog", newsletterStatus = null }: { blocks: BlogBlock[]; appOrigin: string; language?: BlogLanguage; returnTo?: string; newsletterStatus?: string | null }) {
  const copy = blogCopy(language);
  return (
    <div className={b.body}>
      {blocks.map((block) => {
        if (block.type === "text") {
          return <div key={block.id}>{parseRich(block.text).map((part, index) => {
            if (part.kind === "heading") {
              const Tag = `h${part.level}` as "h2" | "h3" | "h4";
              return <Tag key={index}><InlineView items={part.inline} /></Tag>;
            }
            if (part.kind === "list") return <ul key={index}>{part.items.map((item, i) => <li key={i}><InlineView items={item} /></li>)}</ul>;
            return <p key={index}><InlineView items={part.inline} /></p>;
          })}</div>;
        }
        if (block.type === "quote") {
          return (
            <figure key={block.id} className={b.quote}>
              <blockquote><InlineView items={parseInline(block.text)} /></blockquote>
              {block.by ? <figcaption>{block.by}</figcaption> : null}
            </figure>
          );
        }
        if (block.type === "image") {
          if (!block.path || !block.alt.trim()) return null;
          return (
            <figure key={block.id} className={b.figure}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={blogImageUrl(block.path)} alt={block.alt} loading="lazy" decoding="async" />
            </figure>
          );
        }
        if (block.type === "newsletter") {
          // Anmeldung nur mit E-Mail, ohne Konto (eigene Liste, Double-Opt-in). Der Blog setzt weder Cookies noch Skripte; das Formular schickt
          // nur die Adresse (und ein verstecktes Feld gegen Programme) an eine Server-Aktion.
          const status = newsletterStatus && newsletterStatus in copy.newsletterStatus ? (newsletterStatus as keyof typeof copy.newsletterStatus) : null;
          return (
            <aside key={block.id} id="newsletter" aria-labelledby={`nl-${block.id}`} className={b.box}>
              <h2 id={`nl-${block.id}`}>{copy.newsletterTitle}</h2>
              <p>{copy.newsletterText}</p>
              {status ? <p role="status" className={status === "sent" ? s.ok : s.alert} style={{ marginTop: 16 }}>{copy.newsletterStatus[status]}</p> : null}
              {status === "sent" ? null : (
                <form action={subscribePublicNewsletterAction}>
                  <input type="hidden" name="return_to" value={returnTo} />
                  <input type="hidden" name="language" value={language} />
                  <label className={s.trap} aria-hidden="true">Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
                  <label className={s.field}>{copy.newsletterEmail}<input type="email" name="email" required autoComplete="email" maxLength={254} /></label>
                  <button type="submit" className={`${s.btn} ${s.btnLight}`} style={{ alignSelf: "flex-start" }}>{copy.newsletterButton} <span className={s.arr}>→</span></button>
                </form>
              )}
              <p className={b.fine}>{copy.newsletterNote} <a href="/datenschutz">{copy.newsletterPrivacy}</a>.</p>
            </aside>
          );
        }
        const href = blogButtonHref(block.href, appOrigin);
        if (!href || !block.label.trim()) return null;
        return (
          <p key={block.id} className={b.cta}>
            <a href={href} className={`${s.btn} ${b.ctaBtn}`}>{block.label} <span className={s.arr}>→</span></a>
          </p>
        );
      })}
    </div>
  );
}
