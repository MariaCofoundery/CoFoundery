/**
 * Die dritte Ebene der Founder-Leiste (Entwurf vom 17.12.2026, Variante A, freigegeben von Maria): unter Align stehen Ich, Wir und
 * Unser Vorhaben mit ALLEN ihren Seiten, damit man von ueberall sieht, was es gibt, und mit einem Klick hinkommt.
 *
 * Reine Funktionen (ohne React, ohne Server): welche Seiten, welche Adresse, wann eine Seite die aktive ist. Die Reiter oben auf den
 * Teamseiten (`FounderTeamNavigation`) bleiben - sie nennen dieselben Seiten. Reine Darstellung: jede Seite prueft ihren Zugang selbst.
 */
export type AlignPage = { key: string; href: string; isActive: (pathname: string) => boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** Das Team, in dem man gerade ist: aus der Adresse, sonst das zuletzt benutzte - nur eines der eigenen Teams. */
export function teamInView(pathname: string, lastTeamId: string | null, myTeamIds: string[]): string | null {
  const fromPath = /^\/teams\/([^/?#]+)/.exec(pathname)?.[1] ?? null;
  if (fromPath && UUID.test(fromPath) && myTeamIds.includes(fromPath)) return fromPath;
  if (lastTeamId && myTeamIds.includes(lastTeamId)) return lastTeamId;
  return myTeamIds[0] ?? lastTeamId ?? null;
}

/** Beim Teamwechsel auf derselben Seite bleiben: /teams/A/werte → /teams/B/werte. Sonst die Startseite des Teams. */
export function swapTeamPath(pathname: string, teamId: string): string {
  const match = /^\/teams\/[^/]+(\/[^/?#]+)?/.exec(pathname);
  const sub = match?.[1] ?? "";
  return `/teams/${encodeURIComponent(teamId)}${sub}`;
}

export const ICH_PAGE_KEYS = ["me", "workstyle", "capability", "strengths", "values", "emotional", "longReport", "edit"] as const;
export const WIR_PAGE_KEYS = ["overview", "workstyle", "roles", "values", "strengths", "program", "library"] as const;
export const VORHABEN_PAGE_KEYS = ["venture", "setup", "tradeoffs", "financing", "testproject", "checkin"] as const;

export function ichPages(): AlignPage[] {
  return [
    { key: "me", href: "/me/profile", isActive: (p) => p === "/me/profile" || p === "/me/profile/print" },
    { key: "workstyle", href: "/me/profile/workstyle", isActive: (p) => under(p, "/me/profile/workstyle") || p.startsWith("/research/workstyle-pretest") },
    // Faehigkeiten stehen im Profil-Editor; die Seite teilt sich die Adresse mit "Profil bearbeiten" (dort ist der Editor aktiv).
    { key: "capability", href: "/profile?step=areas", isActive: () => false },
    { key: "strengths", href: "/me/profile/strengths", isActive: (p) => under(p, "/me/profile/strengths") || under(p, "/profile/strengths-interview") || under(p, "/profile/direction") },
    { key: "values", href: "/me/profile/werte", isActive: (p) => under(p, "/me/profile/werte") },
    { key: "emotional", href: "/me/profile/emotionale-kompetenzen", isActive: (p) => under(p, "/me/profile/emotionale-kompetenzen") || under(p, "/profile/emotionale-kompetenzen") },
    { key: "longReport", href: "/me/profile/langbericht", isActive: (p) => under(p, "/me/profile/langbericht") },
    { key: "edit", href: "/profile", isActive: (p) => p === "/profile" || under(p, "/profile/kurzprofil") || under(p, "/profile/interview") || under(p, "/profile/compare") },
  ];
}

/** Wir: die Reiter des Teams. "Programm" nur, wenn das Team in einem Programm ist (Entscheidung vom 17.12.2026). */
export function wirPages(teamId: string, inProgram: boolean): AlignPage[] {
  const base = `/teams/${encodeURIComponent(teamId)}`;
  const tab = (sub: string) => (p: string) => under(p, `${base}/${sub}`);
  return [
    { key: "overview", href: base, isActive: (p) => p === base },
    { key: "workstyle", href: `${base}/workstyle`, isActive: tab("workstyle") },
    { key: "roles", href: `${base}/roles`, isActive: tab("roles") },
    { key: "values", href: `${base}/werte`, isActive: tab("werte") },
    { key: "strengths", href: `${base}/staerken`, isActive: tab("staerken") },
    ...(inProgram ? [{ key: "program", href: "/programm", isActive: (p: string) => under(p, "/programm") }] : []),
    { key: "library", href: `${base}/founder-library`, isActive: tab("founder-library") },
  ];
}

export function vorhabenPages(teamId: string): AlignPage[] {
  const base = `/teams/${encodeURIComponent(teamId)}`;
  const tab = (sub: string) => (p: string) => under(p, `${base}/${sub}`);
  return [
    { key: "venture", href: `${base}/vorhaben-beta`, isActive: (p) => tab("vorhaben-beta")(p) || under(p, "/founder-alignment/vorhaben") },
    { key: "setup", href: `${base}/setup`, isActive: tab("setup") },
    { key: "tradeoffs", href: `${base}/zielkonflikte`, isActive: tab("zielkonflikte") },
    { key: "financing", href: `${base}/finanzierung`, isActive: tab("finanzierung") },
    { key: "testproject", href: `${base}/test-project`, isActive: tab("test-project") },
    { key: "checkin", href: `${base}/check-in`, isActive: tab("check-in") },
  ];
}

/** Was die Leiste aufgeklappt hat, merkt sie sich im Browser (reine Darstellung). Ohne eigene Wahl ist offen, was aktiv ist. */
export const NAV_OPEN_STORAGE_KEY = "m2f_founder_nav_open";

export function parseOpenState(raw: string | null): Record<string, boolean> {
  try {
    const value = JSON.parse(raw ?? "{}") as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([key, open]) => key.length <= 80 && typeof open === "boolean")) as Record<string, boolean>;
  } catch {
    return {};
  }
}

export const isOpenIn = (state: Record<string, boolean>, key: string, active: boolean) => (key in state ? state[key] : active);
