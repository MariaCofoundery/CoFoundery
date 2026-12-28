import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components/site/SiteShell";
import s from "@/components/site/site.module.css";
import { psychologyPage as c } from "@/data/psychologyPage";
import { BRAND_NAME } from "@/features/brand";
import { getPublicOffer } from "@/features/offers/publicOfferData";
import { offerPath, PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { PriceCards, RequestSection } from "@/features/offers/public/WorkshopParts";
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
 * Ein Workshop, oeffentlich (seit 28.12.2026 im Erscheinungsbild der oeffentlichen Seiten). Kommt nur, wenn der
 * Schalter offen und der Workshop veroeffentlicht ist - sonst 404. Formate mit Ab-Preisen pro Team, Leitung,
 * verwandte Themen; das Formular unten hat den Workshop schon gewaehlt.
 */
export default async function PublicOfferPage({ params, searchParams }: Props) {
  const [{ slug }, query, locale] = await Promise.all([params, searchParams, getRequestLocale()]);
  const offer = await getPublicOffer(slug);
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
  const kicker = [area?.name, offer.number !== null ? `${c.detail.workshop} ${String(offer.number).padStart(2, "0")}` : c.detail.workshop].filter(Boolean).join(" · ");

  return (
    <SiteShell stage={0.3} lang="de">
      {/* Buehne */}
      <section className={`${s.hero} ${s.heroSub}`} style={{ minHeight: "84svh" }} data-stage aria-labelledby="wk-title" data-public-offer={offer.slug}>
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
              <p className={s.heroSubText}>{offer.summary}</p>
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

      {/* Darum geht es, Leitung, Formate, verwandte Themen */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="wk-formats">
        <div className={s.wrap}>
          {offer.focus || paragraphs.length ? (
            <div className={s.prose} style={{ marginBottom: 40 }} data-r>
              <p className={s.kick}>{c.detail.exercise}</p>
              {offer.focus ? <p><strong>{c.detail.focus}:</strong> {offer.focus}</p> : null}
              {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          ) : null}
          <div className={s.leadBox} style={{ marginTop: 0, marginBottom: 100 }} data-r>
            <div className={s.avatar}><Image src="/brand/maria.jpg" alt={c.maria.photoAlt} fill sizes="88px" /></div>
            <div style={{ flex: "1 1 260px" }}>
              <p style={{ fontSize: 14, color: "#9fe9ec" }}>{c.detail.lead}</p>
              <p style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>{c.maria.name}</p>
              <p style={{ color: "#d7d3f5", marginTop: 4 }}>{c.maria.role}</p>
              <Link href={AUTHOR_PATH}>{c.maria.more}</Link>
            </div>
          </div>

          <div className={s.head}>
            <h2 id="wk-formats" className={s.big} data-r>Drei Formate. <em className={s.serif}>Ein Thema.</em></h2>
            <p className={s.lead} data-r>{c.formats.sub} {c.formats.perHead}</p>
          </div>
          <PriceCards formats={offer.formatList} cta={c.detail.cta} />
          {offer.priceNote ? <p className={s.fine}>{offer.priceNote}</p> : null}
          <p className={s.fine}>{c.detail.formatsFine}</p>
          <ul className={s.ticks} style={{ marginTop: 28 }}>{c.detail.checks.map((check) => <li key={check}>{check}</li>)}</ul>

          {offer.related.length ? (
            <>
              <h2 className={s.big} style={{ margin: "110px 0 40px", fontSize: "clamp(34px, 3.6vw, 56px)" }} data-r>{c.detail.related}</h2>
              <div className={s.grid3}>
                {offer.related.map((rel) => (
                  <Link key={rel.slug} href={offerPath(rel.slug)} className={`${s.card} ${s.topicCard}`} data-glow data-r>
                    {rel.number !== null ? <small>{c.detail.workshop} {String(rel.number).padStart(2, "0")}</small> : null}
                    <h3 className={s.topicTitle}>{rel.title}</h3>
                  </Link>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </section>

      <RequestSection id="wk-request" title={offer.title} back={path} offerId={offer.id} sent={query.gesendet === "1"} error={query.fehler ?? null} />

      <JsonLd data={pageGraph(origin, "de", [workshopServiceLd(origin, path, offer.title, offer.summary, offer.formatList)])} />
    </SiteShell>
  );
}
