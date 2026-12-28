import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Accent } from "@/components/site/Accent";
import { SiteShell, Words } from "@/components/site/SiteShell";
import s from "@/components/site/site.module.css";
import { getAuthorPageContent } from "@/data/authorPage";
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

/** Der erste Satz der Kodex-Grenze steht fett, der Rest normal ("Coaching, keine Therapie." + Erklaerung). */
function boundaryParts(text: string): [string, string] {
  const cut = text.indexOf(". ");
  return cut < 0 ? [text, ""] : [text.slice(0, cut + 1), text.slice(cut + 2)];
}

/**
 * Autorinnen-Seite (SEO/GEO, 26.12.2026), seit 28.12.2026 im Erscheinungsbild der oeffentlichen Seiten. Wer hinter
 * Made2Found und den Blogbeitraegen steht. Oeffentlich, indexierbar. Texte aus Marias Willkommensbrief und ihrer
 * Ueber-mich-Seite (src/data/authorPage.ts) - ihre Stimme, nur mit ihrem Okay aendern. Strukturierte Daten:
 * ProfilePage mit derselben Person wie auf der Startseite.
 */
export default async function AuthorPage() {
  const locale = await getRequestLocale();
  const c = getAuthorPageContent(locale);
  const origin = getPublicAppOrigin();
  const heroFirst = c.hero.title.endsWith(c.hero.accent) ? c.hero.title.slice(0, -c.hero.accent.length).trim() : c.hero.title;
  const heroAccent = c.hero.title.endsWith(c.hero.accent) ? c.hero.accent : "";
  const [boundaryLead, boundaryRest] = boundaryParts(c.work.boundary);

  return (
    <SiteShell stage={0}>
      {/* Buehne: Foto und Begruessung */}
      <section className={`${s.hero} ${s.heroSub}`} data-stage aria-labelledby="author-title">
        <div className={`${s.wrap} ${s.heroGrid} ${s.heroPortrait}`}>
          <div>
            <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}><i />{c.hero.label}</p>
            <h1 id="author-title" className={s.h1}>
              <span className={s.line}><span>{heroFirst}</span></span>
              {heroAccent ? <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{heroAccent}</em></span></span> : null}
            </h1>
            <p className={`${s.heroSubText} ${s.fadeIn}`} style={{ marginTop: 34 }}>{c.hero.lead}</p>
            <ul className={`${s.chips} ${s.factChips} ${s.fadeIn}`} style={{ listStyle: "none", padding: 0, "--d": ".55s" } as React.CSSProperties}>
              {c.hero.facts.map((fact) => <li key={fact} className={s.chip}>{fact}</li>)}
            </ul>
          </div>
          <figure className={`${s.photo} ${s.fadeIn}`} style={{ "--d": ".35s" } as React.CSSProperties}>
            <Image src="/brand/maria.jpg" alt={c.hero.photoAlt} fill priority sizes="(min-width: 980px) 460px, 90vw" data-parallax="" />
          </figure>
        </div>
      </section>

      {/* Warum es Made2Found gibt - aus dem Willkommensbrief */}
      <section className={`${s.dk} ${s.pad}`} aria-labelledby="author-story">
        <div className={`${s.wrap} ${s.split}`}>
          <div>
            <p className={s.kick} data-r>{c.story.label}</p>
            <h2 id="author-story" className={s.big} data-r><Accent text={c.story.title} accent={c.story.accent} /></h2>
          </div>
          <div className={s.stack} data-r>{c.story.paragraphs.map((text) => <p key={text}>{text}</p>)}</div>
        </div>
        <div className={s.wrap} style={{ marginTop: 120 }}>
          <blockquote className={s.quote} data-words><Words text={c.story.quote} /></blockquote>
          <div className={s.by} data-r><b>Maria Schulz</b></div>
        </div>
      </section>

      {/* Wie ich arbeite */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="author-work">
        <div className={`${s.wrap} ${s.split}`}>
          <div>
            <p className={s.kick} data-r>{c.work.label}</p>
            <h2 id="author-work" className={s.big} data-r><Accent text={c.work.title} accent={c.work.accent} /></h2>
          </div>
          <div className={s.stack} data-r>
            {c.work.paragraphs.map((text) => <p key={text}>{text}</p>)}
            <p className={s.note}><b>{boundaryLead}</b>{boundaryRest ? ` ${boundaryRest}` : null}</p>
          </div>
        </div>
      </section>

      {/* Was ich mitbringe */}
      <section className={`${s.dk2} ${s.pad}`} aria-labelledby="author-skills">
        <div className={s.wrap}>
          <div className={`${s.head} ${s.headStack}`}>
            <h2 id="author-skills" className={s.big} data-r><Accent text={c.skills.title} accent={c.skills.accent} /></h2>
            <p className={s.lead} data-r>{c.skills.intro}</p>
          </div>
          <ol className={s.pledge} aria-label={c.skills.label} data-r>{c.skills.items.map((item) => <li key={item}>{item}</li>)}</ol>
        </div>
      </section>

      {/* Persoenliches */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="author-personal">
        <div className={s.wrap}>
          <div className={`${s.head} ${s.headStack}`}>
            <h2 id="author-personal" className={s.big} data-r><Accent text={c.personal.title} accent={c.personal.accent} /></h2>
            <p className={s.lead} data-r>{c.personal.label}</p>
          </div>
          <ul className={s.grid4} style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {c.personal.items.map((item) => <li key={item} className={s.card} data-glow data-r><p className={s.cardText} style={{ margin: 0 }}>{item}</p></li>)}
          </ul>
        </div>
      </section>

      {/* Podcast */}
      <section className={`${s.dk} ${s.pad}`} aria-labelledby="author-podcast">
        <div className={`${s.wrap} ${s.split}`} style={{ alignItems: "center" }}>
          <div className={s.cover} data-r><Image src="/brand/founder-friction.jpg" alt={c.podcast.coverAlt} fill sizes="(min-width: 980px) 40vw, 90vw" /></div>
          <div>
            <p className={s.kick} data-r>{c.podcast.label}</p>
            <h2 id="author-podcast" className={s.big} data-r><Accent text={c.podcast.title} accent={c.podcast.accent} /></h2>
            <p className={s.tx} style={{ fontSize: 19 }} data-r>{c.podcast.text} {c.podcast.soon}</p>
          </div>
        </div>
      </section>

      {/* Schluss */}
      <section className={s.final} data-stage aria-labelledby="author-closing">
        <div className={s.wrap}>
          <h2 id="author-closing" className={s.finalTitle} data-r><Accent text={c.closing.title} accent={c.closing.accent} /></h2>
          <p className={s.finalText} data-r>{c.closing.text}</p>
          <p className={s.sig} data-r>{c.closing.sig}</p>
          <div className={s.finalBtns} data-r>
            <Link href="/start" className={`${s.btn} ${s.btnLight}`} data-mag>{c.closing.primary} <span className={s.arr}>→</span></Link>
            <Link href="/blog" className={`${s.btn} ${s.btnGhost}`} data-mag>{c.closing.secondary}</Link>
          </div>
        </div>
      </section>

      <JsonLd
        data={pageGraph(origin, locale, [
          { "@type": "ProfilePage", "@id": `${origin}${AUTHOR_PATH}#page`, url: `${origin}${AUTHOR_PATH}`, name: c.seoTitle, inLanguage: locale, mainEntity: { "@id": founderId(origin) } },
        ])}
      />
    </SiteShell>
  );
}
