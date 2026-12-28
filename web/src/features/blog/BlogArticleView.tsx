import Link from "next/link";
import s from "@/components/site/site.module.css";
import b from "@/features/blog/blog.module.css";
import { BlogBody } from "@/features/blog/BlogBody";
import { BlogPostCard } from "@/features/blog/BlogListView";
import { blogImageUrl, type BlogListEntry, type BlogTranslation } from "@/features/blog/blogData";
import { blogCopy, LANGUAGE_NAMES, readingMinutes, type BlogPostData } from "@/features/blog/blogModel";
import { AUTHOR_PATH, FOUNDER_NAME } from "@/features/seo/structuredData";

export type BlogArticle = BlogPostData & { categorySlug: string; categoryName: string; translations: BlogTranslation[] };

/** Schreibt Maria, fuehrt ihr Name zur Autorinnen-Seite und ihr Foto steht dabei. */
export function isFounderAuthor(name: string): boolean {
  return name.trim() === FOUNDER_NAME || name.trim() === "Maria";
}

/**
 * Ein Beitrag im Signature-Erscheinungsbild: Kopf auf dem Nachthimmel (Kategorie, Titel, Kurztext, Autorin), das
 * Titelbild ragt in die helle Lesespalte, darunter Autorin, Uebersetzungen und mehr aus der Kategorie.
 * Dieselbe Ansicht fuer die oeffentliche Seite und die Admin-Vorschau - was du in der Vorschau siehst, steht so im Blog.
 */
export function BlogArticleView({ post, tone, appOrigin, more = [], newsletterStatus = null }: {
  post: BlogArticle; tone: string; appOrigin: string; more?: BlogListEntry[]; newsletterStatus?: string | null;
}) {
  const copy = blogCopy(post.language);
  const suffix = post.language === "en" ? "?lang=en" : "";
  const founder = isFounderAuthor(post.authorName);
  const date = post.postDate ? new Intl.DateTimeFormat(copy.locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${post.postDate}T00:00:00Z`)) : "";
  const hasCover = Boolean(post.coverPath);
  return (
    <article className={`${b.tone}`} data-tone={tone}>
      <header className={`${b.articleHero} ${hasCover ? b.articleHeroCover : ""}`} data-stage>
        <div className={b.narrow}>
          <nav aria-label={copy.breadcrumbs} className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".1s", margin: 0 } as React.CSSProperties}>
            <i />
            <Link href={`/blog${suffix}`}>{copy.name}</Link>
            {post.categorySlug ? (<><span aria-hidden="true">›</span><Link href={`/blog/kategorie/${post.categorySlug}${suffix}`}>{post.categoryName}</Link></>) : null}
          </nav>
          {post.categorySlug ? <p className={`${b.label} ${b.onDark}`} style={{ marginTop: 30 }}>{post.categoryName}</p> : null}
          <h1 className={b.articleTitle}>{post.title}</h1>
          {post.excerpt ? <p className={`${b.articleLead} ${s.fadeIn}`}>{post.excerpt}</p> : null}
          <div className={`${b.byline} ${s.fadeIn}`} style={{ "--d": ".5s" } as React.CSSProperties}>
            {founder ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/brand/maria.jpg" alt="" width={44} height={44} className={b.face} />
            ) : <span aria-hidden="true" className={b.initial}>{post.authorName.trim().charAt(0).toUpperCase()}</span>}
            <span>
              {copy.by} {founder ? <Link href={AUTHOR_PATH}>{post.authorName}</Link> : <b>{post.authorName}</b>}
              {date ? <> · <time dateTime={post.postDate}>{date}</time></> : null} · {readingMinutes(post.blocks)} {copy.minutes}
            </span>
          </div>
        </div>
        {hasCover ? (
          <div className={b.coverWrap}>
            <figure className={b.cover}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={blogImageUrl(post.coverPath)} alt={post.coverAlt} decoding="async" />
            </figure>
          </div>
        ) : null}
      </header>

      <div className={`${s.lt} ${b.read} ${hasCover ? b.readCover : ""}`} data-light>
        <div className={b.narrow}>
          <BlogBody blocks={post.blocks} appOrigin={appOrigin} language={post.language} returnTo={`/blog/${post.slug}`} newsletterStatus={newsletterStatus} />

          <aside aria-label={copy.aboutTitle} className={b.author}>
            {founder ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/brand/maria.jpg" alt="" width={72} height={72} />
            ) : <span aria-hidden="true" className={b.initial}>{post.authorName.trim().charAt(0).toUpperCase()}</span>}
            <div>
              <b>{post.authorName}</b>
              {founder ? <><p>{copy.founderRole}</p><Link href={AUTHOR_PATH}>{copy.aboutMore} <span className={s.arr}>→</span></Link></> : null}
            </div>
          </aside>

          {post.translations.length > 0 ? (
            <p className={b.translations}>
              {post.translations.map((t) => (
                <Link key={t.slug} href={`/blog/${t.slug}`} hrefLang={t.language} lang={t.language}>{blogCopy(t.language).readIn} ({LANGUAGE_NAMES[t.language].own})</Link>
              ))}
            </p>
          ) : null}
        </div>

        {more.length > 0 ? (
          <section aria-labelledby="more" className={`${s.wrap} ${b.more}`}>
            <h2 id="more" className={b.moreTitle}>{copy.moreIn} „{post.categoryName}“</h2>
            <ul className={b.postGrid}>
              {more.map((p) => <li key={p.slug}><BlogPostCard post={p} language={post.language} tone={tone} /></li>)}
            </ul>
          </section>
        ) : null}
      </div>
    </article>
  );
}
