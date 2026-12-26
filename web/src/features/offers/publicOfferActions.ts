"use server";

import { redirect } from "next/navigation";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { PUBLIC_FOR, publicRequestErrorKey, safePublicReturn } from "@/features/offers/publicOfferModel";
import { sendOfferRequestConfirmEmail, sendOfferRequestTeamNotice } from "@/lib/email/sendOfferRequestEmails";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
/** Schneller als drei Sekunden fuellt niemand das Formular aus - das sind Programme. */
const MIN_FILL_MS = 3000;

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Anfrage ohne Konto von der oeffentlichen Workshop-Seite (20270710120000). Zwei leise Spam-Bremsen vor der
 * Datenbank: ein unsichtbares Feld, das Menschen leer lassen, und eine Mindestzeit. Beide antworten so, als waere
 * alles gut gegangen - wer automatisch absendet, soll nichts daraus lernen. Alles andere (Tor, Pruefung, Grenzen je
 * Adresse und Stunde, Hinweis ans Team) macht die Datenbank.
 */
export async function submitPublicOfferRequestAction(formData: FormData) {
  const back = safePublicReturn(text(formData, "back"));
  const done = `${back}?gesendet=1#anfrage`;
  const fail = (key: string) => redirect(`${back}?fehler=${key}#anfrage`);

  const startedAt = Number(text(formData, "t"));
  if (text(formData, "website") || !Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_MS) redirect(done);
  if (formData.get("privacy") !== "on") fail("privacy");

  const forKind = text(formData, "for");
  const offer = text(formData, "offer");
  if (!PUBLIC_FOR.includes(forKind as (typeof PUBLIC_FOR)[number]) || (offer && !UUID.test(offer))) fail("invalid");

  const client = await createClient();
  const { error } = await client.rpc("submit_m2f_public_request", {
    p_offer: offer || null,
    p_name: text(formData, "name"),
    p_email: text(formData, "email"),
    p_for: forKind,
    p_organization: text(formData, "organization") || null,
    p_message: text(formData, "message"),
  });
  if (error) fail(publicRequestErrorKey(error.message));

  // Erst nach dem Speichern: Mail ans Team und Eingangsbestaetigung (nur der Titel aus der Datenbank, sonst nichts
  // aus dem Formular). Ein Fehler beim Versand aendert nichts an der gespeicherten Anfrage.
  const catalog = offer ? await getPublicCatalog() : null;
  const offerTitle = catalog?.open ? (catalog.offers.find((o) => o.id === offer)?.title ?? null) : null;
  await Promise.allSettled([
    sendOfferRequestTeamNotice({ channel: "public", offerTitle }),
    sendOfferRequestConfirmEmail({ recipientEmail: text(formData, "email").toLowerCase(), channel: "public", offerTitle, language: "de" }),
  ]);
  redirect(done);
}
