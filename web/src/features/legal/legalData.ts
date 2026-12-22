import "server-only";

import { parsePublicLegalText, type LegalTextKey, type PublicLegalText } from "@/features/legal/legalModel";
import { createClient } from "@/lib/supabase/server";

/** Oeffentlich lesbare Fassung eines Rechtstexts (auch ohne Konto). Fehler = null; die Seite entscheidet ueber den Rueckfall. */
export async function getPublicLegalText(key: LegalTextKey): Promise<PublicLegalText | null> {
  try {
    const client = await createClient();
    const { data, error } = await client.rpc("get_legal_text", { p_key: key });
    return error ? null : parsePublicLegalText(data);
  } catch {
    return null;
  }
}
