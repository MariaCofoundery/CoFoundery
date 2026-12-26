"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { readTermsVersion } from "@/features/legal/termsConsent";
import { getOffer } from "@/features/offers/offerData";
import { offerErrorResult, PREFERRED_FORMATS, REQUEST_FOR, SLUG_PATTERN } from "@/features/offers/offerModel";
import { getNotificationRecipient } from "@/lib/email/notificationRecipient";
import { sendOfferRequestConfirmEmail, sendOfferRequestTeamNotice } from "@/lib/email/sendOfferRequestEmails";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Anfragen an ein Angebot von Made2Found (20270709120000). Jede Aktion ruft genau eine Datenbankfunktion; Tor,
 * Nutzungsbedingungen, Team, Programm und Grenzen prueft die Datenbank.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const MINE = "/unterstuetzung/anfragen";

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function sendOfferRequestAction(formData: FormData) {
  const slug = text(formData, "slug");
  const back = SLUG_PATTERN.test(slug) ? `/unterstuetzung/angebote/${slug}` : "/unterstuetzung/angebote";
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(back));
  const client = await createClient();

  const offerId = text(formData, "offerId");
  // Eine Auswahl: "self", "team:<id>" oder "program:<id>".
  const [forRaw, target = ""] = text(formData, "for").split(":");
  const forKind = REQUEST_FOR.find((value) => value === forRaw) ?? "self";
  const format = PREFERRED_FORMATS.find((value) => value === text(formData, "format")) ?? "either";
  const size = Number(text(formData, "groupSize"));

  // Nutzungsbedingungen (20270706120000): das Haekchen im Formular, wenn noch nicht zugestimmt.
  const termsVersion = readTermsVersion(formData.get("termsVersion"));
  const termsError = termsVersion && formData.get("terms") === "yes" ? (await client.rpc("accept_terms", { p_version: termsVersion })).error : null;
  const { error } = termsError
    ? { error: termsError }
    : await client.rpc("send_m2f_offer_request", {
        p_offer: UUID.test(offerId) ? offerId : null,
        p_for: forKind,
        p_team: forKind === "team" && UUID.test(target) ? target : null,
        p_org: forKind === "program" && UUID.test(target) ? target : null,
        p_message: text(formData, "message"),
        p_format: format,
        p_group_size: Number.isInteger(size) && size > 0 ? size : null,
      });
  if (error) redirect(`${back}?ergebnis=${offerErrorResult(error.message)}#anfrage`);

  // Mail ans Team und Eingangsbestaetigung an die eigene Konto-Adresse, in der eigenen Sprache. Beigabe: Ein
  // Fehler beim Versand aendert nichts an der gespeicherten Anfrage.
  const [offer, recipient] = await Promise.all([
    SLUG_PATTERN.test(slug) ? getOffer(client, slug).catch(() => null) : Promise.resolve(null),
    getNotificationRecipient(user.id).catch(() => null),
  ]);
  const offerTitle = offer?.title ?? null;
  await Promise.allSettled([
    sendOfferRequestTeamNotice({ channel: "member", offerTitle }),
    ...(recipient ? [sendOfferRequestConfirmEmail({ recipientEmail: recipient.email, channel: "member", offerTitle, language: recipient.locale === "en" ? "en" : "de" })] : []),
  ]);
  revalidatePath(MINE);
  redirect(`${MINE}?ergebnis=offerSent#angebote`);
}

export async function withdrawOfferRequestAction(formData: FormData) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(MINE));
  const client = await createClient();
  const id = text(formData, "requestId");
  const { error } = await client.rpc("withdraw_m2f_offer_request", { p_request: UUID.test(id) ? id : null });
  revalidatePath(MINE);
  redirect(`${MINE}?ergebnis=${error ? "error" : "offerWithdrawn"}#angebote`);
}
