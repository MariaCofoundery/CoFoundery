import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { getSiteContent, visibleLinks } from "@/data/site";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { BRAND_NAME } from "@/features/brand";
import { getRequestLocale } from "@/i18n/getLocale";
import { SiteEffects } from "./SiteEffects";
import { SiteNav } from "./SiteNav";
import { SiteSky } from "./SiteSky";
import { instrumentSerif } from "./siteFonts";
import s from "./site.module.css";

type Props = {
  children: React.ReactNode;
  /** Sternbild-Stadium hinter den Buehnen (0 bis 1). Auf der Startseite treibt die Reise den Wert. */
  stage?: number;
  /** Sprache des Inhalts, wenn sie von der eingestellten abweicht (die Workshops laufen nur auf Deutsch). */
  lang?: "de" | "en";
};

/**
 * Rahmen jeder oeffentlichen Seite im neuen Erscheinungsbild: Himmel, Kopfzeile, Inhalt, Fuss, Bewegung.
 * Die Seite liefert nur <main>-Inhalt. Workshop-Links erscheinen erst, wenn das Team die Seite geoeffnet hat.
 */
export async function SiteShell({ children, stage = 0, lang }: Props) {
  const locale = await getRequestLocale();
  const c = getSiteContent(locale);
  const catalog = await getPublicCatalog().catch(() => ({ open: false as const }));
  const links = visibleLinks(c.nav, catalog.open);

  return (
    <div className={`${s.site} ${instrumentSerif.variable}`}>
      <a href="#inhalt" className={s.skip}>{c.skip}</a>
      <SiteSky stage={stage} />
      <SiteNav c={c} links={links} locale={locale} />
      <main id="inhalt" lang={lang}>{children}</main>
      <footer className={s.footer}>
        <div className={s.wrap}>
          <Link href="/" className={s.footBrand} aria-label={c.home}>
            <BrandLogo tone="onDark" claim className={s.footLogo} claimClassName={s.footClaim} sizes="208px" />
          </Link>
          <div className={s.cols}>
            {c.footer.map((col) => (
              <div key={col.title}>
                <b>{col.title}</b>
                {visibleLinks(col.links, catalog.open).map((link) =>
                  link.href.endsWith(".pdf")
                    ? <a key={link.href} href={link.href} target="_blank" rel="noopener">{link.label}</a>
                    : <Link key={link.href} href={link.href}>{link.label}</Link>,
                )}
              </div>
            ))}
          </div>
          <div className={s.mark} aria-hidden="true">{BRAND_NAME}</div>
          <div className={s.legal}>
            <span>© 2026 {BRAND_NAME} · {c.claim}</span>
            <nav aria-label={c.legal[0].label}>
              {c.legal.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
            </nav>
          </div>
        </div>
      </footer>
      <SiteEffects />
    </div>
  );
}

/** Zerlegt einen Satz in Woerter fuer das Wort-fuer-Wort-Leuchten (data-words). */
export function Words({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  return <>{words.map((word, i) => <span key={i} data-w="">{word}{i < words.length - 1 ? " " : ""}</span>)}</>;
}
