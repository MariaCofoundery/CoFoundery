"use client";

import { useEffect } from "react";

/**
 * Im Druck steht alles offen (09.12.2026): Am Bildschirm sind Einzelheiten zugeklappt, damit man den Ueberblick behaelt; wer den Bericht als PDF
 * speichert, bekommt sie trotzdem. Vor dem Drucken werden die zugeklappten Abschnitte unter `selector` geoeffnet und danach wieder geschlossen -
 * nur die, die vorher zu waren.
 */
export function PrintOpenDetails({ selector }: { selector: string }) {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      opened = [...document.querySelectorAll<HTMLDetailsElement>(`${selector} details:not([open])`)];
      for (const element of opened) element.open = true;
    };
    const after = () => {
      for (const element of opened) element.open = false;
      opened = [];
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [selector]);
  return null;
}
