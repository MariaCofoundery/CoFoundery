"use client";

import Link from "next/link";
import { useRef } from "react";
import s from "./site.module.css";

export type StripItem = { href: string; tag: string; title: string; foot: string; more: string; dark?: boolean };

type Props = { items: StripItem[]; label: string; prev: string; next: string; children?: React.ReactNode };

/**
 * Waagerechte Leiste mit Workshop-Karten. Wischen, Pfeiltasten oder die beiden Knoepfe; die Knoepfe stehen in
 * der Fusszeile darunter (children kommt links davon).
 */
export function WorkshopStrip({ items, label, prev, next, children }: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const move = (dir: 1 | -1) => {
    const el = strip.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * (card.offsetWidth + 18), behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <>
      <div
        ref={strip}
        className={s.strip}
        tabIndex={0}
        role="region"
        aria-label={label}
        onKeyDown={(e) => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); }}
      >
        {items.map((item) => (
          <Link key={item.href} href={item.href} className={`${s.wc} ${item.dark ? s.wcDark : ""}`}>
            <span className={s.wcTag}>{item.tag}</span>
            <h3 className={s.wcTitle}>{item.title}</h3>
            <span className={s.wcFoot}><span>{item.foot}</span><span>{item.more}</span></span>
          </Link>
        ))}
      </div>
      <div className={s.wrap}>
        <div className={s.endRow}>
          {children}
          <div className={s.ctrl}>
            <button type="button" onClick={() => move(-1)} aria-label={prev}>←</button>
            <button type="button" onClick={() => move(1)} aria-label={next}>→</button>
          </div>
        </div>
      </div>
    </>
  );
}
