import type { Metadata } from "next";
import Link from "next/link";
import { Accent } from "@/components/site/Accent";
import { SiteShell } from "@/components/site/SiteShell";
import s from "@/components/site/site.module.css";
import { getAdvisorPageContent } from "@/data/advisorPage";
import { BETA_ACCESS_REQUEST_EMAIL, getBetaAccessRequestHref } from "@/features/auth/betaAccess";
import { BRAND_NAME } from "@/features/brand";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { PUBLIC_BASE } from "@/features/offers/publicOfferModel";
import { JsonLd } from "@/features/seo/JsonLd";
import { DEFAULT_OG_IMAGE, faqLd, pageGraph } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const content = getAdvisorPageContent(locale);
  return {
    title: content.seoTitle, description: content.seoDescription,
    applicationName: BRAND_NAME,
    alternates: { canonical: "/fuer-programme" },
    openGraph: { title: content.seoTitle, description: content.seoDescription, type: "website", url: "/fuer-programme", siteName: BRAND_NAME, locale: locale === "en" ? "en_US" : "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: content.seoTitle, description: content.seoDescription, images: [DEFAULT_OG_IMAGE.url] },
  };
}

const TASK_TONE = { due: "tagV", open: "tagG", done: "tagC" } as const;
const EVENT_TONE = ["tagC", "tagV", "tagG"] as const;

/**
 * Fuer Programme (bis 28.12.2026 /fuer-advisor, die alte Adresse leitet dauerhaft hierher). Advisor, Mentor:innen
 * und Accelerator: Teamraum und Programm mit Beispielfenstern (erfundene Daten), getrennte Freigaben, drei Schritte,
 * Workshop-Reihe (nur bei offenem Katalog), Fragen, Abschluss mit Gespraechsangebot und Zugang. Kein Preis, kein Score.
 */
export default async function ProgramsPage() {
  const [locale, catalog] = await Promise.all([getRequestLocale(), getPublicCatalog()]);
  const c = getAdvisorPageContent(locale);
  const f = c.features;
  const talkHref = `mailto:${BETA_ACCESS_REQUEST_EMAIL}?subject=${encodeURIComponent(c.talk.subject)}&body=${encodeURIComponent(c.talk.body)}`;

  return (
    <SiteShell stage={0.35}>
      {/* Buehne */}
      <section className={`${s.hero} ${s.heroSub}`} data-stage aria-labelledby="adv-title">
        <div className={s.wrap}>
          <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}><i />{c.hero.label}</p>
          <h1 id="adv-title" className={`${s.h1} ${s.h1Long}`}>
            <span className={s.line}><span>{c.hero.title[0]}</span></span>
            <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{c.hero.title[1]}</em></span></span>
          </h1>
          <div className={s.heroRow}>
            <p className={`${s.heroSubText} ${s.fadeIn}`}>{c.hero.sub}</p>
            <div className={`${s.cta} ${s.fadeIn}`} style={{ "--d": ".55s" } as React.CSSProperties}>
              <div className={s.ctaBtns}>
                <Link href="/start" className={`${s.btn} ${s.btnLight}`} data-mag>{c.hero.primary} <span className={s.arr}>→</span></Link>
                <a href={talkHref} className={`${s.btn} ${s.btnGhost}`} data-mag>{c.talk.cta}</a>
              </div>
              <span className={s.trust}>{c.hero.price} {c.hero.fine}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Teams und Programm */}
      <section id="was" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="adv-features-title">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="adv-features-title" className={s.big} data-r><Accent text={f.title} accent={f.accent} /></h2>
            <p className={s.lead} data-r>{f.intro}</p>
          </div>

          <div className={s.feat}>
            <div data-r>
              <p className={s.kick}>{f.team.label}</p>
              <h3 className={s.featTitle}><Accent text={f.team.title} accent={f.team.accent} /></h3>
              <p className={s.tx}>{f.team.text}</p>
              <ul className={s.ticks}>{f.team.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={f.team.windowLabel}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{f.team.bar} · {f.team.barPage}</span></div>
                  <div className={s.winBody}>
                    <div className={s.row} style={{ background: "none", boxShadow: "none", padding: 0 }}>
                      <span className={s.winTitle}>{f.team.title2}</span>
                      <span className={`${s.tag} ${s.tagV}`}>{f.team.comment}</span>
                    </div>
                    {f.team.tasks.map((task) => (
                      <div key={task.title} className={s.row}>
                        <span><b>{task.title}</b> · {task.who}</span>
                        <span className={`${s.tag} ${s[TASK_TONE[task.tone]]}`}>{task.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className={s.ex}>{f.team.example}</p>
            </div>
          </div>

          <div className={`${s.feat} ${s.featRev}`}>
            <div data-r>
              <p className={s.kick}>{f.program.label}</p>
              <h3 className={s.featTitle}><Accent text={f.program.title} accent={f.program.accent} /></h3>
              <p className={s.tx}>{f.program.text}</p>
              <div className={s.chips} style={{ marginTop: 26 }}>{f.program.formats.map((format) => <span key={format} className={s.chip}>{format}</span>)}</div>
            </div>
            <div data-r>
              <div className={s.win} role="img" aria-label={f.program.windowLabel}>
                <div className={s.winIn} aria-hidden="true">
                  <div className={s.bar}><i /><i /><i /><span>{f.program.bar} · {f.program.barPage}</span></div>
                  <div className={s.winBody}>
                    <div className={s.winTitle}>{f.program.title2}</div>
                    {f.program.events.map((event, i) => (
                      <div key={event.title} className={s.row}>
                        <span><span className={s.muted} style={{ display: "inline-block", width: 86 }}>{event.when}</span><b>{event.title}</b></span>
                        <span className={`${s.tag} ${s[EVENT_TONE[i % 3]]}`}>{event.kind}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className={s.ex}>{f.program.example}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Freigaben */}
      <section className={`${s.dk2} ${s.pad}`} aria-labelledby="adv-shares-title">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="adv-shares-title" className={s.big} data-r><Accent text={f.shares.title} accent={f.shares.accent} /></h2>
            <p className={s.lead} data-r>{f.shares.text}</p>
          </div>
          <div className={s.grid3} aria-label={f.shares.example}>
            {f.shares.cards.map((card) => (
              <div key={card.title} className={s.card} data-glow data-r>
                <span className={`${s.tag} ${card.shared ? s.tagC : s.tagG} ${s.cardTag}`}>{card.tag}</span>
                <h3 className={s.cardTitle}>{card.title}</h3>
                <p className={s.cardText}>{card.text}</p>
              </div>
            ))}
          </div>
          <ul className={s.ticks} style={{ marginTop: 44, color: "#d7d3f5" }} data-r>{f.shares.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
          <p className={s.ex}>{f.shares.example}</p>
        </div>
      </section>

      {/* So startest du */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="adv-steps-title">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="adv-steps-title" className={s.big} data-r><Accent text={c.steps.title} accent={c.steps.accent} /></h2>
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
          {catalog.open ? (
            <Link href={`${PUBLIC_BASE}#programme`} className={s.bookCard} data-r>
              <span><small>{c.workshops.label}</small><b>{c.workshops.title}</b></span>
              <span className={`${s.btn} ${s.btnLight}`}>{c.workshops.cta} <span className={s.arr}>→</span></span>
            </Link>
          ) : null}
        </div>
      </section>

      {/* Fragen */}
      <section className={`${s.lt} ${s.padS}`} data-light style={{ paddingTop: 0 }} aria-labelledby="adv-faq-title">
        <div className={s.wrap}>
          <h2 id="adv-faq-title" className={s.big} style={{ marginBottom: 40 }} data-r><Accent text={c.faq.title} accent={c.faq.accent} /></h2>
          <div className={s.faq}>
            {c.faq.items.map((item) => (
              <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
            ))}
          </div>
        </div>
      </section>

      {/* Abschluss: Gespraech und Zugang */}
      <section id="gespraech" className={s.final} data-stage aria-labelledby="adv-closing-title">
        <div className={s.wrap}>
          <h2 id="adv-closing-title" className={s.finalTitle} data-r>{c.closing.title[0]} <em className={s.serif}>{c.closing.title[1]}</em></h2>
          <p className={s.finalText} data-r>{c.talk.title} {c.talk.text}</p>
          <div className={s.finalBtns} data-r>
            <a href={talkHref} className={`${s.btn} ${s.btnLight}`} data-mag>{c.talk.cta} <span className={s.arr}>→</span></a>
            <Link href="/start" className={`${s.btn} ${s.btnGhost}`} data-mag>{c.hero.primary}</Link>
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
