import Link from "next/link";
import { Accent } from "@/components/site/Accent";
import { SiteShell } from "@/components/site/SiteShell";
import s from "@/components/site/site.module.css";
import { getKnowledgePageContent } from "@/data/knowledgePage";
import b from "@/features/blog/blog.module.css";
import { BlogNewsletterSection } from "@/features/blog/BlogNewsletterSection";
import { blogImageUrl, type BlogCategoryEntry, type BlogListEntry } from "@/features/blog/blogData";
import { blogCopy, blogTone, type BlogLanguage } from "@/features/blog/blogModel";

export function BlogMeta({ post, language }: { post: Pick<BlogListEntry, "authorName" | "postDate" | "minutes">; language: BlogLanguage }) {
  const copy = blogCopy(language);
  const date = new Intl.DateTimeFormat(copy.locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${post.postDate}T00:00:00Z`));
  return <p className={b.meta}>{copy.by} {post.authorName} · <time dateTime={post.postDate}>{date}</time> · {post.minutes} {copy.minutes}</p>;
}

function Art({ post, eager, small }: { post: BlogListEntry; eager?: boolean; small?: boolean }) {
  return (
    <div className={small ? `${b.art} ${b.cardArt}` : b.art}>
      {post.coverPath ? (
        // Bilder aus dem Blog-Speicher (kein next/image fuer fremde Speicher-URLs).
        // eslint-disable-next-line @next/next/no-img-element
        <img src={blogImageUrl(post.coverPath)} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
      ) : null}
    </div>
  );
}

/** Eine Beitragskarte: die ganze Karte ist der Link, die Kategorie steht als Marke darin. */
export function BlogPostCard({ post, language, tone }: { post: BlogListEntry; language: BlogLanguage; tone: string }) {
  return (
    <Link href={`/blog/${post.slug}`} className={`${s.card} ${s.post} ${b.lift} ${b.tone}`} data-tone={tone} data-glow data-r>
      <Art post={post} small />
      {post.categoryName ? <span className={b.label}>{post.categoryName}</span> : null}
      <h3 className={b.postTitle}>{post.title}</h3>
      {post.excerpt ? <p className={s.cardText}>{post.excerpt}</p> : null}
      <BlogMeta post={post} language={language} />
    </Link>
  );
}

/**
 * Uebersicht und Kategorie-Seite im Signature-Erscheinungsbild: Buehne, Filter nach Kategorie, neuester Beitrag gross,
 * die uebrigen im Raster, Themenkarten mit Beschreibung (und Mia), Newsletter. Impressum und Datenschutz stehen im Fuss
 * von SiteShell.
 */
export function BlogListView({ language, posts, categories, counts, activeSlug, otherLanguageLink, empty, newsletterStatus }: {
  language: BlogLanguage; posts: BlogListEntry[]; categories: BlogCategoryEntry[]; counts: Record<string, number>; activeSlug: string | null;
  otherLanguageLink: { href: string; label: string; lang: BlogLanguage } | null; empty: string; newsletterStatus: string | null;
}) {
  const copy = blogCopy(language);
  const knowledge = getKnowledgePageContent(language);
  const suffix = language === "en" ? "?lang=en" : "";
  const toneOf = blogTone;
  const active = categories.find((c) => c.slug === activeSlug) ?? null;
  const [first, ...rest] = posts;
  return (
    <SiteShell stage={0.15} lang={language}>
      <section className={`${s.hero} ${s.heroSub} ${b.hero}`} data-stage aria-labelledby="blog-title">
        <div className={s.wrap}>
          <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}>
            <i />
            <Link href="/wissen">{copy.knowledge}</Link>
            <span aria-hidden="true">›</span>
            {active ? <Link href={`/blog${suffix}`}>{copy.name}</Link> : <span>{copy.name}</span>}
          </p>
          <h1 id="blog-title" className={`${s.h1} ${s.h1Long}`}>
            {active ? (
              <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{active.name}</em></span></span>
            ) : (
              <>
                <span className={s.line}><span>{copy.heroTitle[0]}</span></span>
                <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{copy.heroTitle[1]}</em></span></span>
              </>
            )}
          </h1>
          <div className={s.heroRow}>
            <p className={`${s.heroSubText} ${s.fadeIn}`}>{active ? active.description || copy.intro : copy.intro}</p>
            <div className={`${s.cta} ${s.fadeIn}`} style={{ "--d": ".55s" } as React.CSSProperties}>
              <div className={s.ctaBtns}>
                <a href="#beitraege" className={`${s.btn} ${s.btnLight}`} data-mag>{copy.toPosts} <span className={s.arr}>→</span></a>
                <a href="#newsletter" className={`${s.btn} ${s.btnGhost}`} data-mag>{copy.toNewsletter}</a>
              </div>
              <p className={b.heroLinks} style={{ margin: 0 }}>
                {otherLanguageLink ? <Link href={otherLanguageLink.href} hrefLang={otherLanguageLink.lang} lang={otherLanguageLink.lang}>{otherLanguageLink.label}</Link> : null}
                <a href="/blog/feed.xml">{copy.feed}</a>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="beitraege" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="blog-posts">
        <div className={s.wrap}>
          <h2 id="blog-posts" className={b.srOnly}>{active ? active.name : copy.postsHeading}</h2>
          {categories.length > 0 ? (
            <nav aria-label={copy.categories}>
              <ul className={b.filter}>
                <li><Link href={`/blog${suffix}#beitraege`} aria-current={active ? undefined : "page"}>{copy.all}</Link></li>
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/blog/kategorie/${c.slug}${suffix}`} className={b.tone} data-tone={toneOf(c.slug)} aria-current={activeSlug === c.slug ? "page" : undefined}>{c.name}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}

          {first ? (
            <>
              <Link href={`/blog/${first.slug}`} className={`${b.feature} ${b.tone}`} data-tone={toneOf(first.categorySlug)} data-r>
                <Art post={first} eager />
                <div className={b.featureText}>
                  {first.categoryName ? <span className={b.label}>{first.categoryName}</span> : null}
                  <h3 className={b.featureTitle}>{first.title}</h3>
                  {first.excerpt ? <p className={b.excerpt}>{first.excerpt}</p> : null}
                  <BlogMeta post={first} language={language} />
                </div>
              </Link>
              {rest.length > 0 ? (
                <ul className={b.postGrid}>
                  {rest.map((post) => <li key={post.slug}><BlogPostCard post={post} language={language} tone={toneOf(post.categorySlug)} /></li>)}
                </ul>
              ) : null}
            </>
          ) : (
            <div className={b.empty} data-r>
              <p>{active ? empty : knowledge.blog.empty}</p>
              <a href="#newsletter">{copy.toNewsletter} <span className={s.arr}>→</span></a>
            </div>
          )}

          {categories.length > 0 ? (
            <>
              <div className={b.topicsHead}>
                <div>
                  <p className={s.kick} data-r>{copy.categories}</p>
                  <h2 className={s.big} data-r><Accent text={copy.topicsTitle} accent={copy.topicsAccent} /></h2>
                  <p className={s.lead} style={{ marginTop: 22 }} data-r>{copy.topicsLead}</p>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/mia.png" alt={copy.miaAlt} width={203} height={286} className={b.mia} />
              </div>
              <ul className={b.topics}>
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/blog/kategorie/${c.slug}${suffix}`} className={`${b.topic} ${b.tone}`} data-tone={toneOf(c.slug)} aria-current={activeSlug === c.slug ? "page" : undefined} data-r>
                      <h3 className={b.topicName}>{c.name}</h3>
                      {c.description ? <p className={b.topicText}>{c.description}</p> : null}
                      <span className={b.topicCount}>{copy.topicPosts(counts[c.slug] ?? 0)} <span className={s.arr}>→</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </section>

      <BlogNewsletterSection language={language} returnTo="/blog" status={newsletterStatus} />
    </SiteShell>
  );
}

/** Anzahl veroeffentlichter Beitraege je Kategorie. */
export function countByCategory(posts: BlogListEntry[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const post of posts) if (post.categorySlug) counts[post.categorySlug] = (counts[post.categorySlug] ?? 0) + 1;
  return counts;
}
