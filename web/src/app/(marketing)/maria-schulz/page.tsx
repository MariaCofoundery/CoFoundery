import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { HomepageNav } from "@/components/marketing/HomepageNav";
import { LandingEffects } from "@/components/marketing/LandingEffects";
import author from "@/components/marketing/author.module.css";
import styles from "@/components/marketing/homepage.module.css";
import land from "@/components/marketing/landing.module.css";
import { getAuthorPageContent } from "@/data/authorPage";
import { getHomepageContent } from "@/data/homepage";
import { BRAND_NAME } from "@/features/brand";
import { JsonLd } from "@/features/seo/JsonLd";
import { AUTHOR_PATH, DEFAULT_OG_IMAGE, founderId, pageGraph } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const c = getAuthorPageContent(locale);
  return {
    title: c.seoTitle,
    description: c.seoDescription,
    applicationName: BRAND_NAME,
    alternates: { canonical: AUTHOR_PATH },
    openGraph: {
      title: c.seoTitle, description: c.seoDescription, type: "profile", url: AUTHOR_PATH, siteName: BRAND_NAME,
      locale: locale === "en" ? "en_US" : "de_DE",
      images: [{ url: "/brand/maria.jpg", width: 720, height: 720, alt: c.hero.photoAlt }, DEFAULT_OG_IMAGE],
    },
    twitter: { card: "summary", title: c.seoTitle, description: c.seoDescription, images: ["/brand/maria.jpg"] },
  };
}

/**
 * Autorinnen-Seite (SEO/GEO, 26.12.2026): wer hinter Made2Found und den Blogbeitraegen steht. Oeffentlich, ohne
 * Anmeldung, indexierbar. Texte aus Marias Willkommensbrief und ihrer Ueber-mich-Seite (src/data/authorPage.ts) -
 * ihre Stimme, nur mit ihrem Okay aendern. Strukturierte Daten: ProfilePage mit derselben Person wie auf der Startseite.
 */
export default async function AuthorPage() {
  const locale = await getRequestLocale();
  const c = getAuthorPageContent(locale);
  const home = getHomepageContent(locale);
  const origin = getPublicAppOrigin();
  const primary = `${land.btn} ${land.btnLg} ${land.btnPrimary}`;
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#inhalt">{home.skip}</a>
      <HomepageNav />
      <main id="inhalt" tabIndex={-1}>
        <div className={land.land}>
          {/* Kopf: Foto und Begruessung */}
          <section className={`${land.wrap} ${author.hero}`} aria-labelledby="author-title">
            <div className={land.founderBox}>
              <div className={land.photo} data-rv>
                <Image src="/brand/maria.jpg" alt={c.hero.photoAlt} width={720} height={720} priority sizes="(min-width: 900px) 420px, 90vw" />
              </div>
              <div className={land.founderText}>
                <p className={land.label}>{c.hero.label}</p>
                <h1 id="author-title">{c.hero.title}</h1>
                <p className={author.lead}>{c.hero.lead}</p>
                <ul className={author.facts}>{c.hero.facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>
              </div>
            </div>
          </section>

          {/* Warum es Made2Found gibt - aus dem Willkommensbrief */}
          <section className={`${land.wrap} ${land.section}`} aria-labelledby="author-story">
            <div className={land.overHead}>
              <p className={land.label} data-rv>{c.story.label}</p>
              <h2 id="author-story" data-rv>{c.story.title}</h2>
            </div>
            <div className={author.storyGrid}>
              <div className={author.storyText}>{c.story.paragraphs.map((text) => <p key={text} data-rv>{text}</p>)}</div>
              <blockquote className={author.quote} data-rv>
                {c.story.quote}
                <cite>Maria Schulz</cite>
              </blockquote>
            </div>
          </section>

          {/* Wie ich arbeite */}
          <section className={`${land.wrap} ${land.section}`} aria-labelledby="author-work">
            <div className={land.overHead}>
              <p className={land.label} data-rv>{c.work.label}</p>
              <h2 id="author-work" data-rv>{c.work.title}</h2>
            </div>
            <div className={author.storyText}>
              {c.work.paragraphs.map((text) => <p key={text} data-rv>{text}</p>)}
              <p className={author.boundary} data-rv>{c.work.boundary}</p>
            </div>
          </section>

          {/* Was ich mitbringe */}
          <section className={`${land.wrap} ${land.section}`} aria-labelledby="author-skills">
            <div className={land.overHead}>
              <p className={land.label} data-rv>{c.skills.label}</p>
              <h2 id="author-skills" data-rv>{c.skills.title}</h2>
            </div>
            <ul className={land.checks}>{c.skills.items.map((item) => <li key={item} data-rv>{item}</li>)}</ul>
          </section>

          {/* Persoenliches */}
          <section className={`${land.wrap} ${land.section}`} aria-labelledby="author-personal">
            <div className={land.overHead}>
              <p className={land.label} data-rv>{c.personal.label}</p>
              <h2 id="author-personal" data-rv>{c.personal.title}</h2>
            </div>
            <ul className={author.cards}>{c.personal.items.map((item) => <li key={item} data-rv>{item}</li>)}</ul>
          </section>

          {/* Podcast */}
          <section className={`${land.wrap} ${land.section}`} aria-labelledby="author-podcast">
            <div className={author.podcast} data-rv>
              <Image src="/brand/founder-friction.jpg" alt={c.podcast.coverAlt} width={320} height={320} sizes="160px" />
              <div>
                <p className={land.label}>{c.podcast.label}</p>
                <h2 id="author-podcast">{c.podcast.title}</h2>
                <p className={author.podcastText}>{c.podcast.text}</p>
                <p className={author.soon}>{c.podcast.soon}</p>
              </div>
            </div>
          </section>

          {/* Schluss */}
          <section className={`${land.wrap} ${land.closeSec}`} aria-labelledby="author-closing">
            <div className={land.closeBox}>
              <h2 id="author-closing">{c.closing.title}</h2>
              <p className={author.closeText}>{c.closing.text}</p>
              <div className={land.ctaRow}>
                <Link href="/start" className={primary}>{c.closing.primary}</Link>
                <Link href="/blog" className={`${land.btn} ${land.btnLg} ${land.btnGhost}`}>{c.closing.secondary}</Link>
              </div>
              <p className={author.closeSig}>{c.closing.sig}</p>
            </div>
          </section>
        </div>
        <JsonLd
          data={pageGraph(origin, locale, [
            { "@type": "ProfilePage", "@id": `${origin}${AUTHOR_PATH}#page`, url: `${origin}${AUTHOR_PATH}`, name: c.seoTitle, inLanguage: locale, mainEntity: { "@id": founderId(origin) } },
          ])}
        />
      </main>
      <footer className={`${styles.container} ${styles.footer}`}>
        <div><Link href="/" className={styles.footerBrand}><BrandLogo className={styles.footerLogo} claim claimClassName={styles.footerClaimText} sizes="208px" /></Link><p>{home.footer}</p><span>© 2026 {BRAND_NAME}</span></div>
        <nav aria-label={home.legal}><Link href="/impressum">{home.legal}</Link><Link href="/datenschutz">{home.privacy}</Link><Link href="/informierte-entscheidungen">{home.stance}</Link><Link href="/netzwerk">{home.network}</Link><Link href="/fuer-advisor">{home.forAdvisors}</Link></nav>
      </footer>
      <LandingEffects />
    </div>
  );
}
