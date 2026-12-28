import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Accent } from "@/components/site/Accent";
import { SiteShell, Words } from "@/components/site/SiteShell";
import s from "@/components/site/site.module.css";
import { getExpertsPageContent } from "@/data/expertsPage";
import { BETA_ACCESS_REQUEST_EMAIL, getBetaAccessRequestHref } from "@/features/auth/betaAccess";
import { BRAND_NAME } from "@/features/brand";
import { JsonLd } from "@/features/seo/JsonLd";
import { AUTHOR_PATH, DEFAULT_OG_IMAGE, faqLd, pageGraph } from "@/features/seo/structuredData";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

const APPLY_PATH = "/advisor/anbieten";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const c = getExpertsPageContent(locale);
  return {
    title: c.seoTitle, description: c.seoDescription,
    applicationName: BRAND_NAME,
    alternates: { canonical: "/fuer-fachleute" },
    openGraph: { title: c.seoTitle, description: c.seoDescription, type: "website", url: "/fuer-fachleute", siteName: BRAND_NAME, locale: locale === "en" ? "en_US" : "de_DE", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: c.seoTitle, description: c.seoDescription, images: [DEFAULT_OG_IMAGE.url] },
  };
}

/**
 * Fuer Fachleute (28.12.2026): wer als Fachperson Gruendungsteams helfen will. Warum hier, zehn Themenfelder, drei
 * Stufen, die Zusage, was es kostet (Provision aus features/experts/terms.ts), wer aufnimmt, Fragen, Loslegen.
 * Vorstellen laeuft ueber ein Konto (/advisor/anbieten), nicht ueber ein Formular ohne Konto. Das Beispielprofil ist
 * erfunden und so beschriftet. Fachleute-Profile selbst bleiben nur fuer angemeldete Mitglieder sichtbar.
 */
export default async function ExpertsPage() {
  const locale = await getRequestLocale();
  const c = getExpertsPageContent(locale);
  const p = c.profile;
  const startHref = `/start?next=${encodeURIComponent(APPLY_PATH)}`;
  const loginHref = `/login?next=${encodeURIComponent(APPLY_PATH)}`;

  return (
    <SiteShell stage={0.7}>
      {/* Buehne mit Beispielprofil */}
      <section className={`${s.hero} ${s.heroSub}`} data-stage aria-labelledby="exp-title">
        <div className={`${s.wrap} ${s.heroGrid} ${s.heroPortrait}`}>
          <div>
            <p className={`${s.crumb} ${s.fadeIn}`} style={{ "--d": ".2s" } as React.CSSProperties}><i />{c.hero.label}</p>
            <h1 id="exp-title" className={`${s.h1} ${s.h1Long}`}>
              <span className={s.line}><span>{c.hero.title[0]}</span></span>
              <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{c.hero.title[1]}</em></span></span>
              <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{c.hero.title[2]}</em></span></span>
            </h1>
            <p className={`${s.heroSubText} ${s.fadeIn}`} style={{ marginTop: 34 }}>{c.hero.sub}</p>
            <div className={`${s.cta} ${s.fadeIn}`} style={{ marginTop: 34, "--d": ".55s" } as React.CSSProperties}>
              <div className={s.ctaBtns}>
                <a href="#vorstellen" className={`${s.btn} ${s.btnLight}`} data-mag>{c.hero.primary} <span className={s.arr}>→</span></a>
                <a href="#stufen" className={`${s.btn} ${s.btnGhost}`} data-mag>{c.hero.secondary}</a>
              </div>
              <span className={s.trust}>{c.hero.trust}</span>
            </div>
          </div>
          <div className={s.fadeIn} style={{ "--d": ".4s" } as React.CSSProperties}>
            <div className={s.win} role="img" aria-label={p.windowLabel}>
              <div className={s.winIn} aria-hidden="true">
                <div className={s.winBody}>
                  <div className={s.expHead}>
                    <span className={s.av}>{p.initial}</span>
                    <span><b>{p.name}</b><br /><span className={s.muted}>{p.role}</span></span>
                    <span className={`${s.tag} ${s.tagC}`}>{p.badge}</span>
                  </div>
                  <div className={s.chips}>{p.topics.map((topic) => <span key={topic} className={`${s.tag} ${s.tagG}`}>{topic}</span>)}</div>
                  <div className={s.row}><span><b>{p.office.title}</b><br /><span className={s.muted}>{p.office.text}</span></span></div>
                  <div className={s.row}><span><b>{p.package.title}</b><br /><span className={s.muted}>{p.package.text}</span></span></div>
                  <div className={s.ask}><b>{p.request.label}</b> {p.request.text}</div>
                </div>
              </div>
            </div>
            <p className={s.ex} style={{ textAlign: "right" }}>{p.example}</p>
          </div>
        </div>
      </section>

      {/* Warum hier */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="exp-why">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="exp-why" className={s.big} data-r><Accent text={c.why.title} accent={c.why.accent} /></h2>
            <p className={s.lead} data-r>{c.why.lead}</p>
          </div>
          <ul className={s.grid4} style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {c.why.items.map((item) => (
              <li key={item.title} className={s.card} data-glow data-r>
                <h3 className={s.cardTitle}>{item.title}</h3>
                <p className={s.cardText}>{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Themenfelder */}
      <section className={`${s.dk2} ${s.pad}`} aria-labelledby="exp-topics">
        <div className={`${s.wrap} ${s.split}`}>
          <div>
            <p className={s.kick} data-r>{c.topics.label}</p>
            <h2 id="exp-topics" className={s.big} data-r><Accent text={c.topics.title} accent={c.topics.accent} /></h2>
            <p className={s.tx} style={{ fontSize: 19 }} data-r>{c.topics.text}</p>
          </div>
          <ul className={s.chips} style={{ listStyle: "none", margin: 0, padding: 0, alignSelf: "center" }} data-r>
            {c.topics.items.map((topic) => <li key={topic} className={s.chip}>{topic}</li>)}
          </ul>
        </div>
      </section>

      {/* Drei Stufen */}
      <section id="stufen" className={`${s.lt} ${s.pad}`} data-light aria-labelledby="exp-stages">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="exp-stages" className={s.big} data-r><Accent text={c.stages.title} accent={c.stages.accent} /></h2>
            <p className={s.lead} data-r>{c.stages.lead}</p>
          </div>
          <ol className={s.grid3} style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {c.stages.items.map((stage, i) => (
              <li key={stage.title} className={s.card} data-glow data-r>
                <span className={s.num}>{c.stages.numbers[i]}</span>
                <h3 className={s.cardTitle}>{stage.title}</h3>
                <p className={s.cardText}>{stage.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Zusage */}
      <section className={`${s.dk} ${s.pad}`} aria-labelledby="exp-pledge">
        <div className={`${s.wrap} ${s.split}`}>
          <div>
            <p className={s.kick} data-r>{c.pledge.label}</p>
            <h2 id="exp-pledge" className={s.big} data-r><Accent text={c.pledge.title} accent={c.pledge.accent} /></h2>
            <p className={s.tx} style={{ fontSize: 19 }} data-r>{c.pledge.text}</p>
          </div>
          <ol className={s.pledge} data-r>{c.pledge.items.map((item) => <li key={item}>{item}</li>)}</ol>
        </div>
      </section>

      {/* Was es kostet */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="exp-price">
        <div className={s.wrap}>
          <div className={s.head}>
            <h2 id="exp-price" className={s.big} data-r><Accent text={c.price.title} accent={c.price.accent} /></h2>
            <p className={s.lead} data-r>{c.price.lead}</p>
          </div>
          <div className={s.grid3}>
            {c.price.cards.map((card) => (
              <div key={card.label} className={`${s.card} ${s.priceCard} ${card.highlight ? s.cardDark : ""}`} data-glow data-r>
                <span className={s.muted}>{card.label}</span>
                <div className={s.amt}>{card.amount}</div>
                <p className={s.cardText}>{card.text}</p>
              </div>
            ))}
          </div>
          <p className={s.fine}>{c.price.example}</p>
        </div>
      </section>

      {/* Wer dich aufnimmt */}
      <section className={`${s.dk2} ${s.pad}`} aria-labelledby="exp-maria">
        <div className={`${s.wrap} ${s.portraitGrid}`}>
          <figure className={s.photo} data-r>
            <Image src="/brand/maria.jpg" alt={c.maria.photoAlt} fill sizes="(min-width: 980px) 40vw, 100vw" data-parallax="" />
          </figure>
          <div>
            <p id="exp-maria" className={s.kick} data-r>{c.maria.label}</p>
            <p className={s.quote} data-words><Words text={c.maria.quote} /></p>
            <p className={s.tx} style={{ fontSize: 19, maxWidth: 520 }} data-r>{c.maria.text}</p>
            <Link href={AUTHOR_PATH} className={s.link} data-r>{c.maria.more} <span className={s.arr}>→</span></Link>
          </div>
        </div>
      </section>

      {/* Fragen */}
      <section className={`${s.lt} ${s.pad}`} data-light aria-labelledby="exp-faq">
        <div className={s.wrap}>
          <h2 id="exp-faq" className={s.big} style={{ marginBottom: 40 }} data-r><Accent text={c.faq.title} accent={c.faq.accent} /></h2>
          <div className={s.faq}>
            {c.faq.items.map((item) => (
              <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
            ))}
          </div>
          <Link href="/fuer-programme" className={s.link}>{c.faq.programsLink} <span className={s.arr}>→</span></Link>
        </div>
      </section>

      {/* Loslegen */}
      <section id="vorstellen" className={`${s.dk2} ${s.pad}`} aria-labelledby="exp-join">
        <div className={`${s.wrap} ${s.split}`}>
          <div>
            <p className={s.kick} data-r>{c.join.label}</p>
            <h2 id="exp-join" className={s.big} data-r><Accent text={c.join.title} accent={c.join.accent} /></h2>
            <p className={s.lead} style={{ marginTop: 26 }} data-r>{c.join.text}</p>
            <ul className={s.promise} data-r>{c.join.promises.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
          <div className={s.form} data-r>
            <ol className={s.pledge}>{c.join.steps.map((step) => <li key={step}>{step}</li>)}</ol>
            <div className={s.ctaBtns}>
              <Link href={startHref} className={`${s.btn} ${s.btnLight}`} data-mag>{c.join.primary} <span className={s.arr}>→</span></Link>
              <Link href={loginHref} className={`${s.btn} ${s.btnGhost}`} data-mag>{c.join.login}</Link>
            </div>
            <div id="zugang" className={s.access} style={{ marginTop: 8 }}>
              <b>{c.join.accessTitle}</b>
              <p>{c.join.accessText} <span className={s.mail}>{BETA_ACCESS_REQUEST_EMAIL}</span></p>
              <a href={getBetaAccessRequestHref()} className={`${s.btn} ${s.btnGhost}`}>{c.join.accessCta}</a>
            </div>
          </div>
        </div>
      </section>

      {/* Strukturierte Daten: die Fragen genau wie oben sichtbar */}
      <JsonLd data={pageGraph(getPublicAppOrigin(), locale, [faqLd(c.faq.items)])} />
    </SiteShell>
  );
}
