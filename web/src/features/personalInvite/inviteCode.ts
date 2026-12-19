/**
 * Der persoenliche Einladungslink (Etappe 1, Migration 20270626120000).
 *
 * Ein Code hat 8 Zeichen aus 31 - ohne 0/O und 1/I/L, damit niemand beim Abtippen raten muss. Menschen tippen
 * Leerzeichen, Bindestriche und Kleinbuchstaben mit; das wird hier wie in der Datenbank weggeraeumt
 * (invite_link_normalize_code). Alles, was danach nicht passt, gilt als "kein Code" - die Datenbank prueft ohnehin
 * noch einmal.
 *
 * Der Code reist ueber die Adresse mit (?invite_code=), nicht ueber ein Cookie: So braucht es keine Einwilligung nach
 * § 25 TDDDG (Entscheidung von Maria, 18.12.2026).
 */

export const INVITE_CODE_PARAM = "invite_code";
/** Der Parameter auf /start, mit dem die Einladungsseite weiterleitet. */
export const START_INVITE_PARAM = "invite";

const INVITE_CODE_PATTERN = /^[A-HJKMNP-Z2-9]{8}$/u;

export function normalizeInviteCode(value: string | null | undefined): string | null {
  const code = (value ?? "").replace(/[^A-Za-z0-9]/gu, "").toUpperCase();
  return INVITE_CODE_PATTERN.test(code) ? code : null;
}

export function invitePath(code: string): string {
  return `/e/${code}`;
}

export function startPathWithInvite(code: string): string {
  return `/start?${START_INVITE_PARAM}=${encodeURIComponent(code)}`;
}
