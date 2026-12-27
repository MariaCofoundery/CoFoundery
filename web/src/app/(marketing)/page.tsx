import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteJourney } from "@/components/site/SiteJourney";
import { SiteShell, Words } from "@/components/site/SiteShell";
import { WorkshopStrip } from "@/components/site/WorkshopStrip";
import s from "@/components/site/site.module.css";
import { getAuthorPageContent } from "@/data/authorPage";
import { getHomepageContent } from "@/data/homepage";
import { psychologyPage } from "@/data/psychologyPage";
import { BETA_ACCESS_REQUEST_EMAIL, getBetaAccessRequestHref } from "@/features/auth/betaAccess";
import { BRAND_NAME } from "@/features/brand";
import { InstalledAppEntry } from "@/features/navigation/InstalledAppEntry";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { offerPath, PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { JsonLd } from "@/features/seo/JsonLd";
import { DEFAULT_OG_IMAGE, pageGraph } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const content = getHomepageContent(locale);
  return {
    title: content.seoTitle, description: content.seoDescription,
    applicationName: BRAND_NAME,
    alternates: { canonical: "/" },
    openGraph: { title: content.seoTitle, description: content.seoDescription, type: "website", url: "/", siteName: BRAND_NAME, locale: locale === "en" ? "en_US" : "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: content.seoTitle, description: content.seoDescription, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * Startseite fuer Besucher ohne Konto, im Erscheinungsbild "Signature" (von Maria abgenommen am 27.12.2026).
 * Reihenfolge: Buehne, Sternenreise (Find, Align, Founder Setup, Connect), "Das Gute verstaerken.
 * Herausforderndes angehen." (Marias Satz, auf ihren Wunsch zurueck am 27.12.2026),
 * Band "Kommt dir das bekannt vor?", Werkzeug, "Wo stehst du gerade?",
 * Maria, Workshops (nur bei offener Workshop-Seite), Abschluss mit Zugang. Die Details zu den Bereichen,
 * Founder-Setup-Themen, Ergebnisse und Fragen stehen auf /fuer-gruendende.
 * Alle Knoepfe gehen nach /start (Konto, Zugangscode), zum Login oder zum Kasten "Zugang zur Beta".
 */
export default async function Page() {
  const locale = await getRequestLocale();
  const c = getHomepageContent(locale);
  const h = c.home;
  const quote = getAuthorPageContent(locale).story.quote;
  const catalog = await getPublicCatalog().catch(() => ({ open: false as const }));
  const workshops = catalog.open ? catalog.offers.slice(0, 8) : [];
  const doors = h.doors.items.filter((door) => catalog.open || !door.workshops);

  return (
    <SiteShell>
      <InstalledAppEntry />

      {/* Buehne */}
      <section className={s.hero} data-stage aria-labelledby="hero-title">
        <div className={s.wrap}>
          <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}><i />{h.lede}</p>
          <h1 id="hero-title" className={s.h1}>
            <span className={s.line}><span>{c.journey.headline[0]}</span></span>
            <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{c.journey.headline[1]}</em></span></span>
          </h1>
          <div className={s.heroRow}>
            <p className={`${s.heroSubText} ${s.fadeIn}`}>{h.sub}</p>
            <div className={`${s.cta} ${s.fadeIn}`} style={{ "--d": ".55s" } as React.CSSProperties}>
              <div className={s.ctaBtns}>
                <Link href="/start" className={`${s.btn} ${s.btnLight}`} data-mag>{c.start} <span className={s.arr}>→</span></Link>
                <a href="#so" className={`${s.btn} ${s.btnGhost}`} data-mag>{h.how}</a>
              </div>
              <span className={s.trust}>{h.trust}</span>
            </div>
          </div>
          <div className={`${s.cue} ${s.fadeIn}`} style={{ "--d": ".9s" } as React.CSSProperties} aria-hidden="true"><span />{h.cue}</div>
        </div>
      </section>

      {/* Sternenreise */}
      <div id="so">
        <SiteJourney label={h.journeyLabel} railLabel={h.railLabel} chapters={h.chapters} />
      </div>

      {/* Worum es uns geht: Marias Satz, gross und mitten im Polarlicht */}
      <section className={s.statement} data-stage aria-labelledby="why-title">
        <div className={s.wrap}>
          <p className={s.kick} data-r>{c.bridge.label}</p>
          <h2 id="why-title" className={s.statementTitle} data-r>
            <span>{c.bridge.lines[0]}</span>
            <em className={`${s.serif} ${s.glowText}`}>{c.bridge.lines[1]}</em>
          </h2>
          <div className={s.statementText}>
            {c.bridge.paragraphs.map((text) => <p key={text} data-r>{text}</p>)}
          </div>
        </div>
      </section>

      {/* Kommt dir das bekannt vor? Saetze, die in fast jedem Team fallen, als langsam laufendes Band */}
      <section className={s.band} data-stage aria-labelledby="band-title">
        <div className={s.wrap}>
          <p id="band-title" className={`${s.kick} ${s.center}`} data-r>{h.band.label}</p>
        </div>
        <div className={s.marquee}>
          <ul className={s.marqueeTrack}>
            {h.band.items.map((quote) => <li key={quote}>{quote}</li>)}
          </ul>
          <ul className={s.marqueeTrack} aria-hidden="true">
            {h.band.items.map((quote) => <li key={quote}>{quote}</li>)}
          </ul>
        </div>
        <div className={s.wrap}>
          <p className={s.bandAfter} data-r>{h.band.after}</p>
        </div>
      </section>

      {/* Werkzeug */}
      <section className={s.tool} aria-labelledby="tool-title">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="tool-title" className={s.big} data-r>{h.tool.title} <em className={s.serif}>{h.tool.accent}</em></h2>
            <p className={s.lead} data-r>{h.tool.text}</p>
          </div>
          <div className={s.stage3d}>
            <div className={s.device} data-tilt role="img" aria-label={h.tool.windowLabel}>
              <div className={s.winIn} aria-hidden="true">
                <div className={s.bar}><i /><i /><i /><span>{h.tool.url}</span></div>
                <div className={s.app}>
                  <div className={s.side}>
                    {h.tool.side.map((item, i) => <span key={item} aria-current={i === 1 ? "true" : undefined}>{item}</span>)}
                  </div>
                  <div className={s.pane}>
                    <h3 className={s.paneTitle}>{h.tool.pane}</h3>
                    <div className={s.muted}>{h.tool.meta}</div>
                    <div className={s.cards2}>
                      <div className={`${s.cd} ${s.cdA}`}><div className={s.cdT}>{h.tool.alike.t}</div><p>{h.tool.alike.p}</p></div>
                      <div className={`${s.cd} ${s.cdB}`}><div className={s.cdT}>{h.tool.differ.t}</div><p>{h.tool.differ.p}</p></div>
                    </div>
                    <div className={s.ask}><b>{h.tool.askLabel}</b> {h.tool.ask}</div>
                    <div className={s.hand}><span>{h.tool.hand}</span><span>{h.tool.handCta}</span></div>
                  </div>
                </div>
              </div>
            </div>
            <p className={`${s.ex} ${s.center}`}>{h.tool.note}</p>
          </div>
        </div>
      </section>

      {/* Tueren */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="doors-title">
        <div className={s.wrap}>
          <div className={s.doorsTop}>
            <h2 id="doors-title" className={s.big} data-r>{h.doors.title} <em className={s.serif}>{h.doors.accent}</em></h2>
            <p className={s.lead} data-r>{h.doors.text}</p>
          </div>
          <div>
            {doors.map((door) => (
              <Link key={door.href} href={door.href} className={s.door} data-glow data-r>
                <span className={s.doorName}>{door.name}</span>
                <span className={s.doorText}><b>{door.title}</b>{door.text}</span>
                <span className={s.doorGo} aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Maria */}
      <section className={`${s.dk} ${s.pad}`} aria-label={h.maria.label}>
        <div className={`${s.wrap} ${s.portraitGrid}`}>
          <figure className={s.photo} data-r>
            <Image src="/brand/maria.jpg" alt={h.maria.photoAlt} fill sizes="(min-width: 980px) 40vw, 100vw" data-parallax="" />
            <figcaption>{h.maria.caption}</figcaption>
          </figure>
          <div>
            <blockquote className={s.quote} data-words><Words text={quote} /></blockquote>
            <div className={s.by} data-r><b>{h.maria.name}</b>{h.maria.role}</div>
            <Link href="/maria-schulz" className={s.link} data-r>{h.maria.more} <span className={s.arr}>→</span></Link>
          </div>
        </div>
      </section>

      {/* Workshops: nur, wenn das Team die Workshop-Seite geoeffnet hat */}
      {workshops.length > 0 && (
        <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="ws-title">
          <div className={`${s.wrap} ${s.head}`} style={{ marginBottom: 0 }}>
            <h2 id="ws-title" className={s.big} data-r>{h.workshops.title} <em className={s.serif}>{h.workshops.accent}</em></h2>
            <p className={s.lead} data-r>{h.workshops.text}</p>
          </div>
          <WorkshopStrip
            label={h.workshops.stripLabel}
            prev={h.workshops.prev}
            next={h.workshops.next}
            items={workshops.map((offer, i) => ({
              href: offerPath(offer.slug),
              tag: offer.area ? psychologyPage.areaCopy[offer.area].name : "",
              title: offer.title,
              foot: h.workshops.formats,
              more: h.workshops.view,
              dark: i % 3 === 0,
            }))}
          >
            <Link href={`${PUBLIC_BASE}#anfrage`} className={`${s.btn} ${s.btnDark}`} data-mag>{h.workshops.cta} <span className={s.arr}>→</span></Link>
            <Link href={`${PUBLIC_BASE}/themen`} className={s.link} style={{ marginTop: 0 }}>{h.workshops.all} <span className={s.arr}>→</span></Link>
          </WorkshopStrip>
          <div className={s.wrap}>
            <div className={s.steps}>
              {h.workshops.steps.map((step) => <div key={step.t} data-r><b>{step.t}</b><p>{step.p}</p></div>)}
            </div>
          </div>
        </section>
      )}

      {/* Abschluss und Zugang */}
      <section className={s.final} data-stage aria-labelledby="closing-title">
        <div className={s.wrap}>
          <h2 id="closing-title" className={s.finalTitle} data-r>{c.closing.title[0]} <em className={s.serif}>{c.closing.title[1]}</em></h2>
          <p className={s.finalText} data-r>{h.final.text}</p>
          <div className={s.finalBtns} data-r>
            <Link href="/start" className={`${s.btn} ${s.btnLight}`} data-mag>{c.start} <span className={s.arr}>→</span></Link>
            <Link href="/login" className={`${s.btn} ${s.btnGhost}`} data-mag>{c.login}</Link>
          </div>
          <div id="zugang" className={s.access} data-r>
            <b>{c.closing.accessTitle}</b>
            <p>{c.closing.accessText} <span className={s.mail}>{BETA_ACCESS_REQUEST_EMAIL}</span></p>
            <a href={getBetaAccessRequestHref()} className={`${s.btn} ${s.btnGhost}`}>{c.closing.accessCta}</a>
          </div>
        </div>
      </section>

      <JsonLd data={pageGraph(getPublicAppOrigin(), locale)} />
    </SiteShell>
  );
}
