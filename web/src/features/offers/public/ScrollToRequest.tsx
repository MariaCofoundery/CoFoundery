"use client";

import { useEffect } from "react";

/**
 * Nach dem Absenden springt Next beim Umleiten aus einer Server-Aktion nicht zum Anker. Damit die Bestaetigung oder
 * der Fehler nicht unten ungesehen stehen bleibt, holt dieser Baustein den Anfragebereich ins Bild und setzt den Fokus
 * auf die Meldung (Bildschirmleser lesen sie dann vor).
 */
export function ScrollToRequest() {
  useEffect(() => {
    const target = document.getElementById("anfrage");
    target?.scrollIntoView({ block: "start" });
    const message = target?.querySelector<HTMLElement>("[role=status],[role=alert]");
    message?.focus({ preventScroll: true });
  }, []);
  return null;
}
