import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components/site/SiteShell";
import { WorldMotif } from "@/components/site/WorldMotif";
import s from "@/components/site/site.module.css";
import { psychologyPage as c } from "@/data/psychologyPage";
import { BRAND_NAME } from "@/features/brand";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { groupPublicOffers, offerPath, PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { DEFAULT_OG_IMAGE } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";

const PATH = `${PUBLIC_BASE}/themen`;

export async function generateMetadata(): Promise<Metadata> {
  const catalog = await getPublicCatalog();
  if (!catalog.open) return { title: "Made2Found", robots: { index: false, follow: false } };
  return {
    title: c.all.seoTitle,
    description: c.all.seoDescription,
    alternates: { canonical: PATH },
    openGraph: { title: c.all.seoTitle, description: c.all.seoDescription, type: "website", url: PATH, siteName: BRAND_NAME, locale: "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: c.all.seoTitle, description: c.all.seoDescription, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * Alle veroeffentlichten Workshops, nach Welten. Die Workshop-Seite zeigt je Welt nur zwei - hier steht der Rest.
 * Seit 28.12.2026: Sprungleiste zu den Welten, jede Welt mit eigener Farbe und eigenem Sternbild.
 */
export default async function AllTopicsPage() {
  const [catalog, locale] = await Promise.all([getPublicCatalog(), getRequestLocale()]);
  if (!catalog.open) notFound();
  const groups = groupPublicOffers(catalog.offers);
  return (
    <SiteShell stage={0.3} lang="de">
      <section className={s.hero} style={{ minHeight: "62svh" }} data-stage aria-labelledby="all-title">
        <div className={s.wrap}>
          {locale === "en" ? <p lang="en" className={s.english}>{c.englishNote}</p> : null}
          <Link href={PUBLIC_BASE} className={s.back}>{c.all.back}</Link>
          <h1 id="all-title" className={s.h1Detail} style={{ marginTop: 16 }}>{c.all.title}</h1>
          <p className={`${s.heroSubText} ${s.fadeIn}`} style={{ marginTop: 28 }}>{c.all.sub}</p>
          <nav aria-label={c.all.jump} className={`${s.jump} ${s.fadeIn}`} style={{ "--d": ".4s" } as React.CSSProperties}>
            {groups.map((group) => (
              <a key={group.area} href={`#${group.area}`} className={s.world} data-world={group.area}><i aria-hidden="true" />{c.areaCopy[group.area].name}</a>
            ))}
          </nav>
        </div>
      </section>

      <section className={`${s.lt} ${s.pad}`} data-light aria-label={c.all.title}>
        <div className={s.wrap}>
          {groups.map((group) => (
            <section key={group.area} id={group.area} className={`${s.areaBlock} ${s.world}`} aria-labelledby={`welt-${group.area}`} data-public-world={group.area} data-world={group.area}>
              <div className={s.worldHead}>
                <div>
                  <div className={s.worldBand} aria-hidden="true" />
                  <p className={s.kick}>{c.areaCopy[group.area].name}</p>
                  <h2 id={`welt-${group.area}`}>{c.areaCopy[group.area].question}</h2>
                </div>
                <p className={s.lead}>
                  {c.areaCopy[group.area].text}
                  <span className={s.worldCount}>{group.all.length} {c.all.topics}</span>
                </p>
                <WorldMotif area={group.area} />
              </div>
              <div className={s.grid3}>
                {group.all.map((offer) => (
                  <Link key={offer.slug} href={offerPath(offer.slug)} className={`${s.card} ${s.topicCard}`} data-glow data-r>
                    {offer.number !== null ? <span className={s.topicNum}>{String(offer.number).padStart(2, "0")}</span> : null}
                    <h3 className={s.topicTitle}>{offer.title}</h3>
                    {offer.focus ? <span className={s.topicFocus}>{offer.focus}</span> : null}
                  </Link>
                ))}
              </div>
            </section>
          ))}
          <div className={s.endRow}>
            <Link href={`${PUBLIC_BASE}#anfrage`} className={`${s.btn} ${s.btnDark}`} data-mag>{c.hero.primary} <span className={s.arr}>→</span></Link>
            <small>{c.steps.lead}</small>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
