import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * "Nur Founder" (03.12.2026, Migration 20270611120000): Konten, die ueber einen Programmcode oder Teamlink einem Programm zugestimmt
 * haben, bekommen keine Advisor-Rolle und keine eigene Organisation, bis eine Organisation sie ausdruecklich aufnimmt. Die Datenbank
 * setzt das durch; hier liest die Oberflaeche nur, ob das eigene Konto betroffen ist, damit sie "Advisor" gar nicht erst anbietet.
 */
export async function isFounderOnlyAccount(client: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await client.from("founder_only_accounts").select("user_id").eq("user_id", userId).maybeSingle();
  return !error && Boolean(data);
}
