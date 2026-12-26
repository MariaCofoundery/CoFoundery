import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { HomepageNav } from "@/components/marketing/HomepageNav";
import styles from "@/components/marketing/homepage.module.css";
import ps from "@/components/marketing/psychology.module.css";
import { getHomepageContent } from "@/data/homepage";
import { psychologyPage } from "@/data/psychologyPage";
import { BRAND_NAME } from "@/features/brand";
import { getRequestLocale } from "@/i18n/getLocale";

/** Rahmen der oeffentlichen Workshop-Seiten: Navigation und Fusszeile wie auf der Startseite, Inhalt auf Deutsch. */
export async function PublicShell({ children }: { children: ReactNode }) {
  const locale = await getRequestLocale();
  const home = getHomepageContent(locale);
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#inhalt">{home.skip}</a>
      <HomepageNav />
      <main id="inhalt" tabIndex={-1} lang="de" className={ps.page}>
        {locale === "en" ? <p lang="en" className={`${ps.wrap} ${ps.english}`} style={{ paddingTop: 16 }}>{psychologyPage.englishNote}</p> : null}
        {children}
      </main>
      <footer className={`${styles.container} ${styles.footer}`}>
        <div><Link href="/" className={styles.footerBrand}><BrandLogo className={styles.footerLogo} claim claimClassName={styles.footerClaimText} sizes="208px" /></Link><p>{home.footer}</p><span>© 2026 {BRAND_NAME}</span></div>
        <nav aria-label={home.legal}><Link href="/impressum">{home.legal}</Link><Link href="/datenschutz">{home.privacy}</Link><Link href="/kodex">Kodex</Link><Link href="/maria-schulz">Maria Schulz</Link><Link href="/blog">Blog</Link></nav>
      </footer>
    </div>
  );
}
