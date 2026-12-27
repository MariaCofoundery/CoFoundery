import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { TopicPicker } from "@/components/site/TopicPicker";
import s from "@/components/site/site.module.css";
import { FREE_NOW, getHomepageContent } from "@/data/homepage";
import { BETA_ACCESS_REQUEST_EMAIL, getBetaAccessRequestHref } from "@/features/auth/betaAccess";
import { BRAND_NAME } from "@/features/brand";
import { JsonLd } from "@/features/seo/JsonLd";
import { DEFAULT_OG_IMAGE, faqLd, pageGraph } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const f = getHomepageContent(locale).founders;
  return {
    title: f.seoTitle, description: f.seoDescription,
    applicationName: BRAND_NAME,
    alternates: { canonical: "/fuer-gruendende" },
    openGraph: { title: f.seoTitle, description: f.seoDescription, type: "website", url: "/fuer-gruendende", siteName: BRAND_NAME, locale: locale === "en" ? "en_US" : "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: f.seoTitle, description: f.seoDescription, images: [DEFAULT_OG_IMAGE.url] },
  };
}

const TONE: Record<string, string> = { violet: "tagV", amber: "tagV", blue: "tagC", teal: "tagC" };

/**
 * Fuer Gruendende: alles, was frueher auf der Startseite im Detail stand. Find und Align mit Beispielfenstern,
 * Founder-Setup-Themen zum Antippen, Connect, was man am Ende in der Hand hat, Fragen (auch als strukturierte
 * Daten), Abschluss mit Zugang. Alle Beispiele sind erfunden und so beschriftet.
 */
export default async function FoundersPage() {
  const locale = await getRequestLocale();
  const c = getHomepageContent(locale);
  const f = c.founders;
  const find = c.overview.find;
  const align = c.overview.align;
  const connect = c.net.connect;

  return (
    <SiteShell stage={0.55}>
      {/* Buehne */}
      <section className={`${s.hero} ${s.heroSub}`} data-stage aria-labelledby="hero-title">
        <div className={s.wrap}>
          <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}><i />{f.crumb}</p>
          <h1 id="hero-title" className={s.h1}>
            <span className={s.line}><span>{f.headline[0]}</span></span>
            <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{f.headline[1]}</em></span></span>
          </h1>
          <div className={s.heroRow}>
            <p className={`${s.heroSubText} ${s.fadeIn}`}>{c.overview.sub}</p>
            <div className={`${s.cta} ${s.fadeIn}`} style={{ "--d": ".55s" } as React.CSSProperties}>
              <div className={s.ctaBtns}>
                <Link href="/start" className={`${s.btn} ${s.btnLight}`} data-mag>{c.start} <span className={s.arr}>→</span></Link>
                <a href="#bereiche" className={`${s.btn} ${s.btnGhost}`} data-mag>{f.areasCta}</a>
              </div>
              <span className={s.trust}>{FREE_NOW[locale === "en" ? "en" : "de"]} {f.code}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Find und Align */}
      <section id="bereiche" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="areas-title">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="areas-title" className={s.big} data-r>{f.areasTitle} <em className={s.serif}>{f.areasAccent}</em></h2>
            <p className={s.lead} data-r>{f.areasText}</p>
          </div>

          <div className={s.feat}>
            <div data-r>
              <p className={s.kick}>{find.label}</p>
              <h3 className={s.featTitle}>{f.findTitle} <em className={s.serif}>{f.findAccent}</em></h3>
              <p className={s.tx}>{find.text}</p>
              <ul className={s.ticks}>{find.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={find.windowLabel}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{find.bar} · {find.barPage}</span></div>
                  <div className={s.winBody}>
                    <div className={s.winTitle}>{find.bannerTitle}</div>
                    <div className={s.muted}>{find.bannerText}</div>
                    {find.people.map((person) => (
                      <div key={person.name} className={s.row}>
                        <span><b>{person.name}</b> {person.seeks}</span>
                        <span className={`${s.tag} ${s[TONE[person.tone]]}`}>{person.chips.slice(0, 2).join(" · ")}</span>
                      </div>
                    ))}
                    <div className={s.muted}>{find.note}</div>
                  </div>
                </div>
              </div>
              <p className={s.ex}>{f.findExample}</p>
            </div>
          </div>

          <div className={`${s.feat} ${s.featRev}`}>
            <div data-r>
              <p className={s.kick}>{align.label}</p>
              <h3 className={s.featTitle}>{f.alignTitle} <em className={s.serif}>{f.alignAccent}</em></h3>
              <p className={s.tx}>{align.text}</p>
              <ul className={s.ticks}>{align.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={align.windowLabel}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{align.bar} · {align.barPage}</span></div>
                  <div className={s.winBody}>
                    <div className={s.winTitle}>{align.heroTitle}</div>
                    {align.rows.map((row) => (
                      <div key={row.label} className={`${s.row} ${s.rowCol}`}>
                        <span className={s.muted}>{row.label}</span>
                        <span><b>{align.names[0]}:</b> {row.a}</span>
                        <span><b>{align.names[1]}:</b> {row.b}</span>
                      </div>
                    ))}
                    <div className={s.row}><span>{align.both.text}</span><span className={`${s.tag} ${s.tagC}`}>{align.both.tag}</span></div>
                    <div className={s.ask}><b>{f.askLabel}</b> {align.ask}</div>
                  </div>
                </div>
              </div>
              <p className={s.ex}>{f.alignExample}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Founder Setup */}
      <section className={`${s.dk2} ${s.pad}`} aria-labelledby="setup-title">
        <TopicPicker topics={c.setup.topics} label={f.setupLabel} note={`${c.setup.note} ${f.setupCount}`}>
          <p className={s.kick} data-r>{c.setup.label}</p>
          <h2 id="setup-title" className={s.big} data-r>{f.setupTitle} <em className={s.serif}>{f.setupAccent}</em></h2>
          <p className={s.lead} style={{ marginTop: 28 }} data-r>{f.setupIntro}</p>
        </TopicPicker>
      </section>

      {/* Connect und Ergebnisse */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="connect-title">
        <div className={s.wrap}>
          <div className={s.feat} style={{ paddingTop: 0 }}>
            <div data-r>
              <p className={s.kick}>{connect.label}</p>
              <h3 id="connect-title" className={s.featTitle}>{f.connectTitle} <em className={s.serif}>{f.connectAccent}</em></h3>
              <p className={s.tx}>{f.connectText}</p>
              <Link href="/netzwerk" className={s.link}>{f.connectMore} <span className={s.arr}>→</span></Link>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={connect.windowLabel}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{connect.bar}</span></div>
                  <div className={s.winBody}>
                    {connect.rows.slice(0, 3).map((row) => (
                      <div key={row.title} className={s.row}>
                        <span><b>{row.title}</b><br /><span className={s.muted}>{row.meta}</span></span>
                        <span className={`${s.tag} ${row.tone === "seek" ? s.tagV : row.tone === "offer" ? s.tagC : s.tagG}`}>{row.kind}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className={s.ex}>{f.connectExample}</p>
            </div>
          </div>

          <h2 className={s.big} style={{ marginTop: 110 }} data-r>{f.outcomesTitle} <em className={s.serif}>{f.outcomesAccent}</em></h2>
          <div className={s.grid3} style={{ marginTop: 48 }}>
            {c.outcomes.items.map((item, i) => (
              <div key={item.title} className={s.card} data-glow data-r>
                <span className={s.num}>{f.numbers[i]}</span>
                <h3 className={s.cardTitle}>{item.title}</h3>
                <p className={s.cardText}>{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Haeufige Fragen */}
      <section className={`${s.lt} ${s.padS}`} data-light style={{ paddingTop: 0 }} aria-labelledby="faq-title">
        <div className={s.wrap}>
          <h2 id="faq-title" className={s.big} style={{ marginBottom: 40 }} data-r>{f.faqTitle} <em className={s.serif}>{f.faqAccent}</em></h2>
          <div className={s.faq}>
            {c.faq.items.map((item) => (
              <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
            ))}
          </div>
        </div>
      </section>

      {/* Abschluss und Zugang */}
      <section className={s.final} data-stage aria-labelledby="closing-title">
        <div className={s.wrap}>
          <h2 id="closing-title" className={s.finalTitle} data-r>{c.closing.title[0]} <em className={s.serif}>{c.closing.title[1]}</em></h2>
          <p className={s.finalText} data-r>{c.home.final.text}</p>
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

      {/* Strukturierte Daten: die Fragen genau wie oben sichtbar */}
      <JsonLd data={pageGraph(getPublicAppOrigin(), locale, [faqLd(c.faq.items)])} />
    </SiteShell>
  );
}
