"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Bewegung der oeffentlichen Seiten, alles ueber data-Attribute im Inhalt:
 *  - data-r        blendet beim Hereinscrollen ein, aber nur, was beim Laden noch nicht im Bild war
 *                  (nie verstecken, was schon sichtbar ist)
 *  - data-glow     Licht folgt dem Zeiger (Karten, Tueren)
 *  - data-mag      Knoepfe folgen dem Zeiger ein Stueck (nur mit Maus)
 *  - data-words    Zitat leuchtet Wort fuer Wort (Woerter als [data-w] im Markup)
 *  - data-tilt     Geraet richtet sich beim Scrollen auf
 *  - data-parallax Bild verschiebt sich leicht
 * Bei "weniger Bewegung" passiert nichts davon; das Stylesheet zeigt dann alles vollstaendig.
 */
export function SiteEffects() {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cleanups: Array<() => void> = [];
    const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void) => {
      target.addEventListener(type, fn as EventListener, { passive: true });
      cleanups.push(() => target.removeEventListener(type, fn as EventListener));
    };

    // Licht folgt dem Zeiger: harmlos, auch bei weniger Bewegung
    document.querySelectorAll<HTMLElement>("[data-glow]").forEach((el) => on(el, "pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--x", `${e.clientX - r.left}px`);
      el.style.setProperty("--y", `${e.clientY - r.top}px`);
    }));
    if (reduce) return () => cleanups.forEach((fn) => fn());

    // Einblenden
    const vh = window.innerHeight;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.removeAttribute("data-pending");
      io.unobserve(e.target);
    }), { threshold: 0.12 });
    document.querySelectorAll<HTMLElement>("main [data-r]").forEach((el) => {
      if (el.getBoundingClientRect().top >= vh * 0.9) {
        el.setAttribute("data-pending", "");
        io.observe(el);
      }
    });
    cleanups.push(() => {
      io.disconnect();
      document.querySelectorAll("[data-pending]").forEach((el) => el.removeAttribute("data-pending"));
    });

    // Magnetische Knoepfe
    if (window.matchMedia("(hover: hover)").matches) document.querySelectorAll<HTMLElement>("[data-mag]").forEach((b) => {
      on(b, "pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px,${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
      });
      on(b, "pointerleave", () => { b.style.transform = ""; });
    });

    // Scrollgetriebenes: Zitat, Geraet, Bilder
    const quotes = Array.from(document.querySelectorAll<HTMLElement>("[data-words]")).map((q) => ({ q, words: Array.from(q.querySelectorAll<HTMLElement>("[data-w]")) }));
    const tilts = Array.from(document.querySelectorAll<HTMLElement>("[data-tilt]"));
    const images = Array.from(document.querySelectorAll<HTMLElement>("[data-parallax]"));
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = window.innerHeight;
      quotes.forEach(({ q, words }) => {
        const k = clamp((h * 0.85 - q.getBoundingClientRect().top) / (h * 0.55));
        const n = Math.round(k * words.length);
        words.forEach((w, i) => w.toggleAttribute("data-on", i < n));
      });
      tilts.forEach((el) => {
        const t = ease(clamp((h - el.getBoundingClientRect().top) / (h * 0.9)));
        el.style.transform = `rotateX(${mix(22, 0, t)}deg) scale(${mix(0.92, 1, t)})`;
      });
      images.forEach((im) => {
        const r = (im.parentElement ?? im).getBoundingClientRect();
        im.style.transform = `scale(1.12) translateY(${(r.top + r.height / 2 - h / 2) * -0.06}px)`;
      });
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    on(window, "scroll", schedule);
    on(window, "resize", schedule);
    cleanups.push(() => cancelAnimationFrame(raf));

    return () => cleanups.forEach((fn) => fn());
  }, [pathname]);

  return null;
}
