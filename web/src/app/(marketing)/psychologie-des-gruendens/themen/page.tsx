import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ps from "@/components/marketing/psychology.module.css";
import { psychologyPage as c } from "@/data/psychologyPage";
import { BRAND_NAME } from "@/features/brand";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { groupPublicOffers, offerPath, PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { PublicShell } from "@/features/offers/public/PublicShell";
import { DEFAULT_OG_IMAGE } from "@/features/seo/structuredData";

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

/** Alle veroeffentlichten Workshops, nach Welten. Die Startseite zeigt je Welt nur zwei - hier steht der Rest. */
export default async function AllTopicsPage() {
  const catalog = await getPublicCatalog();
  if (!catalog.open) notFound();
  const groups = groupPublicOffers(catalog.offers);
  return (
    <PublicShell>
      <div className={`${ps.wrap}`} style={{ paddingBlock: "32px 96px" }}>
        <Link href={PUBLIC_BASE} className={ps.back}>{c.all.back}</Link>
        <h1 className={ps.h1} style={{ marginTop: 16, fontSize: "clamp(40px, 5vw, 60px)" }}>{c.all.title}</h1>
        <p className={ps.sub}>{c.all.sub}</p>
        {groups.map((group) => (
          <section key={group.area} id={group.area} className={ps.areaBlock} aria-labelledby={`welt-${group.area}`} data-public-world={group.area}>
            <p className={ps.kicker}>{c.areaCopy[group.area].name}</p>
            <h2 id={`welt-${group.area}`} className={ps.h3} style={{ marginTop: 6 }}>{c.areaCopy[group.area].question}</h2>
            <p className={ps.muted} style={{ marginTop: 6 }}>{c.areaCopy[group.area].text}</p>
            <ul className={ps.topicList}>
              {group.all.map((offer) => (
                <li key={offer.slug}>
                  <Link href={offerPath(offer.slug)} className={ps.topic}>
                    {offer.number !== null ? <small>{c.detail.workshop} {String(offer.number).padStart(2, "0")}</small> : null}
                    <b>{offer.title}</b>
                    {offer.focus ? <span>{offer.focus}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className={ps.row} style={{ marginTop: 56 }}>
          <Link href={`${PUBLIC_BASE}#anfrage`} className={`${ps.btn} ${ps.btnDark}`}>{c.hero.primary}</Link>
        </div>
      </div>
    </PublicShell>
  );
}
