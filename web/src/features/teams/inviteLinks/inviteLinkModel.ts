/**
 * Mitgruender:in per Link einladen (20270624120000, Entscheidung von Maria am 17.12.2026: Variante B).
 * Ein Link = ein Platz im Team, 7 Tage gueltig, das Team sieht und zieht zurueck. Reine Funktionen (ohne Server), damit sie testbar sind.
 */
export const INVITE_LINK_PREFIX = "/invite/link/";
/** Der Token im Link: 32 Zeichen, nur Buchstaben, Ziffern, - und _ (base64url aus 24 Zufallsbytes). */
export const INVITE_LINK_TOKEN = /^[A-Za-z0-9_-]{32}$/;

export const inviteLinkPath = (token: string) => `${INVITE_LINK_PREFIX}${token}`;

export type InviteLinkPreviewState = "open" | "claimed_by_me" | "used" | "expired" | "revoked" | "full" | "own_link" | "already_member" | "unverified" | "unavailable";
export type InviteLinkPreview = {
  state: InviteLinkPreviewState;
  teamId: string | null;
  invitationId: string | null;
  inviterName: string | null;
  teamName: string | null;
  expiresAt: string | null;
};

const STATES: InviteLinkPreviewState[] = ["open", "claimed_by_me", "used", "expired", "revoked", "full", "own_link", "already_member", "unverified", "unavailable"];
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

export function parseInviteLinkPreview(raw: unknown): InviteLinkPreview {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const state = STATES.includes(row.state as InviteLinkPreviewState) ? (row.state as InviteLinkPreviewState) : "unavailable";
  return { state, teamId: text(row.team_id), invitationId: text(row.invitation_id), inviterName: text(row.inviter_name), teamName: text(row.team_name), expiresAt: text(row.expires_at) };
}

export type TeamInviteLink = { id: string; createdBy: string; createdAt: string; expiresAt: string; revokedAt: string | null; claimedAt: string | null; claimedBy: string | null };
export type TeamInviteLinkStatus = "open" | "claimed" | "expired" | "revoked";

export function inviteLinkStatus(link: TeamInviteLink, now: Date = new Date()): TeamInviteLinkStatus {
  if (link.claimedAt) return "claimed";
  if (link.revokedAt) return "revoked";
  return new Date(link.expiresAt).getTime() <= now.getTime() ? "expired" : "open";
}

/** Der Text zum Teilen (WhatsApp, Signal ...): kurz, in der Ich-Form der einladenden Person, der Link am Ende. */
export const whatsAppHref = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`;
