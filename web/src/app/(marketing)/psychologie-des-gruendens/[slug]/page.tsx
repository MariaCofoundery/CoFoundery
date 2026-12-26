import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ps from "@/components/marketing/psychology.module.css";
import { psychologyPage as c } from "@/data/psychologyPage";
import { BRAND_NAME } from "@/features/brand";
import { getPublicOffer } from "@/features/offers/publicOfferData";
import { formatPriceFrom, offerPath, PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { PublicRequestForm } from "@/features/offers/public/PublicRequestForm";
import { PublicShell } from "@/features/offers/public/PublicShell";
import { workshopServiceLd } from "@/features/offers/public/publicSeo";
import { JsonLd } from "@/features/seo/JsonLd";
import { AUTHOR_PATH, DEFAULT_OG_IMAGE, pageGraph } from "@/features/seo/structuredData";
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
 * Rechts die Formate mit Ab-Preisen und der Weg zur Anfrage; das Formular unten hat den Workshop schon gewaehlt.
 */
export default async function PublicOfferPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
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

  return (
    <PublicShell>
      <div className={ps.wrap} style={{ paddingTop: 32 }}>
        <nav aria-label="Brotkrumen" className={ps.muted} style={{ fontSize: 14 }}>
          <Link href={PUBLIC_BASE}>Die Psychologie des Gründens</Link>
          {offer.area ? <> / <Link href={`${PUBLIC_BASE}/themen#${offer.area}`}>{area?.name}</Link></> : null}
        </nav>
      </div>
      <div className={`${ps.wrap} ${ps.detail}`}>
        <article className={ps.detailMain} data-public-offer={offer.slug}>
          <p className={ps.eyebrow} style={{ marginTop: 16 }}>
            {[area?.name, offer.number !== null ? `${c.detail.workshop} ${String(offer.number).padStart(2, "0")}` : c.detail.workshop].filter(Boolean).join(" · ")}
          </p>
          <h1 className={ps.h1} style={{ fontSize: "clamp(38px, 5vw, 60px)" }}>{offer.title}</h1>
          <p className={ps.lead}>{offer.summary}</p>
          {tags.length ? <ul className={ps.tags}>{tags.map((t) => <li key={t}>{t}</li>)}</ul> : null}

          {offer.focus || paragraphs.length ? (
            <section className={ps.prose} aria-labelledby="wk-about">
              <h2 id="wk-about" className={ps.h3}>{c.detail.exercise}</h2>
              {offer.focus ? <p><strong>{c.detail.focus}:</strong> {offer.focus}</p> : null}
              {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            </section>
          ) : null}

          <div className={ps.leadBox}>
            <Image src="/brand/maria.jpg" alt={c.maria.photoAlt} width={176} height={176} />
            <div style={{ flex: "1 1 260px" }}>
              <p className={ps.kicker} style={{ color: "#b9a6ff" }}>{c.detail.lead}</p>
              <p style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{c.maria.name}</p>
              <p style={{ color: "#c8cae8", marginTop: 4 }}>{c.maria.role}</p>
              <Link href={AUTHOR_PATH} className={ps.nightLink} style={{ marginTop: 4 }}>{c.maria.more}</Link>
            </div>
          </div>

          {offer.related.length ? (
            <section className={ps.prose} aria-labelledby="wk-related">
              <h2 id="wk-related" className={ps.h3}>{c.detail.related}</h2>
              <ul className={ps.topicList}>
                {offer.related.map((rel) => (
                  <li key={rel.slug}>
                    <Link href={offerPath(rel.slug)} className={ps.topic}>
                      {rel.number !== null ? <small>{c.detail.workshop} {String(rel.number).padStart(2, "0")}</small> : null}
                      <b>{rel.title}</b>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </article>

        <aside className={`${ps.card} ${ps.detailSide}`} aria-labelledby="wk-formats">
          <h2 id="wk-formats" className={ps.kicker} style={{ color: "var(--soft)" }}>{c.detail.formatsTitle}</h2>
          <div className={ps.sideFormats}>
            {offer.formatList.map((format) => (
              <div key={format.key} className={`${ps.sideFormat} ${format.highlighted ? ps.sideFormatHi : ""}`}>
                <span><b>{format.title}</b><small>{format.durationNote}</small></span>
                <b>{formatPriceFrom(format.priceFromCents) ?? c.formats.onRequest}</b>
              </div>
            ))}
          </div>
          {offer.priceNote ? <p className={ps.fine}>{offer.priceNote}</p> : null}
          <p className={ps.fine}>{c.detail.formatsFine}</p>
          <a href="#anfrage" className={`${ps.btn} ${ps.btnDark}`} style={{ width: "100%", marginTop: 16 }}>{c.detail.cta}</a>
          <p className={ps.fine} style={{ textAlign: "center" }}>{c.detail.ctaFine}</p>
          <ul className={ps.sideChecks}>{c.detail.checks.map((check) => <li key={check}>{check}</li>)}</ul>
        </aside>
      </div>

      <section id="anfrage" className={ps.tinted} aria-labelledby="wk-request">
        <div className={`${ps.wrap} ${ps.section} ${ps.requestGrid}`}>
          <div>
            <p className={ps.eyebrow}>{c.request.label}</p>
            <h2 id="wk-request" className={ps.h2}>{offer.title}</h2>
            <p className={ps.sub}>{c.request.text}</p>
            <ul className={ps.promises}>{c.request.promises.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
          <PublicRequestForm back={path} offerId={offer.id} sent={query.gesendet === "1"} error={query.fehler ?? null} />
        </div>
      </section>

      <JsonLd data={pageGraph(origin, "de", [workshopServiceLd(origin, path, offer.title, offer.summary, offer.formatList)])} />
    </PublicShell>
  );
}
