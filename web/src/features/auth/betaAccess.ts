import { createHash } from "crypto";

// Hier standen BETA_ACCESS_COOKIE_NAME und hasBetaAccessCookie: ein Cookie,
// das nie gesetzt und nie gelesen wurde. Ein Zugangsschutz, den es nur dem
// Namen nach gab, ist schlimmer als keiner - man haelt eine Tuer fuer
// verschlossen. Der Code wird an genau einer Stelle geprueft, in /start,
// serverseitig beim Absenden.

export const BETA_ACCESS_REQUEST_EMAIL =
  process.env.RESEND_REPLY_TO_EMAIL?.trim() || "hello@cofoundery.de";

function normalizeCode(value: string) {
  return value.trim().toLowerCase();
}

export function getBetaAccessRequestHref() {
  const subject = encodeURIComponent("Beta-Zugang anfragen");
  const body = encodeURIComponent(`Hallo Made2Found-Team,

ich würde gerne Zugang zur Made2Found-Beta anfragen.

Kurz zu mir / uns:
[bitte ergänzen]

Viele Grüße`);
  return `mailto:${BETA_ACCESS_REQUEST_EMAIL}?subject=${subject}&body=${body}`;
}

export function getAllowedBetaCodes() {
  const configuredCodes = (process.env.BETA_ACCESS_CODES ?? "")
    .split(/[\n,]+/)
    .map((value) => normalizeCode(value))
    .filter(Boolean);

  return configuredCodes;
}

export function isValidBetaAccessCode(value: string) {
  const normalized = normalizeCode(value);
  if (!normalized) return false;
  return getAllowedBetaCodes().includes(normalized);
}

/**
 * Ob von dieser Seite aus ein Konto entstehen darf.
 *
 * Der Zugang laeuft normalerweise ueber /start mit Code. Eine Einladung ist
 * der zweite Weg: Wer eingeladen wurde, hat noch kein Konto und muss eines
 * bekommen koennen, ohne einen Code zu haben.
 *
 * Hier standen bis 13.09.2026 ZWEI Listen, und keine davon stimmte:
 *
 *   In der Login-Seite eine enge (`/join/continue`, `/team-invite/`,
 *   `/advisor/invite/continue`). Sie war die wirksame - und ihr fehlten drei
 *   Wege, die es wirklich gibt: `/join`, `/join/start?invitationId=…` und
 *   `/join/welcome?invitationId=…`. Wer darueber kam, bekam ein
 *   Anmeldeformular, das sein Konto still nicht anlegte und trotzdem "wir
 *   senden dir einen Link" sagte. Es kam nie eine Mail.
 *
 *   Hier eine breite, die niemand aufrief. Sie hatte die Pfade richtig, aber
 *   zusaetzlich die Regel "irgendein token- oder invitationId-Parameter
 *   genuegt". Das waere ein Loch gewesen: `/login?next=/dashboard?token=x`
 *   haette jedem die Selbstregistrierung erlaubt. Die Regel ist bewusst nicht
 *   uebernommen.
 *
 * Jetzt eine Liste, an einem Ort, mit Test.
 */
// `/team-invite/` und `/advisor/invite/continue` (fruehere Paar-Begleitung) sind seit 28.12.2026 entfernt.
const ACCOUNT_CREATING_PREFIXES = [
  "/join",
];

export function canCreateAccountFromPath(nextPath: string) {
  const normalized = nextPath.trim();
  // Nur interne Pfade. `//example.com` waere sonst ein fremder Host.
  if (!normalized.startsWith("/") || normalized.startsWith("//")) return false;

  let path: string;
  try {
    path = new URL(normalized, "https://cofoundery.local").pathname;
  } catch {
    return false;
  }

  if (isTeamIntakeInvitePath(path) || isProblemWorkspaceInvitePath(path)) return true;

  return ACCOUNT_CREATING_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
  );
}

/**
 * Programm-Einstieg ueber Code oder Einladung. Der Pfad allein erlaubt NICHTS:
 * Die Anmeldeseite fragt die Datenbank, ob Code oder Einladung gerade gueltig
 * sind (`is_valid_team_program_code`, `is_valid_team_program_invite`, `is_valid_advisor_org_invite`). Der Hash
 * der Einladung wird hier berechnet, damit der Klartext nicht in die Datenbank gelangt.
 */
export function programEntryFromPath(nextPath: string): { kind: "code" | "invite" | "advisor-org"; value: string } | null {
  let path: string;
  try {
    path = new URL(nextPath.trim(), "https://cofoundery.local").pathname;
  } catch {
    return null;
  }
  const code = path.match(/^\/programm\/code\/([A-HJ-NP-Z2-9]{8})$/);
  if (code) return { kind: "code", value: code[1] };
  const invite = path.match(/^\/programm\/einladung\/([0-9a-f]{48})$/);
  if (invite) return { kind: "invite", value: createHash("sha256").update(invite[1]).digest("hex") };
  // Einladung in eine Organisation (Advisor). Gleiche Regel: der Pfad allein erlaubt nichts, die Datenbank prueft.
  const orgInvite = path.match(/^\/invite\/advisor-org\/([0-9a-f]{48})$/);
  if (orgInvite) return { kind: "advisor-org", value: createHash("sha256").update(orgInvite[1]).digest("hex") };
  return null;
}

/** Only the purpose-bound token invitation enables intake registration. */
export function isTeamIntakeInvitePath(path: string) {
  return /^\/team-intake\/invite\/[0-9a-f]{48}$/.test(path);
}

export function isProblemWorkspaceInvitePath(path: string) {
  return /^\/connect\/workspaces\/invite\/[0-9a-f]{48}$/.test(path);
}
