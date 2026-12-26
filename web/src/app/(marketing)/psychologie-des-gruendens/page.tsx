import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ps from "@/components/marketing/psychology.module.css";
import { psychologyPage as c } from "@/data/psychologyPage";
import { BRAND_NAME } from "@/features/brand";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { formatPriceFrom, groupPublicOffers, offerPath, PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { PublicRequestForm } from "@/features/offers/public/PublicRequestForm";
import { PublicShell } from "@/features/offers/public/PublicShell";
import { workshopServiceLd } from "@/features/offers/public/publicSeo";
import { JsonLd } from "@/features/seo/JsonLd";
import { AUTHOR_PATH, DEFAULT_OG_IMAGE, faqLd, pageGraph } from "@/features/seo/structuredData";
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

/**
 * Die Psychologie des Gruendens (26.12.2026): oeffentliche Seite der Workshops von Made2Found, nach der
 * Seitenvorschau. Erst sichtbar, wenn das Team den Schalter "Workshops oeffentlich" oeffnet - vorher 404.
 * Nach aussen bewusst nicht alle Themen auf einmal: fuenf Welten mit je zwei Einstiegen, der Rest eine Ebene tiefer.
 */
export default async function PsychologyPage({ searchParams }: { searchParams: Promise<{ gesendet?: string; fehler?: string }> }) {
  const [catalog, query] = await Promise.all([getPublicCatalog(), searchParams]);
  if (!catalog.open) notFound();
  const groups = groupPublicOffers(catalog.offers);
  const origin = getPublicAppOrigin();
  const title = (before: string, mark: string, after = "") => <>{before}<span className={ps.mark}>{mark}</span>{after}</>;
  const tileOffers = groups.slice(0, 3).map((g) => ({ area: g.area, title: g.entries[0]?.title ?? "" }));

  return (
    <PublicShell>
      {/* Kopf */}
      <section className={`${ps.wrap} ${ps.hero}`} aria-labelledby="pdg-title">
        <div className={ps.heroText}>
          <p className={ps.eyebrow}>{c.hero.label}</p>
          <h1 id="pdg-title" className={ps.h1}>{title(c.hero.titleBefore, c.hero.titleMark, c.hero.titleAfter)}</h1>
          <p className={ps.lead}>{c.hero.lead}</p>
          <div className={ps.row}>
            <a href="#anfrage" className={`${ps.btn} ${ps.btnDark}`}>{c.hero.primary}</a>
            <a href="#welten" className={`${ps.btn} ${ps.btnLine}`}>{c.hero.secondary}</a>
          </div>
          <p className={ps.fine}>{c.hero.fine}</p>
        </div>
        {tileOffers.length === 3 ? (
          <div className={ps.heroArt} aria-hidden="true">
            {tileOffers.map((tile, index) => (
              <div key={tile.area} className={`${ps.tile} ${[ps.tile1, ps.tile2, ps.tile3][index]}`}>
                <p className={ps.kicker}>{c.areaCopy[tile.area].question}</p>
                <b>{tile.title}</b>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Saetze zum Wiedererkennen */}
      <section className={ps.tinted} aria-labelledby="pdg-quotes">
        <div className={`${ps.wrap} ${ps.section}`}>
          <p className={ps.eyebrow}>{c.quotes.label}</p>
          <h2 id="pdg-quotes" className={ps.h2}>{title(c.quotes.titleBefore, c.quotes.titleMark, c.quotes.titleAfter)}</h2>
          <div className={ps.quotes}>{c.quotes.items.map((q) => <blockquote key={q}>{q}</blockquote>)}</div>
          <p className={ps.sub}>{c.quotes.after}</p>
        </div>
      </section>

      {/* Fuenf Themenwelten */}
      <section id="welten" className={`${ps.wrap} ${ps.section}`} aria-labelledby="pdg-areas">
        <p className={ps.eyebrow}>{c.areas.label}</p>
        <h2 id="pdg-areas" className={ps.h2}>{title(c.areas.titleBefore, c.areas.titleMark, c.areas.titleAfter)}</h2>
        <p className={ps.sub}>{c.areas.sub}</p>
        <div className={ps.worlds}>
          {groups.map((group) => (
            <article key={group.area} className={`${ps.card} ${ps.world}`} data-public-world={group.area}>
              <p className={ps.kicker}>{c.areaCopy[group.area].name}</p>
              <h3 className={ps.h3}>{c.areaCopy[group.area].question}</h3>
              <p className={ps.muted}>{c.areaCopy[group.area].text}</p>
              <ul className={ps.entries}>
                {group.entries.map((offer) => (
                  <li key={offer.slug}><Link href={offerPath(offer.slug)} className={ps.entry}>{offer.title} <span aria-hidden="true">→</span></Link></li>
                ))}
              </ul>
              {group.all.length > group.entries.length ? (
                <Link href={`${PUBLIC_BASE}/themen#${group.area}`} className={ps.worldMore}>{c.areas.allInArea} ({group.all.length})</Link>
              ) : null}
            </article>
          ))}
          <Link href={`${PUBLIC_BASE}/themen`} className={ps.countCard}>
            <b>{catalog.offers.length}</b>
            <strong>{c.areas.countLabel}</strong>
            <span className={ps.muted}>{c.areas.countText}</span>
            <span style={{ color: "var(--action-ink)", fontWeight: 600 }}>{c.areas.countCta}</span>
          </Link>
        </div>
      </section>

      {/* So laeuft es */}
      <section className={ps.tinted} aria-labelledby="pdg-steps">
        <div className={`${ps.wrap} ${ps.section}`}>
          <p className={ps.eyebrow}>{c.steps.label}</p>
          <h2 id="pdg-steps" className={ps.h2}>{title(c.steps.titleBefore, c.steps.titleMark)}</h2>
          <ol className={ps.steps}>
            {c.steps.items.map((step, index) => (
              <li key={step.title}><span className={ps.stepNo} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><h3 className={ps.h3} style={{ fontSize: 22 }}>{step.title}</h3><p>{step.text}</p></li>
            ))}
          </ol>
        </div>
      </section>

      {/* Bruecke zum Werkzeug */}
      <section className={`${ps.wrap} ${ps.section}`} aria-labelledby="pdg-tool">
        <div className={ps.split}>
          <div>
            <p className={ps.eyebrow}>{c.tool.label}</p>
            <h2 id="pdg-tool" className={ps.h2}>{title(c.tool.titleBefore, c.tool.titleMark, c.tool.titleAfter)}</h2>
            <p className={ps.sub}>{c.tool.text}</p>
            <Link href="/start" className={ps.worldMore} style={{ display: "inline-flex", minHeight: 44, alignItems: "center", marginTop: 16 }}>{c.tool.cta}</Link>
          </div>
          <div className={`${ps.card} ${ps.mock}`} aria-hidden="true">
            <p className={ps.muted} style={{ fontSize: 13, fontWeight: 600 }}>{c.tool.mock.caption}</p>
            <p style={{ margin: "8px 0 0", fontSize: 22, fontWeight: 700 }}>{c.tool.mock.title}</p>
            <div className={ps.mockRow}><span className={ps.dot} style={{ background: "#33c9cf" }} /><p>{c.tool.mock.same}</p></div>
            <div className={ps.mockRow}><span className={ps.dot} style={{ background: "#8b5cf6" }} /><p>{c.tool.mock.different}</p></div>
            <div className={ps.mockQ}><p style={{ fontSize: 13, fontWeight: 600, color: "var(--action-ink)" }}>{c.tool.mock.questionLabel}</p><p>{c.tool.mock.question}</p></div>
          </div>
        </div>
      </section>

      {/* Formate und Preise */}
      {catalog.formats.length ? (
        <section id="formate" className={ps.tinted} aria-labelledby="pdg-formats">
          <div className={`${ps.wrap} ${ps.section}`}>
            <p className={ps.eyebrow}>{c.formats.label}</p>
            <h2 id="pdg-formats" className={ps.h2}>{title(c.formats.titleBefore, c.formats.titleMark)}</h2>
            <p className={ps.sub}>{c.formats.sub}</p>
            <div className={ps.formats}>
              {catalog.formats.map((format) => {
                const price = formatPriceFrom(format.priceFromCents);
                return (
                  <div key={format.key} className={`${ps.card} ${ps.format} ${format.highlighted ? ps.formatHi : ""}`} data-public-format={format.key}>
                    {format.highlighted ? <span className={ps.badge}>{c.formats.highlighted}</span> : null}
                    <p className={ps.kicker} style={{ color: "var(--soft)" }}>{format.title}</p>
                    <p className={ps.price}>{price ?? c.formats.onRequest}</p>
                    {price ? <p className={ps.muted} style={{ fontSize: 14 }}>{c.formats.vat}</p> : null}
                    <ul className={ps.formatList}><li>{format.durationNote}</li>{format.details.map((d) => <li key={d}>{d}</li>)}</ul>
                    {format.highlighted ? <a href="#anfrage" className={`${ps.btn} ${ps.btnDark}`}>{c.formats.cta}</a> : null}
                  </div>
                );
              })}
            </div>
            <p className={ps.fine}>{c.formats.boundary}</p>
          </div>
        </section>
      ) : null}

      {/* Fuer Programme */}
      <section id="programme" className={`${ps.wrap} ${ps.section}`} aria-labelledby="pdg-programs">
        <div className={ps.programBox}>
          <div>
            <p className={ps.eyebrow}>{c.programs.label}</p>
            <h2 id="pdg-programs" className={ps.h2} style={{ fontSize: "clamp(28px, 3.2vw, 40px)" }}>{c.programs.title}</h2>
            <p className={ps.sub}>{c.programs.text}</p>
          </div>
          <div>
            <a href="#anfrage" className={`${ps.btn} ${ps.btnDark}`}>{c.programs.cta}</a>
            <p className={ps.fine}>{c.programs.fine}</p>
          </div>
        </div>
      </section>

      {/* Maria */}
      <section className={ps.night} aria-labelledby="pdg-maria">
        <div className={`${ps.wrap} ${ps.section} ${ps.split}`}>
          <Image src="/brand/maria.jpg" alt={c.maria.photoAlt} width={720} height={720} sizes="(min-width: 900px) 380px, 90vw" className={ps.mariaPhoto} />
          <div>
            <p className={ps.eyebrow}>{c.maria.label}</p>
            <h2 id="pdg-maria" className={ps.h2}>{c.maria.name}</h2>
            <p className={ps.role}>{c.maria.role}</p>
            <p className={ps.quoteText}>{c.maria.quote}</p>
            <ul className={ps.chips}>{c.maria.chips.map((chip) => <li key={chip}>{chip}</li>)}</ul>
            <Link href={AUTHOR_PATH} className={ps.nightLink}>{c.maria.more}</Link>
            <p className={ps.nightFine}>{c.maria.network}</p>
          </div>
        </div>
      </section>

      {/* Podcast */}
      <section className={`${ps.wrap}`} style={{ paddingTop: 56 }} aria-labelledby="pdg-podcast">
        <div className={`${ps.card} ${ps.podcast}`}>
          <Image src="/brand/founder-friction.jpg" alt={c.podcast.coverAlt} width={360} height={360} sizes="180px" />
          <div>
            <p className={ps.eyebrow}>{c.podcast.label}</p>
            <h2 id="pdg-podcast" className={ps.h2} style={{ fontSize: 32 }}>{c.podcast.title}</h2>
            <p className={ps.sub} style={{ marginTop: 6 }}>{c.podcast.text}</p>
            <p className={ps.fine} style={{ fontWeight: 600, color: "var(--action-ink)" }}>{c.podcast.soon}</p>
          </div>
        </div>
      </section>

      {/* Fragen */}
      <section id="fragen" className={`${ps.wrap} ${ps.section} ${ps.faq}`} aria-labelledby="pdg-faq">
        <p className={ps.eyebrow} style={{ justifyContent: "center" }}>{c.faq.label}</p>
        <h2 id="pdg-faq" className={ps.h2} style={{ textAlign: "center", marginBottom: 32 }}>{c.faq.title}</h2>
        {c.faq.items.map((item) => (
          <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
        ))}
      </section>

      {/* Anfrage ohne Konto */}
      <section id="anfrage" className={ps.tinted} aria-labelledby="pdg-request">
        <div className={`${ps.wrap} ${ps.section} ${ps.requestGrid}`}>
          <div>
            <p className={ps.eyebrow}>{c.request.label}</p>
            <h2 id="pdg-request" className={ps.h2}>{title(c.request.titleBefore, c.request.titleMark, c.request.titleAfter)}</h2>
            <p className={ps.sub}>{c.request.text}</p>
            <ul className={ps.promises}>{c.request.promises.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
          <PublicRequestForm back={PUBLIC_BASE} topics={catalog.offers.map((o) => ({ id: o.id, title: o.title }))} sent={query.gesendet === "1"} error={query.fehler ?? null} />
        </div>
      </section>

      <JsonLd data={pageGraph(origin, "de", [workshopServiceLd(origin, PUBLIC_BASE, "Die Psychologie des Gründens", c.seoDescription, catalog.formats), faqLd(c.faq.items)])} />
    </PublicShell>
  );
}
