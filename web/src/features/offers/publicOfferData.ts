import "server-only";

import { cache } from "react";
import { parsePublicCatalog, parsePublicOffer, type PublicCatalog, type PublicOffer } from "@/features/offers/publicOfferModel";
import { createClient } from "@/lib/supabase/server";

/**
 * Oeffentlich lesen (ohne Anmeldung). Das Tor (offers_public) prueft die Datenbank: ist es zu, kommt { open: false }
 * beziehungsweise null. Fehler zaehlen wie "zu" - eine oeffentliche Seite zeigt lieber nichts als halbe Daten.
 */
export const getPublicCatalog = cache(async (): Promise<PublicCatalog> => {
  const client = await createClient();
  const { data, error } = await client.rpc("public_m2f_catalog");
  return error ? { open: false } : parsePublicCatalog(data);
});

export const getPublicOffer = cache(async (slug: string): Promise<PublicOffer | null> => {
  const client = await createClient();
  const { data, error } = await client.rpc("public_m2f_offer", { p_slug: slug });
  return error ? null : parsePublicOffer(data);
});
