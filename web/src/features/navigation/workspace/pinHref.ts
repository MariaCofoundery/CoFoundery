/**
 * Eine Seite anheften (03.12.2026): Welche Adresse gemerkt wird. Nur Seiten des Arbeitsbereichs (/advisor/..., /events...),
 * nur die stabilen Teile der Adresse - Seite, Reiter, Ansicht, Filter, Organisation. Meldungen wie ?saved=1 oder Fehlerhinweise,
 * Formularreste und alles andere fallen weg, damit ein Pin nicht beim Oeffnen eine alte Meldung zeigt.
 * Reine Funktion, laeuft im Browser (Stern) und auf dem Server (Aktion) gleich; die Datenbank prueft die Form noch einmal.
 */
export const PIN_QUERY_KEYS = ["org", "tab", "ansicht", "art", "filter", "reiter"] as const;
export const PIN_HREF_MAX = 300;
export const PIN_LABEL_MAX = 60;
const WORKSPACE_PATH = /^\/(advisor(\/[A-Za-z0-9_.-]+)*|events(\/[A-Za-z0-9_.-]+)*)$/;
const SAFE_VALUE = /^[A-Za-z0-9_.%-]{1,80}$/;

export function normalizePinHref(raw: string): string | null {
  const text = String(raw ?? "").trim();
  if (!text.startsWith("/") || text.startsWith("//") || text.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(text, "https://pin.invalid");
  } catch {
    return null;
  }
  if (url.origin !== "https://pin.invalid") return null;
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  if (!WORKSPACE_PATH.test(path)) return null;
  const kept: string[] = [];
  for (const key of PIN_QUERY_KEYS) {
    const value = url.searchParams.get(key);
    if (value !== null && SAFE_VALUE.test(value)) kept.push(`${key}=${encodeURIComponent(decodeURIComponent(value))}`);
  }
  const href = kept.length > 0 ? `${path}?${kept.join("&")}` : path;
  return href.length <= PIN_HREF_MAX ? href : null;
}

/** Dieselbe Adresse ohne ?org= - fuer den Vergleich mit den Eintraegen der Leiste (die folgen immer dem gewaehlten Programm). */
export function withoutOrg(href: string): string {
  return href.replace(/([?&])org=[^&]*&?/, "$1").replace(/[?&]$/, "");
}

export function cleanPinLabel(raw: unknown): string {
  return String(raw ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, PIN_LABEL_MAX).trim();
}
