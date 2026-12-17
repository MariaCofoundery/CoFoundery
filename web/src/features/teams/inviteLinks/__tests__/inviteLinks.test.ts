import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { INVITE_LINK_TOKEN, inviteLinkPath, inviteLinkStatus, parseInviteLinkPreview, whatsAppHref } from "@/features/teams/inviteLinks/inviteLinkModel";

/**
 * Mitgruender:in per Link einladen (17.12.2026, Variante B von Maria): ein Link = ein Platz, 7 Tage, das Team sieht und zieht zurueck,
 * Einloesen bindet die Einladung an das einloesende Konto und fuehrt in den bestehenden Beitrittsdialog - nie direkt ins Team.
 */
const source = (path: string) => readFileSync(path, "utf8");

test("Modell: Token-Form, Zustand eines Links, Vorschau ohne Unbekanntes, WhatsApp-Text", () => {
  assert.ok(INVITE_LINK_TOKEN.test("a".repeat(32)));
  assert.ok(!INVITE_LINK_TOKEN.test("../../etc"));
  assert.equal(inviteLinkPath("abc"), "/invite/link/abc");
  const base = { id: "l", createdBy: "u", createdAt: "2026-12-01T10:00:00Z", expiresAt: "2026-12-08T10:00:00Z", revokedAt: null, claimedAt: null, claimedBy: null };
  const now = new Date("2026-12-05T10:00:00Z");
  assert.equal(inviteLinkStatus(base, now), "open");
  assert.equal(inviteLinkStatus({ ...base, claimedAt: "2026-12-02T10:00:00Z" }, now), "claimed");
  assert.equal(inviteLinkStatus({ ...base, revokedAt: "2026-12-02T10:00:00Z" }, now), "revoked");
  assert.equal(inviteLinkStatus(base, new Date("2026-12-09T10:00:00Z")), "expired");
  assert.equal(parseInviteLinkPreview({ state: "quatsch" }).state, "unavailable");
  assert.equal(parseInviteLinkPreview(null).state, "unavailable");
  assert.deepEqual(parseInviteLinkPreview({ state: "open", inviter_name: " Lea ", team_name: "" }), { state: "open", teamId: null, invitationId: null, inviterName: "Lea", teamName: null, expiresAt: null });
  assert.equal(whatsAppHref("Hallo & https://x.y/invite/link/a"), "https://wa.me/?text=Hallo%20%26%20https%3A%2F%2Fx.y%2Finvite%2Flink%2Fa");
});

test("Datenbank: ein Platz je Link, 7 Tage, Einloesen erzeugt eine Einladung an die eigene, bestaetigte Adresse", () => {
  const sql = source("../supabase/migrations/20270624120000_founder_team_invite_links.sql");
  assert.match(sql, /interval '7 days'/);
  assert.match(sql, /using \(public\.is_current_user_founder_team_member\(team_id\)\)/);
  assert.match(sql, />= 4 then\s+raise exception 'founder_team_member_limit_reached'/);
  assert.match(sql, /raise exception 'invite_link_used'/);
  assert.match(sql, /if not public\.current_user_email_verified\(\) then\s+raise exception 'email_not_verified'/);
  assert.match(sql, /insert into public\.invitations \(inviter_user_id, invitee_email,[^)]*target_founder_team_id\)/);
  // Einloesen macht niemanden zum Mitglied: kein Schreiben in die Mitgliederliste.
  assert.doesNotMatch(sql, /insert into public\.founder_team_members/);
  assert.match(sql, /grant execute on function public\.get_founder_team_invite_link_preview\(text\) to anon, authenticated;/);
  assert.match(sql, /revoke all on function public\.claim_founder_team_invite_link\(text\) from public, anon;/);
  assert.match(source("src/features/account/accountExport.ts"), /table: "founder_team_invite_links", column: "created_by_user_id"/);
});

test("Ablauf: Einloesen nur auf Klick, danach der bestehende Beitrittsdialog; der Token wird nie gespeichert", () => {
  const page = source("src/app/(product)/invite/link/[token]/page.tsx");
  assert.match(page, /<form action=\{claimFounderTeamInviteLinkAction\}>/);
  assert.doesNotMatch(page, /rpc\("claim_founder_team_invite_link"/, "der Seitenaufruf (auch eine Link-Vorschau) loest nichts ein");
  assert.match(page, /redirect\(`\/join\/start\?invitationId=/);
  const actions = source("src/features/teams/inviteLinks/inviteLinkActions.ts");
  assert.match(actions, /randomBytes\(24\)\.toString\("base64url"\)/);
  assert.match(actions, /p_token_hash: tokenHash/);
  assert.match(actions, /redirect\(`\/join\/start\?invitationId=\$\{encodeURIComponent\(data\)\}`\)/);
});

test("Auffindbar: Einladen steht unter Align in der Leiste, das Formular startet mit dem Link, das Team sieht seine Links", () => {
  const shell = source("src/features/navigation/ProductShell.tsx");
  assert.match(shell, /label: t\("alignInvite"\)/);
  for (const locale of ["de", "en"]) assert.ok(JSON.parse(source(`messages/${locale}/navigation.json`)).alignInvite, locale);
  const form = source("src/features/dashboard/CoFounderInviteForm.tsx");
  assert.match(form, /useState<"link" \| "email">\("link"\)/);
  assert.match(form, /<InviteLinkShare url=\{link\.url\}/);
  assert.match(source("src/features/teams/inviteLinks/InviteLinkShare.tsx"), /whatsAppHref\(message\)/);
  const team = source("src/app/(product)/teams/[teamId]/page.tsx");
  assert.match(team, /<TeamInviteLinks/);
  assert.match(source("src/features/teams/inviteLinks/TeamInviteLinks.tsx"), /id="einladen"/);
});
