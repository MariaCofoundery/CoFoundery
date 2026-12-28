import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components/site/SiteShell";
import { WorldMotif } from "@/components/site/WorldMotif";
import s from "@/components/site/site.module.css";
import { psychologyPage as c } from "@/data/psychologyPage";
import { BRAND_NAME } from "@/features/brand";
import { getPublicCatalog, getPublicOffer } from "@/features/offers/publicOfferData";
import { offerPath, PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { PriceBar, RequestSection } from "@/features/offers/public/WorkshopParts";
import { workshopServiceLd } from "@/features/offers/public/publicSeo";
import { JsonLd } from "@/features/seo/JsonLd";
import { AUTHOR_PATH, DEFAULT_OG_IMAGE, pageGraph } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ gesendet?: string; fehler?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const offer = await getPublicOffer(slug);
  if (!offer) return { title: "Made2Found", robots: { index: false, follow: false } };
  const title = `${offer.title} – Workshop | Made2Found`;
  const description = offer.summary.slice(0, 300);
  const path = offerPath(offer.slug);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, type: "website", url: path, siteName: BRAND_NAME, locale: "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * Ein Workshop, oeffentlich. Kommt nur, wenn der Schalter offen und der Workshop veroeffentlicht ist - sonst 404.
 * Seit 28.12.2026 mit eigener Farbe und eigenem Sternbild je Welt: Die Uebung ist das Herzstueck, dazu Ablauf,
 * "Was ihr mitnehmt" (einmal je Welt geschrieben), die Formate als ruhige Leiste und Blaettern innerhalb der Welt.
 */
export default async function PublicOfferPage({ params, searchParams }: Props) {
  const [{ slug }, query, locale] = await Promise.all([params, searchParams, getRequestLocale()]);
  const [offer, catalog] = await Promise.all([getPublicOffer(slug), getPublicCatalog()]);
  if (!offer) notFound();
  const path = offerPath(offer.slug);
  const origin = getPublicAppOrigin();
  const area = offer.area ? c.areaCopy[offer.area] : null;
  const paragraphs = (offer.body ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const tags = [
    ...offer.audience.map((a) => c.detail.audience[a as keyof typeof c.detail.audience]).filter(Boolean),
    ...offer.formats.map((f) => c.detail.formats[f as keyof typeof c.detail.formats]).filter(Boolean),
    ...(offer.duration ? [offer.duration] : []),
  ];
  const checks = [
    ...(offer.audience.includes("founders") ? [c.detail.checks.founders] : []),
    ...(offer.audience.includes("teams") ? [c.detail.checks.teams] : []),
    ...(offer.audience.includes("programs") ? [c.detail.checks.programs] : []),
    c.detail.checks.boundary,
  ];
  const number = offer.number !== null ? String(offer.number).padStart(2, "0") : null;
  const kicker = [area?.name, number ? `${c.detail.workshop} ${number}` : c.detail.workshop].filter(Boolean).join(" · ");

  // Blaettern innerhalb der Welt, in der Reihenfolge des Katalogs (im Kreis)
  const siblings = catalog.open && offer.area ? catalog.offers.filter((o) => o.area === offer.area) : [];
  const at = siblings.findIndex((o) => o.slug === offer.slug);
  const prev = at >= 0 && siblings.length > 1 ? siblings[(at - 1 + siblings.length) % siblings.length] : null;
  const next = at >= 0 && siblings.length > 2 ? siblings[(at + 1) % siblings.length] : null;
  const neighbours = [
    ...(prev ? [{ o: prev, dir: c.detail.prev, forward: false }] : []),
    ...(next ? [{ o: next, dir: c.detail.next, forward: true }] : []),
  ];
  const shown = new Set([offer.slug, prev?.slug, next?.slug]);
  const related = offer.related.filter((rel) => !shown.has(rel.slug));

  return (
    <SiteShell stage={0.3} lang="de">
      <div className={s.world} data-world={offer.area ?? "cofounder"}>
        {/* Buehne */}
        <section className={`${s.hero} ${s.heroSub} ${s.worldHero}`} style={{ minHeight: "84svh" }} data-stage aria-labelledby="wk-title" data-public-offer={offer.slug}>
          <div className={s.worldGlow} aria-hidden="true" />
          {offer.area ? <WorldMotif area={offer.area} className={s.heroMotif} /> : null}
          <div className={s.wrap}>
            {locale === "en" ? <p lang="en" className={s.english}>{c.englishNote}</p> : null}
            <nav aria-label="Brotkrumen" className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".1s" } as React.CSSProperties}>
              <i /><Link href={PUBLIC_BASE}>Die Psychologie des Gründens</Link>
              {offer.area ? <> · <Link href={`${PUBLIC_BASE}/themen#${offer.area}`}>{area?.name}</Link></> : null}
            </nav>
            <p className={s.kick}>{kicker}</p>
            <h1 id="wk-title" className={s.h1Detail}>{offer.title}</h1>
            <div className={s.heroRow}>
              <div className={s.fadeIn}>
                {offer.focus ? <p className={s.heroSubText}>{c.detail.focus}: {offer.focus}</p> : null}
                {tags.length ? <ul className={s.tags}>{tags.map((t) => <li key={t}>{t}</li>)}</ul> : null}
              </div>
              <div className={`${s.cta} ${s.fadeIn}`} style={{ "--d": ".55s" } as React.CSSProperties}>
                <div className={s.ctaBtns}>
                  <a href="#anfrage" className={`${s.btn} ${s.btnLight}`} data-mag>{c.detail.cta} <span className={s.arr}>→</span></a>
                </div>
                <span className={s.trust}>{c.detail.ctaFine}</span>
              </div>
            </div>
          </div>
        </section>

        <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="wk-about">
          <div className={s.wrap}>
            {/* Die Uebung: das Herzstueck */}
            <div className={s.exGrid}>
              <figure className={s.exCard} style={{ margin: 0 }} data-r>
                <p className={s.exLabel}><i />{c.detail.exerciseLabel}</p>
                <blockquote className={s.exText} style={{ margin: 0 }}>{offer.summary}</blockquote>
                {area ? <figcaption className={s.exWorld}>{c.detail.worldLabel} <b>{area.name}</b> · {area.question}</figcaption> : null}
              </figure>
              <div className={s.about} data-r>
                <p className={s.kick}>{c.detail.aboutTitle}</p>
                <h2 id="wk-about" className={s.featTitle}>{area?.question ?? offer.title}</h2>
                <div className={s.prose}>
                  {area ? <p>{area.text}</p> : null}
                  {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
                </div>
                {offer.area ? <WorldMotif area={offer.area} className={s.aboutMotif} /> : null}
              </div>
            </div>

            {/* Ablauf und was ihr mitnehmt */}
            <div className={s.flowGrid}>
              <div data-r>
                <h2 className={s.featTitle}>{c.detail.flowTitle}</h2>
                <ol className={s.flowList}>
                  {c.detail.flow.map((step) => <li key={step.title}><div><b>{step.title}</b><p>{step.text}</p></div></li>)}
                </ol>
              </div>
              {offer.area ? (
                <div className={s.takeCard} data-r>
                  <h2 className={s.featTitle}>{c.detail.takeawaysTitle}</h2>
                  <ul className={s.takeList}>{c.takeaways[offer.area].map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              ) : null}
            </div>

            {/* Formate */}
            <div className={s.head} style={{ marginTop: 120 }}>
              <h2 id="wk-formats" className={s.big} data-r>{c.detail.formatsHead} <em className={s.serif}>{c.detail.formatsMark}</em></h2>
              <p className={s.lead} data-r>{c.formats.sub} {c.formats.perHead}</p>
            </div>
            <PriceBar formats={offer.formatList} />
            {offer.priceNote ? <p className={s.fine}>{offer.priceNote}</p> : null}
            <p className={s.fine}>{c.detail.formatsFine}</p>
            <ul className={s.ticks} style={{ marginTop: 28 }}>{checks.map((check) => <li key={check}>{check}</li>)}</ul>
            <div className={s.leadBox} style={{ marginTop: 56 }} data-r>
              <div className={s.avatar}><Image src="/brand/maria.jpg" alt={c.maria.photoAlt} fill sizes="88px" /></div>
              <div style={{ flex: "1 1 260px" }}>
                <p style={{ fontSize: 14, color: "#9fe9ec" }}>{c.detail.lead}</p>
                <p style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>{c.maria.name}</p>
                <p style={{ color: "#d7d3f5", marginTop: 4 }}>{c.maria.role}</p>
                <Link href={AUTHOR_PATH}>{c.maria.more}</Link>
              </div>
            </div>

            {/* Weiter in dieser Welt */}
            {neighbours.length ? (
              <>
                <h2 className={s.big} style={{ margin: "120px 0 0", fontSize: "clamp(34px, 3.6vw, 56px)" }} data-r>{c.detail.moreInWorld}</h2>
                <div className={s.nbGrid}>
                  {neighbours.map(({ o, dir, forward }) => (
                    <Link key={o.slug} href={offerPath(o.slug)} className={`${s.card} ${s.nbCard} ${forward ? s.nbNext : ""}`} data-glow data-r>
                      <span className={s.nbDir}>{forward ? `${dir} →` : `← ${dir}`}</span>
                      {o.number !== null ? <span className={s.topicNum}>{String(o.number).padStart(2, "0")}</span> : null}
                      <h3 className={s.topicTitle}>{o.title}</h3>
                    </Link>
                  ))}
                </div>
              </>
            ) : null}

            {related.length ? (
              <>
                <h2 className={s.big} style={{ margin: "110px 0 40px", fontSize: "clamp(34px, 3.6vw, 56px)" }} data-r>{c.detail.related}</h2>
                <div className={s.grid3}>
                  {related.map((rel) => (
                    <Link key={rel.slug} href={offerPath(rel.slug)} className={`${s.card} ${s.topicCard}`} data-glow data-r>
                      {rel.number !== null ? <span className={s.topicNum}>{String(rel.number).padStart(2, "0")}</span> : null}
                      <h3 className={s.topicTitle}>{rel.title}</h3>
                    </Link>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </section>

        <RequestSection id="wk-request" title={offer.title} back={path} offerId={offer.id} sent={query.gesendet === "1"} error={query.fehler ?? null} />
      </div>

      <JsonLd data={pageGraph(origin, "de", [workshopServiceLd(origin, path, offer.title, offer.summary, offer.formatList)])} />
    </SiteShell>
  );
}
