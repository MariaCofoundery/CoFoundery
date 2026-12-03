"use client";

import { createContext, useContext } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { togglePinAction } from "@/features/navigation/workspace/navPrefsActions";
import { MAX_PINS } from "@/features/navigation/workspace/workspaceNav";

/**
 * Anheften an den Schnellzugriff (03.12.2026, Entwurf mit Maria): Das Pin-Zeichen sitzt am Eintrag selbst - in der Seitenleiste beim
 * Darueberfahren, bei Reitern ohne eigenen Eintrag (Programmplan, Foerderauflagen ...) als Stern neben dem Seitentitel.
 * Die Leiste gibt den Stand (angeheftet, ob Pins fuer diese Person angeboten werden) ueber diesen Kontext weiter; ohne Leiste zeigt der
 * Stern nichts. Reine Darstellung der eigenen Einstellung - die Datenbank prueft sie.
 */
export type PinState = { enabled: boolean; pinned: string[] };
export const PinContext = createContext<PinState>({ enabled: false, pinned: [] });

export function PinIcon({ filled = false, size = 16 }: { filled?: boolean; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d="M9 3h6l-1 7 4 3H6l4-3z" />
    </svg>
  );
}

/** Eine Seite an den Schnellzugriff heften oder loesen: kleiner Stern neben dem Titel, nur Symbol mit Beschriftung zum Vorlesen und Tooltip. */
export function PinStar({ pinKey, tone = "light" }: { pinKey: string; tone?: "light" | "dark" }) {
  const state = useContext(PinContext);
  const tw = useTranslations("navigation.workspace");
  const pathname = usePathname();
  const params = useSearchParams();
  if (!state.enabled) return null;
  const on = state.pinned.includes(pinKey);
  const full = !on && state.pinned.length >= MAX_PINS;
  const here = `${pathname}${params.toString() ? `?${params.toString()}` : ""}`;
  const label = full ? tw("pin.full") : on ? tw("pin.unpin") : tw("pin.pin");
  const look =
    tone === "dark"
      ? on ? "border-white/60 bg-white/20 text-white" : "border-white/30 text-white/85 hover:bg-white/15"
      : on ? "border-violet-300 bg-violet-50 text-violet-900" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50";
  return (
    <form action={togglePinAction} className="inline-flex" data-pin-star={pinKey}>
      <input type="hidden" name="key" value={pinKey} />
      <input type="hidden" name="backPath" value={here} />
      <button type="submit" disabled={full} aria-pressed={on} title={label} aria-label={label} className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${look}`}>
        <PinIcon filled={on} />
      </button>
    </form>
  );
}
