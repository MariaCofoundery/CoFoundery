"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * Umschalter "Karten | Nebeneinander" fuer "Wir auf einen Blick" (07.12.2026): beide Ansichten sind schon fertig im Seitentext, es wird nur
 * umgeschaltet (nichts wird neu geladen). Ohne JavaScript bleiben die Karten sichtbar. Rein darstellend.
 */
export function GlanceViewSwitch({ cards, sideBySide, labels }: { cards: ReactNode; sideBySide: ReactNode; labels: { group: string; cards: string; sideBySide: string } }) {
  const [view, setView] = useState<"cards" | "side">("cards");
  const id = useId();
  const tab = (key: "cards" | "side", label: string) => (
    <button
      type="button"
      role="tab"
      id={`${id}-${key}`}
      aria-selected={view === key}
      aria-controls={`${id}-panel-${key}`}
      className={`pc-chipbtn pc-viewtab ${view === key ? "pc-viewtab-on" : ""}`}
      onClick={() => setView(key)}
    >
      {label}
    </button>
  );
  return (
    <>
      <div className="pc-viewbar" role="tablist" aria-label={labels.group}>
        {tab("cards", labels.cards)}
        {tab("side", labels.sideBySide)}
      </div>
      <div role="tabpanel" id={`${id}-panel-cards`} aria-labelledby={`${id}-cards`} hidden={view !== "cards"}>
        {cards}
      </div>
      <div role="tabpanel" id={`${id}-panel-side`} aria-labelledby={`${id}-side`} hidden={view !== "side"}>
        {sideBySide}
      </div>
    </>
  );
}
