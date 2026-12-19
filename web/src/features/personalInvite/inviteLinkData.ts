import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Der eigene Einladungslink und die eigenen Zahlen (Etappe 1).
 *
 * Alles laeuft ueber Datenbank-Funktionen, die genau festlegen, was die Person sehen darf: Klicks immer, Anmeldungen
 * erst ab drei - und nie Namen und nie, ob Eingeladene aktiv wurden (get_my_invite_stats).
 *
 * "paused": Die Person ist gerade in einem laufenden Programm - dann gibt es keinen Link und keine Karte.
 * Beim ERSTEN Aufruf legt ensure_my_invite_link den Link an; danach liest es nur.
 */
export type MyInviteLink =
  | { state: "ok"; code: string; showName: boolean; clicks: number; signups: number | null }
  | { state: "paused" | "disabled" | "error" };

export async function getMyInviteLink(client: SupabaseClient): Promise<MyInviteLink> {
  try {
    const { data, error } = await client.rpc("ensure_my_invite_link");
    if (error || !data || typeof data !== "object") return { state: "error" };
    const row = data as { state?: unknown; code?: unknown; show_name?: unknown };
    if (row.state === "paused") return { state: "paused" };
    if (row.state === "disabled") return { state: "disabled" };
    if (row.state !== "ok" || typeof row.code !== "string") return { state: "error" };
    const { data: stats } = await client.rpc("get_my_invite_stats");
    const numbers = (stats ?? {}) as { clicks?: unknown; signups?: unknown };
    return {
      state: "ok",
      code: row.code,
      showName: row.show_name !== false,
      clicks: typeof numbers.clicks === "number" ? numbers.clicks : 0,
      signups: typeof numbers.signups === "number" ? numbers.signups : null,
    };
  } catch {
    return { state: "error" };
  }
}

/** Wie jemand gekommen ist: fuer die Zeile "Eingeladen von ..." im Konto. Der Name nur, wenn die einladende Person ihn zeigen laesst. */
export async function getMySignupSource(client: SupabaseClient): Promise<{ source: string | null; inviterName: string | null }> {
  try {
    const { data, error } = await client.rpc("get_my_signup_source");
    if (error || !data || typeof data !== "object") return { source: null, inviterName: null };
    const row = data as { source?: unknown; inviter_name?: unknown };
    return {
      source: typeof row.source === "string" ? row.source : null,
      inviterName: typeof row.inviter_name === "string" && row.inviter_name.trim() ? row.inviter_name.trim() : null,
    };
  } catch {
    return { source: null, inviterName: null };
  }
}

/** Hat die Person die aktuelle Fassung des Kodex bestaetigt? Bei einem Lesefehler gilt: ja (nicht blockieren, nicht nerven). */
export async function hasAcceptedKodex(client: SupabaseClient, textVersion: string): Promise<boolean> {
  try {
    const { data, error } = await client.rpc("has_accepted_community_code", { p_text_version: textVersion });
    return error ? true : data === true;
  } catch {
    return true;
  }
}
