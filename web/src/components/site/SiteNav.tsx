"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LOCALE_COOKIE_NAME, SUPPORTED_LOCALES, type AppLocale } from "@/i18n/config";
import type { SiteContent, SiteLink } from "@/data/site";
import s from "./site.module.css";

type Props = { c: SiteContent; links: SiteLink[]; locale: AppLocale };

/**
 * Kopfzeile der oeffentlichen Seiten: durchsichtig ueber der Buehne, beim Scrollen mit Glas hinterlegt und ueber
 * hellen Abschnitten (data-light im Inhalt) hell mit dunkler Wortmarke.
 */
export function SiteNav({ c, links, locale }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const nav = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    // Frisch gesucht bei jedem Aufruf: Seiten wie der Friction Check tauschen ihre Abschnitte ohne Seitenwechsel.
    const update = () => {
      el.toggleAttribute("data-solid", window.scrollY > 40);
      el.toggleAttribute("data-light", Array.from(document.querySelectorAll("main [data-light]")).some((section) => {
        const r = section.getBoundingClientRect();
        return r.top < 38 && r.bottom > 38;
      }));
    };
    update();
    // Abschnittswechsel ohne Scrollen (Friction Check: Start -> Fragen -> Ergebnis) melden sich per Ereignis.
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("site:sections", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("site:sections", update);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    const onResize = () => { if (window.innerWidth > 1080) setOpen(false); };
    // Wer bei offenem Menue weiterscrollt, will die Seite lesen, nicht das Menue.
    const onScroll = () => setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  const chooseLocale = (next: AppLocale) => {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(next)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  const current = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const close = () => setOpen(false);

  return (
    <header ref={nav} className={s.nav} data-open={open ? "" : undefined}>
      <div className={`${s.wrap} ${s.navRow}`}>
        <Link href="/" className={s.logo} aria-label={c.home}>
          <Image className={s.logoDark} src="/brand/made2found-logo-on-dark.png" alt="Made2Found" width={2000} height={500} priority sizes="148px" />
          <Image className={s.logoLight} src="/brand/made2found-logo-on-light.png" alt="" width={2000} height={500} sizes="148px" />
        </Link>
        <nav className={s.links} aria-label={c.navigation}>
          {links.map((link) => (
            <Link key={link.href} href={link.href} aria-current={current(link.href) ? "page" : undefined}>{link.label}</Link>
          ))}
        </nav>
        <div className={s.lang} role="group" aria-label={c.language}>
          {SUPPORTED_LOCALES.map((item) => (
            <button key={item} type="button" className={s.langBtn} aria-pressed={item === locale} onClick={() => chooseLocale(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <Link href="/login" className={s.navQuiet}>{c.login}</Link>
        <Link href="/start" className={`${s.btn} ${s.btnLight} ${s.navBtn}`} data-mag>{c.start}</Link>
        <button ref={menuButton} type="button" className={s.menu} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((value) => !value)}>
          {open ? c.close : c.menu}
        </button>
      </div>
      <div id="site-menu" className={s.mobile} hidden={!open}>
        <nav aria-label={c.navigation} style={{ display: "contents" }}>
          {links.map((link) => (
            <Link key={link.href} href={link.href} onClick={close} aria-current={current(link.href) ? "page" : undefined}>{link.label}</Link>
          ))}
        </nav>
        <div className={s.mobileActions}>
          <Link href="/start" className={`${s.btn} ${s.btnLight}`} onClick={close}>{c.start}</Link>
          <Link href="/login" className={`${s.btn} ${s.btnGhost}`} onClick={close}>{c.login}</Link>
          <div className={s.langMobile} role="group" aria-label={c.language}>
            {SUPPORTED_LOCALES.map((item) => (
              <button key={item} type="button" className={s.langBtn} aria-pressed={item === locale} onClick={() => chooseLocale(item)}>{item.toUpperCase()}</button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
