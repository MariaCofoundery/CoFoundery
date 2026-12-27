"use client";

import { useEffect, useRef, useState } from "react";
import s from "./site.module.css";

export type JourneyChapter = { label: string; rail: string; title: string; accent: string; text: string };

type Props = { label: string; railLabel: string; chapters: JourneyChapter[] };

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Die Sternenreise der Startseite: ein hoher Abschnitt mit stehender Buehne. Der Scrollfortschritt waehlt das
 * Kapitel; SiteSky liest denselben Fortschritt ueber [data-journey] und baut dazu das Sternbild.
 * Alle Kapitel stehen im Markup (Suchmaschinen und Vorlesehilfen lesen alles); sichtbar ist das aktive.
 */
export function SiteJourney({ label, railLabel, chapters }: Props) {
  const ref = useRef<HTMLElement>(null);
  const bars = useRef<Array<HTMLElement | null>>([]);
  const [active, setActive] = useState(0);
  const count = chapters.length;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - window.innerHeight));
      setActive(Math.min(count - 1, Math.floor(p * count)));
      bars.current.forEach((bar, i) => { if (bar) bar.style.transform = `scaleX(${clamp(p * count - i)})`; });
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
  }, [count]);

  const jump = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (el.offsetHeight - window.innerHeight) * ((i + 0.5) / count), behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <section ref={ref} id="reise" className={s.journey} data-journey data-stage aria-label={label}>
      <div className={s.stick}>
        <div className={`${s.wrap} ${s.jw}`}>
          <div className={s.txt}>
            {chapters.map((chapter, i) => (
              <article key={chapter.label} className={s.chapter} data-on={i === active ? "" : undefined}>
                <p className={s.chapterKick}>{chapter.label}</p>
                <h2 className={s.chapterTitle}>{chapter.title} <em className={s.serif}>{chapter.accent}</em></h2>
                <p className={s.chapterText}>{chapter.text}</p>
              </article>
            ))}
          </div>
          <div className={s.rail} role="group" aria-label={railLabel}>
            {chapters.map((chapter, i) => (
              <button key={chapter.label} type="button" onClick={() => jump(i)} aria-current={i === active ? "step" : undefined}>
                <i><b ref={(node) => { bars.current[i] = node; }} /></i>{chapter.rail}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
