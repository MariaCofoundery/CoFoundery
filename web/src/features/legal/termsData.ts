import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { NO_TERMS, parseTermsStatus, type TermsStatus } from "@/features/legal/termsConsent";

/**
 * Stand der eigenen Zustimmung. Bei einem Fehler: nichts offen - Karte und Hinweis fallen dann weg, und die Pflicht
 * prueft ohnehin die Datenbank bei der Anfrage (send_expert_request).
 */
export async function getMyTermsStatus(client: SupabaseClient): Promise<TermsStatus> {
  try {
    const { data, error } = await client.rpc("get_my_terms_status");
    return error ? NO_TERMS : parseTermsStatus(data);
  } catch {
    return NO_TERMS;
  }
}
