/**
 * Welches Menue-Geruest ProductShell zeichnet. Reine Darstellung: jede Seite prueft ihren Zugang selbst.
 *
 * - "workspace": die Begleiter-Leiste - in der Advisor-Ansicht auf JEDER Seite (seit 18.12.2026; vorher nur im
 *                Arbeitsbereich, sonst die alte Kopfleiste). Wer nur Advisor ist, hat immer diese Ansicht.
 * - "founder":   die Founder-Leiste - fuer die Founder-Ansicht, reine Connect-Konten, gesperrte Connect-Konten und
 *                Konten ohne Rolle (dort mit den Bereichen, die es gibt).
 *
 * Die aeltere helle Kopfleiste ("classic") ist mit den Stilregeln v2 entfallen: eine Leiste ueberall.
 */
export type ChromeKind = "workspace" | "founder";

export type ChromeInput = {
  hasFounder: boolean;
  hasAdvisor: boolean;
  /** Connect-Zugang aktiv (hasConnect). */
  hasConnect: boolean;
  /** Connect-Konto vorhanden, aber gesperrt/ohne Zugang (hasConnectAccount). */
  hasConnectAccount: boolean;
  activeView: "founder" | "advisor";
  pathname: string;
};

export function chooseChrome(input: ChromeInput): ChromeKind {
  const { hasFounder, hasAdvisor, activeView } = input;
  if (hasAdvisor && (activeView === "advisor" || !hasFounder)) return "workspace";
  return "founder";
}
