import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuoteScroller } from "@/components/site/QuoteScroller";
import { SiteShell } from "@/components/site/SiteShell";
import { WorkshopStrip } from "@/components/site/WorkshopStrip";
import s from "@/components/site/site.module.css";
import { psychologyPage as c } from "@/data/psychologyPage";
import { BRAND_NAME } from "@/features/brand";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { offerPath, PUBLIC_BASE, publicWorlds } from "@/features/offers/publicOfferModel";
import { PriceCards, RequestSection } from "@/features/offers/public/WorkshopParts";
import { workshopServiceLd } from "@/features/offers/public/publicSeo";
import { JsonLd } from "@/features/seo/JsonLd";
import { AUTHOR_PATH, DEFAULT_OG_IMAGE, faqLd, pageGraph } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

export async function generateMetadata(): Promise<Metadata> {
  const catalog = await getPublicCatalog();
  if (!catalog.open) return { title: "Made2Found", robots: { index: false, follow: false } };
  return {
    title: c.seoTitle,
    description: c.seoDescription,
    applicationName: BRAND_NAME,
    alternates: { canonical: PUBLIC_BASE },
    openGraph: { title: c.seoTitle, description: c.seoDescription, type: "website", url: PUBLIC_BASE, siteName: BRAND_NAME, locale: "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: c.seoTitle, description: c.seoDescription, images: [DEFAULT_OG_IMAGE.url] },
  };
}

const two = (before: string, mark: string, after = "") => <>{before.trim()} <em className={s.serif}>{mark}{after}</em></>;

/**
 * Die Psychologie des Gruendens: oeffentliche Seite der Workshops von Made2Found, seit 28.12.2026 im
 * Erscheinungsbild der oeffentlichen Seiten (Signature). Erst sichtbar, wenn das Team den Schalter
 * "Workshops oeffentlich" oeffnet - vorher 404. Acht Welten (auch ohne veroeffentlichten Workshop, dann
 * "auf Anfrage") mit je bis zu zwei Einstiegen, alle Themen eine Ebene tiefer.
 */
export default async function PsychologyPage({ searchParams }: { searchParams: Promise<{ gesendet?: string; fehler?: string }> }) {
  const [catalog, query, locale] = await Promise.all([getPublicCatalog(), searchParams, getRequestLocale()]);
  if (!catalog.open) notFound();
  const groups = publicWorlds(catalog.offers);
  const origin = getPublicAppOrigin();

  return (
    <SiteShell stage={0.3} lang="de">
      {/* Buehne */}
      <section className={`${s.hero} ${s.heroSub}`} data-stage aria-labelledby="pdg-title">
        <div className={s.wrap}>
          {locale === "en" ? <p lang="en" className={s.english}>{c.englishNote}</p> : null}
          <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}><i />{c.hero.label}</p>
          <h1 id="pdg-title" className={s.h1}>
            <span className={s.line}><span>{c.hero.titleBefore}{c.hero.titleMark}</span></span>
            <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{c.hero.titleAfter.trim()}</em></span></span>
          </h1>
          <div className={s.heroRow}>
            <p className={`${s.heroSubText} ${s.fadeIn}`}>{c.hero.lead}</p>
            <div className={`${s.cta} ${s.fadeIn}`} style={{ "--d": ".55s" } as React.CSSProperties}>
              <div className={s.ctaBtns}>
                <a href="#anfrage" className={`${s.btn} ${s.btnLight}`} data-mag>{c.hero.primary} <span className={s.arr}>→</span></a>
                <a href="#welten" className={`${s.btn} ${s.btnGhost}`} data-mag>{c.hero.secondary}</a>
              </div>
              <span className={s.trust}>{c.hero.fine}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Saetze zum Wiedererkennen */}
      <QuoteScroller id="pdg-quotes" label={c.quotes.label} items={[...c.quotes.items]} after={c.quotes.after} />

      {/* Acht Themenwelten */}
      <section id="welten" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="pdg-areas">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="pdg-areas" className={s.big} data-r>{two(c.areas.titleBefore, c.areas.titleMark, c.areas.titleAfter)}</h2>
            <p className={s.lead} data-r>{c.areas.sub}</p>
          </div>
          <div className={s.grid3}>
            {groups.map((group) => (
              <article key={group.area} className={`${s.card} ${s.world} ${s.worldCard}`} data-public-world={group.area} data-world={group.area} data-glow data-r>
                <span className={s.cardQ}>{c.areaCopy[group.area].question}</span>
                <h3 className={s.cardTitle}>{c.areaCopy[group.area].name}</h3>
                <p className={s.cardText}>{c.areaCopy[group.area].text}</p>
                {group.entries.length ? (
                  <ul className={s.entries}>
                    {group.entries.map((offer) => (
                      <li key={offer.slug}><Link href={offerPath(offer.slug)}>{offer.title} <span aria-hidden="true">→</span></Link></li>
                    ))}
                  </ul>
                ) : (
                  <a href="#anfrage" className={s.cardMore}>{c.areas.onRequest}</a>
                )}
                {group.all.length > group.entries.length ? (
                  <Link href={`${PUBLIC_BASE}/themen#${group.area}`} className={s.cardMore}>{c.areas.allInArea} ({group.all.length})</Link>
                ) : null}
              </article>
            ))}
            <Link href={`${PUBLIC_BASE}/themen`} className={`${s.card} ${s.cardDark} ${s.countCard}`} data-glow data-r>
              <span className={s.countNum}>{catalog.offers.length}</span>
              <span>
                <b className={s.cardTitle} style={{ display: "block" }}>{c.areas.countLabel}</b>
                <span className={s.cardText}>{c.areas.countText}</span>
              </span>
              <span style={{ fontWeight: 600, color: "#9fe9ec" }}>{c.areas.countCta}</span>
            </Link>
          </div>
        </div>
        {catalog.offers.length > 3 ? (
          <WorkshopStrip
            label={c.strip.label}
            prev={c.strip.prev}
            next={c.strip.next}
            items={catalog.offers.slice(0, 12).map((offer, i) => ({
              href: offerPath(offer.slug),
              tag: offer.area ? c.areaCopy[offer.area].name : "",
              title: offer.title,
              foot: c.strip.formats,
              more: c.strip.view,
              dark: i % 3 === 0,
            }))}
          />
        ) : null}
      </section>

      {/* Bruecke zum Werkzeug */}
      <section className={`${s.lt} ${s.pad}`} data-light style={{ paddingTop: 40 }} aria-labelledby="pdg-tool">
        <div className={s.wrap}>
          <div className={s.feat}>
            <div data-r>
              <p className={s.kick}>{c.tool.label}</p>
              <h2 id="pdg-tool" className={s.featTitle}>{two(c.tool.titleBefore, c.tool.titleMark, c.tool.titleAfter)}</h2>
              <p className={s.tx}>{c.tool.text}</p>
              <Link href="/start" className={s.link}>{c.tool.cta}</Link>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={`${c.tool.mock.caption}: ${c.tool.mock.title}`}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{c.tool.mock.caption}</span></div>
                  <div className={s.winBody}>
                    <div className={s.winTitle}>{c.tool.mock.title}</div>
                    <div className={s.row}><span>{c.tool.mock.same}</span><span className={`${s.tag} ${s.tagC}`}>{c.tool.mock.sameTag}</span></div>
                    <div className={s.row}><span>{c.tool.mock.different}</span><span className={`${s.tag} ${s.tagV}`}>{c.tool.mock.differentTag}</span></div>
                    <div className={s.ask}><b>{c.tool.mock.questionLabel}:</b> {c.tool.mock.question}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* So laeuft es */}
      <section className={`${s.dk2} ${s.pad}`} aria-labelledby="pdg-steps">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="pdg-steps" className={s.big} data-r>{two(c.steps.titleBefore, c.steps.titleMark)}</h2>
            <p className={s.lead} data-r>{c.steps.lead}</p>
          </div>
          <div className={s.grid3}>
            {c.steps.items.map((step, i) => (
              <div key={step.title} className={s.card} data-glow data-r>
                <span className={s.num}>{["eins", "zwei", "drei"][i]}</span>
                <h3 className={s.cardTitle}>{step.title}</h3>
                <p className={s.cardText}>{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Formate und Preise */}
      {catalog.formats.length ? (
        <section id="formate" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="pdg-formats">
          <div className={s.wrap}>
            <div className={s.head}>
              <h2 id="pdg-formats" className={s.big} data-r>{two(c.formats.titleBefore, c.formats.titleMark)}</h2>
              <p className={s.lead} data-r>{c.formats.sub} {c.formats.perHead}</p>
            </div>
            <PriceCards formats={catalog.formats} cta={c.formats.cta} />
            <p className={s.fine}>{c.formats.programsNote} {c.formats.boundary}</p>
          </div>
        </section>
      ) : null}

      {/* Fuer Programme */}
      <section id="programme" className={`${s.dk} ${s.pad}`} aria-labelledby="pdg-programs">
        <div className={`${s.wrap} ${s.split}`}>
          <div>
            <p className={s.kick} data-r>{c.programs.label}</p>
            <h2 id="pdg-programs" className={s.big} data-r>{c.programs.title}</h2>
          </div>
          <div data-r style={{ alignSelf: "end" }}>
            <p className={s.lead}>{c.programs.text}</p>
            <div className={s.ctaBtns} style={{ marginTop: 30, alignItems: "center" }}>
              <a href="#anfrage" className={`${s.btn} ${s.btnLight}`} data-mag>{c.programs.cta} <span className={s.arr}>→</span></a>
              <span className={s.trust}>{c.programs.fine}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Wer die Workshops leitet */}
      <section className={`${s.dk2} ${s.padS}`} aria-labelledby="pdg-maria">
        <div className={`${s.wrap} ${s.mini}`}>
          <div className={s.avatar} data-r><Image src="/brand/maria.jpg" alt={c.maria.photoAlt} fill sizes="180px" /></div>
          <div data-r>
            <p className={s.kick} id="pdg-maria">{c.maria.label}</p>
            <p className={s.miniQuote}>{c.maria.quote}</p>
            <p className={s.miniBy}><b>{c.maria.name}</b> · {c.maria.role} · <Link href={AUTHOR_PATH}>{c.maria.more}</Link></p>
            <p className={s.fine}>{c.maria.network}</p>
          </div>
        </div>
      </section>

      {/* Fragen */}
      <section id="fragen" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="pdg-faq">
        <div className={s.wrap}>
          <h2 id="pdg-faq" className={s.big} style={{ marginBottom: 40 }} data-r>{c.faq.titleBefore} <em className={s.serif}>{c.faq.titleMark}</em></h2>
          <div className={s.faq}>
            {c.faq.items.map((item) => (
              <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
            ))}
          </div>
        </div>
      </section>

      {/* Anfrage ohne Konto */}
      <RequestSection
        id="pdg-request"
        title={c.request.titleBefore.trim()}
        accent={`${c.request.titleMark}${c.request.titleAfter}`}
        back={PUBLIC_BASE}
        topics={catalog.offers.map((o) => ({ id: o.id, title: o.title }))}
        sent={query.gesendet === "1"}
        error={query.fehler ?? null}
      />

      <JsonLd data={pageGraph(origin, "de", [workshopServiceLd(origin, PUBLIC_BASE, "Die Psychologie des Gründens", c.seoDescription, catalog.formats), faqLd(c.faq.items)])} />
    </SiteShell>
  );
}
