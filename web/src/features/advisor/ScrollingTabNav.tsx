"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Reiterzeile des Team-Arbeitsplatzes (Durchsicht 04.12.2026): Am Handy EINE Zeile zum Wischen statt vier umbrechender Reihen vor dem
 * Inhalt, der aktive Reiter wird ins Bild gerueckt; ab "sm" brechen die Reiter wie bisher um. Nimmt nur Kinder und Texte, keine Funktionen.
 */
export function ScrollingTabNav({ label, subnav = false, children }: { label: string; subnav?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = ref.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = Math.max(0, active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2);
  }, []);
  return (
    <nav
      ref={ref}
      aria-label={label}
      {...(subnav ? { "data-team-workspace-subnav": "" } : { "data-team-workspace-nav": "" })}
      className={`relative flex flex-nowrap ${subnav ? "mt-6 gap-6 border-b border-slate-200" : "gap-2"} overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible`}
    >
      {children}
    </nav>
  );
}
