"use server";

import { createHash, randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { inviteLinkPath, INVITE_LINK_TOKEN } from "@/features/teams/inviteLinks/inviteLinkModel";
import { createClient } from "@/lib/supabase/server";

/**
 * Link-Einladung anlegen, zurueckziehen, einloesen (20270624120000). Die Datenbank prueft alles (Mitglied, Plaetze, Ablauf,
 * schon eingeloest); hier entsteht nur der Token - er verlaesst den Server einmal, zur Person, die ihn teilt, und wird nie gespeichert.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type CreateInviteLinkResult = { ok: true; path: string; expiresAt: string } | { ok: false; error: "not_authenticated" | "full" | "limit" | "forbidden" | "failed" };

export async function createFounderTeamInviteLinkAction(teamId: string): Promise<CreateInviteLinkResult> {
  if (!UUID.test(teamId)) return { ok: false, error: "forbidden" };
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  const token = randomBytes(24).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data, error } = await client.rpc("create_founder_team_invite_link", { p_team_id: teamId, p_token_hash: tokenHash });
  if (error) {
    const message = error.message ?? "";
    return { ok: false, error: message.includes("member_limit") ? "full" : message.includes("daily_limit") ? "limit" : message.includes("forbidden") ? "forbidden" : "failed" };
  }
  const row = (Array.isArray(data) ? data[0] : data) as { expires_at?: string } | null;
  revalidatePath(`/teams/${teamId}`);
  return { ok: true, path: inviteLinkPath(token), expiresAt: row?.expires_at ?? "" };
}

export async function revokeFounderTeamInviteLinkAction(formData: FormData) {
  const linkId = String(formData.get("linkId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const back = UUID.test(teamId) ? `/teams/${teamId}#einladen` : "/connections";
  if (!UUID.test(linkId)) redirect(back);
  const client = await createClient();
  const { error } = await client.rpc("revoke_founder_team_invite_link", { p_link_id: linkId });
  if (UUID.test(teamId)) revalidatePath(`/teams/${teamId}`);
  redirect(error ? `${back.replace("#einladen", "")}?link=fehler#einladen` : back);
}

/**
 * Einloesen: Aus dem Link wird eine Einladung an die Adresse dieses Kontos. Danach der bestehende Beitrittsweg (/join/start):
 * erst dort, mit ausdruecklicher Wahl zur Teamfreigabe, wird man Mitglied.
 */
export async function claimFounderTeamInviteLinkAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!INVITE_LINK_TOKEN.test(token)) redirect("/dashboard");
  const client = await createClient();
  const { data, error } = await client.rpc("claim_founder_team_invite_link", { p_token: token });
  if (error || typeof data !== "string") redirect(`${inviteLinkPath(token)}?fehler=1`);
  redirect(`/join/start?invitationId=${encodeURIComponent(data)}`);
}
