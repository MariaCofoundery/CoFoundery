import type { Metadata } from "next";
import Link from "next/link";
import { Accent } from "@/components/site/Accent";
import { SiteShell } from "@/components/site/SiteShell";
import s from "@/components/site/site.module.css";
import { getHomepageContent } from "@/data/homepage";
import { getNetworkPageContent } from "@/data/networkPage";
import { BETA_ACCESS_REQUEST_EMAIL, getBetaAccessRequestHref } from "@/features/auth/betaAccess";
import { BRAND_NAME } from "@/features/brand";
import { JsonLd } from "@/features/seo/JsonLd";
import { DEFAULT_OG_IMAGE, faqLd, pageGraph } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const content = getNetworkPageContent(locale);
  return {
    title: content.seoTitle, description: content.seoDescription,
    applicationName: BRAND_NAME,
    alternates: { canonical: "/netzwerk" },
    openGraph: { title: content.seoTitle, description: content.seoDescription, type: "website", url: "/netzwerk", siteName: BRAND_NAME, locale: locale === "en" ? "en_US" : "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: content.seoTitle, description: content.seoDescription, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * Connect (/netzwerk), seit 28.12.2026 im Erscheinungsbild der oeffentlichen Seiten. Einstellen, Finden, Dranbleiben
 * mit Beispielfenstern (erfundene Eintraege), drei Schritte, Fragen, Abschluss mit Zugang. Connect ist fuer alle, nicht
 * nur fuer Gruendende. Investment und Nachfolge werden hier bewusst nicht beworben; oeffentliche Sichtbarkeit wird
 * nicht versprochen (in der App "derzeit nicht verfuegbar").
 */
export default async function NetworkPage() {
  const locale = await getRequestLocale();
  const c = getNetworkPageContent(locale);
  const home = getHomepageContent(locale);
  const f = c.features;
  const connect = home.net.connect;

  return (
    <SiteShell stage={0.85}>
      {/* Buehne */}
      <section className={`${s.hero} ${s.heroSub}`} data-stage aria-labelledby="net-title">
        <div className={s.wrap}>
          <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}><i />{c.hero.label}</p>
          <h1 id="net-title" className={s.h1}>
            <span className={s.line}><span>{c.hero.title[0]}</span></span>
            <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{c.hero.title[1]}</em></span></span>
          </h1>
          <div className={s.heroRow}>
            <p className={`${s.heroSubText} ${s.fadeIn}`}>{c.hero.sub}</p>
            <div className={`${s.cta} ${s.fadeIn}`} style={{ "--d": ".55s" } as React.CSSProperties}>
              <div className={s.ctaBtns}>
                <Link href="/start" className={`${s.btn} ${s.btnLight}`} data-mag>{home.start} <span className={s.arr}>→</span></Link>
                <a href="#zugang" className={`${s.btn} ${s.btnGhost}`} data-mag>{c.hero.access}</a>
              </div>
              <span className={s.trust}>{c.hero.price} {c.hero.fine}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Einstellen, Finden, Dranbleiben */}
      <section id="was" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="net-features-title">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="net-features-title" className={s.big} data-r><Accent text={f.title} accent={f.accent} /></h2>
            <p className={s.lead} data-r>{f.intro}</p>
          </div>

          <div className={s.feat}>
            <div data-r>
              <p className={s.kick}>{f.post.label}</p>
              <h3 className={s.featTitle}><Accent text={f.post.title} accent={f.post.accent} /></h3>
              <p className={s.tx}>{f.post.text}</p>
              <ul className={s.ticks}>{f.post.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={f.post.windowLabel}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{f.post.bar} · {f.post.barPage}</span></div>
                  <div className={s.winBody}>
                    <div className={s.chips}>{f.post.kinds.map((kind, i) => <span key={kind} className={`${s.tag} ${i === 2 ? s.tagV : s.tagG}`}>{kind}</span>)}</div>
                    <div className={s.winTitle}>{f.post.question}</div>
                    <div className={s.row} style={{ minHeight: 96, alignItems: "flex-start" }}>{f.post.sample}</div>
                    <span className={`${s.btn} ${s.btnDark}`} style={{ alignSelf: "flex-start", minHeight: 42 }}>{f.post.publish}</span>
                  </div>
                </div>
              </div>
              <p className={s.ex}>{f.post.example}</p>
            </div>
          </div>

          <div className={`${s.feat} ${s.featRev}`}>
            <div data-r>
              <p className={s.kick}>{f.find.label}</p>
              <h3 className={s.featTitle}><Accent text={f.find.title} accent={f.find.accent} /></h3>
              <p className={s.tx}>{f.find.text}</p>
              <ul className={s.ticks}>{f.find.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={connect.windowLabel}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{connect.bar}</span></div>
                  <div className={s.winBody}>
                    {connect.rows.map((row) => (
                      <div key={row.title} className={s.row}>
                        <span><b>{row.title}</b><br /><span className={s.muted}>{row.meta}</span></span>
                        <span className={`${s.tag} ${row.tone === "seek" ? s.tagV : row.tone === "offer" ? s.tagC : s.tagG}`}>{row.kind}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className={s.ex}>{f.find.example}</p>
            </div>
          </div>

          <div className={s.feat}>
            <div data-r>
              <p className={s.kick}>{f.alert.label}</p>
              <h3 className={s.featTitle}><Accent text={f.alert.title} accent={f.alert.accent} /></h3>
              <p className={s.tx}>{f.alert.text}</p>
              <ul className={s.ticks}>{f.alert.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={f.alert.windowLabel}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{f.alert.bar} · {f.alert.barPage}</span></div>
                  <div className={s.winBody}>
                    <span className={s.muted}>{f.alert.question}</span>
                    <div className={s.row}>{f.alert.sample}</div>
                    <span className={s.muted}>{f.alert.placeLabel}</span>
                    <div className={s.row}>{f.alert.place}</div>
                    <span className={`${s.btn} ${s.btnDark}`} style={{ alignSelf: "flex-start", minHeight: 42 }}>{f.alert.save}</span>
                    <span className={s.muted}>{f.alert.note}</span>
                  </div>
                </div>
              </div>
              <p className={s.ex}>{f.alert.example}</p>
            </div>
          </div>
        </div>
      </section>

      {/* So startest du */}
      <section className={`${s.dk2} ${s.pad}`} aria-labelledby="net-steps-title">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="net-steps-title" className={s.big} data-r><Accent text={c.steps.title} accent={c.steps.accent} /></h2>
            <p className={s.lead} data-r>{c.steps.lead}</p>
          </div>
          <ol className={s.grid3} style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {c.steps.items.map((step, i) => (
              <li key={step.title} className={s.card} data-glow data-r>
                <span className={s.num}>{c.steps.numbers[i]}</span>
                <h3 className={s.cardTitle}>{step.title}</h3>
                <p className={s.cardText}>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Fragen */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="net-faq-title">
        <div className={s.wrap}>
          <h2 id="net-faq-title" className={s.big} style={{ marginBottom: 40 }} data-r><Accent text={c.faq.title} accent={c.faq.accent} /></h2>
          <div className={s.faq}>
            {c.faq.items.map((item) => (
              <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
            ))}
          </div>
        </div>
      </section>

      {/* Abschluss und Zugang */}
      <section className={s.final} data-stage aria-labelledby="net-closing-title">
        <div className={s.wrap}>
          <h2 id="net-closing-title" className={s.finalTitle} data-r>{c.closing.title[0]} <em className={s.serif}>{c.closing.title[1]}</em></h2>
          <div className={s.finalBtns} data-r>
            <Link href="/start" className={`${s.btn} ${s.btnLight}`} data-mag>{home.start} <span className={s.arr}>→</span></Link>
            <Link href="/login" className={`${s.btn} ${s.btnGhost}`} data-mag>{home.login}</Link>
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
