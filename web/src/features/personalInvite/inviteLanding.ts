import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Was die Einladungsseite (/e/<code>) und die Startseite ueber einen Code wissen duerfen.
 *
 * Nur zwei Dinge: ob der Link gerade gilt, und der Vorname der einladenden Person - den nur, wenn sie die
 * Namensanzeige nicht abgeschaltet hat (open_invite_landing). Unbekannte, gesperrte und ruhende Codes sehen
 * gleich aus: null. Mehr gibt die Datenbank nicht her, auch nicht ueber Umwege.
 */
export type InviteLanding = {
  /** Vorname oder null (Namensanzeige aus oder kein Name im Profil). */
  name: string | null;
  /** Die angemeldete Person hat ihren eigenen Link geoeffnet. */
  own: boolean;
};

async function openInviteLanding(client: SupabaseClient, code: string, countClick: boolean): Promise<InviteLanding | null> {
  try {
    const { data, error } = await client.rpc("open_invite_landing", { p_code: code, p_count_click: countClick });
    if (error || !data || typeof data !== "object") return null;
    const row = data as { state?: unknown; name?: unknown; own?: unknown };
    if (row.state !== "open") return null;
    const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : null;
    return { name, own: row.own === true };
  } catch {
    return null;
  }
}

/** Die Einladungsseite: zaehlt einen Klick (ausser auf den eigenen Link). */
export function loadInviteLanding(client: SupabaseClient, code: string) {
  return openInviteLanding(client, code, true);
}

/** Die Startseite: zeigt den Namen noch einmal, ohne einen zweiten Klick zu zaehlen. */
export function loadInviteForStart(client: SupabaseClient, code: string) {
  return openInviteLanding(client, code, false);
}
