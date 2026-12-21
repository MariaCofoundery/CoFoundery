import { isProductChromePath } from "@/features/navigation/productChromePath";

/**
 * Die Weiche im Seitenaufbau (Etappe 2, Schritt 2): Kodex-Pflicht fuer alle und Sperre.
 *
 * Geprueft wird auf den Seiten der App (dieselben, die die Leiste tragen). Ausgenommen ist das Konto: Datenexport,
 * Konto loeschen und Abmelden gehen immer, auch ohne Kodex und auch gesperrt (Bauplan 2b). Der Kodex selbst, die Seite
 * "gesperrt", Anmelden, Einstieg und die oeffentlichen Seiten tragen keine Leiste und sind damit ohnehin frei.
 *
 * Das ist die Oberflaeche. Die eigentliche Sperre steht in der Datenbank: Gesperrte Konten sind kein Netzwerk-Mitglied
 * und koennen keine Nachricht und keine Kontaktanfrage schreiben, egal von welcher Seite aus.
 */
export const REQUEST_PATH_HEADER = "x-request-path";

const ALWAYS_OPEN = new Set(["/account"]);

export function isGatedPath(pathname: string): boolean {
  return isProductChromePath(pathname) && !ALWAYS_OPEN.has(pathname);
}

/** Nur eigene, relative Pfade als Rueckweg nach dem Kodex: kein "//andere-seite", keine volle Adresse. */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\") || path.length > 300) return null;
  return path;
}

export type AccessGate = { restricted: boolean; kodexOk: boolean };

export function parseAccessGate(raw: unknown): AccessGate | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as { restricted?: unknown; kodex_ok?: unknown };
  return { restricted: value.restricted === true, kodexOk: value.kodex_ok === true };
}

/** Wohin die Seite stattdessen fuehrt, oder null. Ohne Antwort der Datenbank wird nicht umgeleitet (die DB sperrt trotzdem). */
export function gateRedirect(pathname: string, gate: AccessGate | null): string | null {
  if (!gate || !isGatedPath(pathname)) return null;
  if (gate.restricted) return "/gesperrt";
  if (!gate.kodexOk) return `/kodex?weiter=${encodeURIComponent(pathname)}`;
  return null;
}
