"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { togglePagePinAction, togglePinAction } from "@/features/navigation/workspace/navPrefsActions";
import { normalizePinHref, withoutOrg } from "@/features/navigation/workspace/pinHref";
import { MAX_PINS, type PinPage } from "@/features/navigation/workspace/workspaceNav";

/**
 * Anheften an den Schnellzugriff (03.12.2026, Entwurf mit Maria): Das Pin-Zeichen sitzt am Eintrag selbst - in der Seitenleiste beim
 * Darueberfahren, auf jeder Seite des Arbeitsbereichs als Stern neben dem Seitentitel. Der Stern heftet entweder den Eintrag der Leiste an
 * (wenn die Seite genau einer ist, z. B. Teams) oder die einzelne Seite mit Adresse und Namen (ein Team, ein Reiter, eine Ansicht).
 * Die Leiste gibt den Stand ueber diesen Kontext weiter; ohne Leiste zeigt der Stern nichts. Reine Darstellung der eigenen
 * Einstellung - die Datenbank prueft sie.
 */
export type PinState = {
  enabled: boolean;
  /** Die gewaehlte Organisation: der Schnellzugriff gehoert je Organisation (20270623120000). */
  orgId: string | null;
  /** Angeheftete Eintraege der Leiste (Schluessel). */
  pinned: string[];
  /** Angeheftete einzelne Seiten. */
  pages: PinPage[];
  /** Zu welchem Eintrag der Leiste gehoert genau diese (gekuerzte) Adresse? Sonst null. */
  keyFor: (href: string) => string | null;
};
export const PinContext = createContext<PinState>({ enabled: false, orgId: null, pinned: [], pages: [], keyFor: () => null });

export function PinIcon({ filled = false, size = 16 }: { filled?: boolean; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d="M9 3h6l-1 7 4 3H6l4-3z" />
    </svg>
  );
}

/**
 * Eine Seite an den Schnellzugriff heften oder loesen: kleiner Stern neben dem Titel, nur Symbol mit Tooltip.
 * `pinKey` erzwingt einen Eintrag der Leiste; `title` ist der Name der Seite (sonst ihre Ueberschrift).
 */
export function PinStar({ pinKey, title, tone = "light" }: { pinKey?: string; title?: string; tone?: "light" | "dark" }) {
  const state = useContext(PinContext);
  const tw = useTranslations("navigation.workspace");
  const pathname = usePathname();
  const params = useSearchParams();
  const [label, setLabel] = useState(title ?? "");
  // Ohne ausdruecklichen Namen gilt die Ueberschrift der Seite (erst im Browser lesbar).
  useEffect(() => {
    if (title) {
      setLabel(title);
      return;
    }
    const heading = document.querySelector("#workspace-content h1")?.textContent?.replace(/\s+/g, " ").trim();
    setLabel((heading || document.title || "").slice(0, 60));
  }, [title, pathname, params]);
  if (!state.enabled || !state.orgId) return null;
  const here = normalizePinHref(`${pathname}${params.toString() ? `?${params.toString()}` : ""}`);
  const key = pinKey ?? (here ? state.keyFor(withoutOrg(here)) : null);
  if (!key && !here) return null;
  const on = key ? state.pinned.includes(key) : state.pages.some((page) => page.href === here);
  const full = !on && state.pinned.length + state.pages.length >= MAX_PINS;
  const back = `${pathname}${params.toString() ? `?${params.toString()}` : ""}`;
  const text = full ? tw("pin.full") : on ? tw("pin.unpin") : tw("pin.pin");
  const look =
    tone === "dark"
      ? on ? "border-white/60 bg-white/20 text-white" : "border-white/30 text-white/85 hover:bg-white/15"
      : on ? "border-violet-300 bg-violet-50 text-violet-900" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50";
  return (
    <form action={key ? togglePinAction : togglePagePinAction} className="inline-flex shrink-0" data-pin-star={key ?? "page"}>
      {key ? <input type="hidden" name="key" value={key} /> : (<><input type="hidden" name="href" value={here ?? ""} /><input type="hidden" name="label" value={label} /></>)}
      <input type="hidden" name="backPath" value={back} />
      <input type="hidden" name="orgId" value={state.orgId} />
      <button type="submit" disabled={full || (!key && !label)} aria-pressed={on} title={text} aria-label={text} className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${look}`}>
        <PinIcon filled={on} />
      </button>
    </form>
  );
}
