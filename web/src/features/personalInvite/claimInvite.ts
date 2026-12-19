import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Nach der Anmeldung ueber einen Einladungslink: Herkunft festhalten.
 *
 * Laeuft mit dem angemeldeten Client der neuen Person. Die Datenbank (claim_signup_invite) entscheidet, ob es zaehlt:
 * nur neue Konten, nur einmal, nie der eigene Link, kein gesperrter oder ruhender, hoechstens 20 je Link in 30 Tagen.
 *
 * DIESER SCHRITT BLOCKIERT NIE DIE ANMELDUNG. Klappt er nicht, ist die Person trotzdem drin - es fehlt nur die
 * Zuordnung, und im Einstieg kommt dann die freiwillige Frage.
 */
export async function claimSignupInvite(client: SupabaseClient, code: string | null): Promise<boolean> {
  if (!code) return false;
  try {
    const { data, error } = await client.rpc("claim_signup_invite", { p_code: code });
    return !error && data === true;
  } catch {
    return false;
  }
}
