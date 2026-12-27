"use client";

import { useEffect, useRef, useState } from "react";
import s from "./site.module.css";

type Props = { id: string; label: string; items: string[]; after: string };

const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * "Kommt dir das bekannt vor?" (Wunsch von Maria, 27.12.2026): ein hoher Abschnitt mit stehender Buehne. Beim
 * Scrollen gleitet ein Satz nach dem anderen waagerecht in die Mitte, nach dem letzten erscheint der Satz danach,
 * dann geht die Seite weiter. Alle Saetze stehen im Markup (Vorlesehilfen lesen sie der Reihe nach).
 * Bei "weniger Bewegung" steht nichts still auf der Buehne: die Saetze stehen einfach untereinander.
 */
export function QuoteScroller({ id, label, items, after }: Props) {
  const section = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const [still, setStill] = useState(false);
  const steps = items.length + 1; // jeder Satz und zum Schluss der Satz danach

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    const el = section.current;
    const vp = viewport.current;
    const list = track.current;
    if (!el || !vp || !list) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - window.innerHeight));
      const pos = p * steps;
      // Waagerecht: jeder Satz steht gut die Haelfte seines Abschnitts still und gleitet dann zuegig weiter.
      const t = clamp(pos - 0.55, 0, items.length - 1);
      const i = Math.floor(t);
      const f = ease(clamp((t - i) * 2.6));
      // Hell wird der Satz, der gerade mehr als halb angekommen ist; im letzten Abschnitt kommt der Satz danach.
      setActive(pos >= steps - 1 ? steps - 1 : i + (f > 0.5 ? 1 : 0));
      const lis = list.children as HTMLCollectionOf<HTMLElement>;
      const center = (n: number) => { const li = lis[Math.min(n, lis.length - 1)]; return li.offsetLeft + li.offsetWidth / 2; };
      const x = center(i) + (center(i + 1) - center(i)) * (i + 1 < lis.length ? f : 0);
      list.style.transform = `translate3d(${vp.clientWidth / 2 - x}px,0,0)`;
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [items.length, steps]);

  return (
    <section
      ref={section}
      className={`${s.quotes} ${still ? s.quotesStill : ""}`}
      style={{ "--steps": steps } as React.CSSProperties}
      aria-labelledby={id}
    >
      <div className={s.quotesStick}>
        <p id={id} className={s.quotesLabel}>{label}</p>
        <div ref={viewport} className={s.quotesViewport}>
          <ul ref={track} className={s.quotesTrack}>
            {items.map((quote, i) => (
              <li key={quote} data-on={still || i === Math.min(active, items.length - 1) ? "" : undefined}>{quote}</li>
            ))}
          </ul>
        </div>
        <p className={s.quotesAfter} data-on={still || active === steps - 1 ? "" : undefined}>{after}</p>
        <div className={s.quotesDots} aria-hidden="true">
          {items.map((quote, i) => <i key={quote} data-on={i <= active ? "" : undefined} />)}
        </div>
      </div>
    </section>
  );
}
