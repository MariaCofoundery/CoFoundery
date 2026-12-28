import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Accent } from "@/components/site/Accent";
import { SiteShell } from "@/components/site/SiteShell";
import s from "@/components/site/site.module.css";
import { getKnowledgePageContent } from "@/data/knowledgePage";
import { BRAND_NAME } from "@/features/brand";
import { blogImageUrl, listPublishedBlogPosts } from "@/features/blog/blogData";
import { blogCopy } from "@/features/blog/blogModel";
import { subscribePublicNewsletterAction } from "@/features/newsletter/publicNewsletterActions";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { DEFAULT_OG_IMAGE } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const c = getKnowledgePageContent(locale);
  return {
    title: c.seoTitle, description: c.seoDescription,
    applicationName: BRAND_NAME,
    alternates: { canonical: "/wissen" },
    openGraph: { title: c.seoTitle, description: c.seoDescription, type: "website", url: "/wissen", siteName: BRAND_NAME, locale: locale === "en" ? "en_US" : "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: c.seoTitle, description: c.seoDescription, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * Wissen (28.12.2026): die drei neuesten echten Blogbeitraege in der eingestellten Sprache, der Podcast, die
 * Newsletter-Anmeldung (dieselbe wie im Blog: ohne Konto, Bestaetigungsmail, verstecktes Feld gegen Programme),
 * Abschluss. Keine Cookies, keine Skripte von Dritten.
 */
export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ nl?: string }> }) {
  const [locale, query, catalog] = await Promise.all([getRequestLocale(), searchParams, getPublicCatalog()]);
  const language = locale === "en" ? "en" : "de";
  const c = getKnowledgePageContent(locale);
  const copy = blogCopy(language);
  const posts = (await listPublishedBlogPosts(language)).slice(0, 3);
  const status = query.nl && query.nl in copy.newsletterStatus ? (query.nl as keyof typeof copy.newsletterStatus) : null;

  return (
    <SiteShell stage={0.2}>
      {/* Buehne */}
      <section className={`${s.hero} ${s.heroSub}`} data-stage aria-labelledby="kn-title">
        <div className={s.wrap}>
          <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}><i />{c.hero.label}</p>
          <h1 id="kn-title" className={`${s.h1} ${s.h1Long}`}>
            <span className={s.line}><span>{c.hero.title[0]}</span></span>
            <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{c.hero.title[1]}</em></span></span>
          </h1>
          <div className={s.heroRow}>
            <p className={`${s.heroSubText} ${s.fadeIn}`}>{c.hero.sub}</p>
            <div className={`${s.cta} ${s.fadeIn}`} style={{ "--d": ".55s" } as React.CSSProperties}>
              <div className={s.ctaBtns}>
                <a href="#newsletter" className={`${s.btn} ${s.btnLight}`} data-mag>{c.hero.primary} <span className={s.arr}>→</span></a>
                <a href="#blog" className={`${s.btn} ${s.btnGhost}`} data-mag>{c.hero.secondary}</a>
              </div>
              <span className={s.trust}>{c.hero.trust}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Blog: die neuesten echten Beitraege */}
      <section id="blog" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="kn-blog">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="kn-blog" className={s.big} data-r><Accent text={c.blog.title} accent={c.blog.accent} /></h2>
            <p className={s.lead} data-r>{c.blog.lead}</p>
          </div>
          {posts.length ? (
            <ul className={s.grid3} style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {posts.map((post) => (
                <li key={post.slug}>
                  <Link href={`/blog/${post.slug}`} className={`${s.card} ${s.post}`} data-glow data-r>
                    <span className={s.postArt}>
                      {post.coverPath ? (
                        // Bilder aus dem Blog-Speicher, wie in der Blogliste (kein next/image fuer fremde Speicher-URLs).
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={blogImageUrl(post.coverPath)} alt="" loading="lazy" decoding="async" />
                      ) : null}
                    </span>
                    <span className={s.muted}>{[post.categoryName, `${post.minutes} ${copy.minutes}`].filter(Boolean).join(" · ")}</span>
                    <h3 className={s.cardTitle}>{post.title}</h3>
                    {post.excerpt ? <p className={s.cardText}>{post.excerpt}</p> : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.note} data-r>{c.blog.empty}</p>
          )}
          <Link href="/blog" className={s.link}>{c.blog.all} <span className={s.arr}>→</span></Link>
        </div>
      </section>

      {/* Podcast */}
      <section id="podcast" className={`${s.dk} ${s.pad}`} aria-labelledby="kn-podcast">
        <div className={`${s.wrap} ${s.split}`} style={{ alignItems: "center" }}>
          <div className={s.cover} data-r><Image src="/brand/founder-friction.jpg" alt={c.podcast.coverAlt} fill sizes="(min-width: 980px) 40vw, 90vw" /></div>
          <div>
            <p className={s.kick} data-r>{c.podcast.label}</p>
            <h2 id="kn-podcast" className={s.big} data-r><Accent text={c.podcast.title} accent={c.podcast.accent} /></h2>
            <p className={s.tx} style={{ fontSize: 19 }} data-r>{c.podcast.text}</p>
            <p className={s.fine} data-r>{c.podcast.soon}</p>
          </div>
        </div>
      </section>

      {/* Newsletter: Anmeldung ohne Konto, mit Bestaetigungsmail */}
      <section id="newsletter" className={`${s.dk2} ${s.pad}`} aria-labelledby="kn-newsletter">
        <div className={`${s.wrap} ${s.split}`}>
          <div>
            <p className={s.kick} data-r>{c.newsletter.label}</p>
            <h2 id="kn-newsletter" className={s.big} data-r><Accent text={c.newsletter.title} accent={c.newsletter.accent} /></h2>
            <p className={s.tx} style={{ fontSize: 19 }} data-r>{c.newsletter.text}</p>
          </div>
          <div className={s.form} style={{ alignSelf: "center" }} data-r>
            {status ? <p role="status" tabIndex={-1} className={status === "sent" ? s.ok : s.alert}>{copy.newsletterStatus[status]}</p> : null}
            {status === "sent" ? null : (
              <form action={subscribePublicNewsletterAction} className={s.form} style={{ padding: 0, background: "none", boxShadow: "none" }} data-public-newsletter>
                <input type="hidden" name="return_to" value="/wissen" />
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

      {/* Abschluss */}
      <section className={s.final} data-stage aria-labelledby="kn-closing">
        <div className={s.wrap}>
          <h2 id="kn-closing" className={s.finalTitle} data-r>{c.final.title[0]} <em className={s.serif}>{c.final.title[1]}</em></h2>
          <p className={s.finalText} data-r>{c.final.text}</p>
          <div className={s.finalBtns} data-r>
            <Link href="/start" className={`${s.btn} ${s.btnLight}`} data-mag>{c.final.primary} <span className={s.arr}>→</span></Link>
            {catalog.open ? (
              <Link href={PUBLIC_BASE} className={`${s.btn} ${s.btnGhost}`} data-mag>{c.final.workshops}</Link>
            ) : (
              <Link href="/fuer-gruendende" className={`${s.btn} ${s.btnGhost}`} data-mag>{c.final.founders}</Link>
            )}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
