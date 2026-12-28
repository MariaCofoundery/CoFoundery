"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { notifyExpertFlow } from "@/features/experts/expertNotify";
import { parseEuroInput } from "@/features/experts/packageFormat";
import {
  cleanSentence,
  isExpertTopic,
  isUuid,
  parseSuggestionResult,
  readDate,
  requestErrorResult,
  suggestionSearch,
} from "@/features/experts/requestModel";
import { readTermsVersion } from "@/features/legal/termsConsent";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Tuer Fachleute (Etappe 2, Schritt 4): Fragen, Anfragen, Antworten, Buchungen, Rueckmeldungen. Jede Aktion ruft
 * genau eine Datenbankfunktion; wer was darf, prueft die Datenbank. Nach dem Vorgang geht die Pflicht-Mail ohne
 * Inhalt an die andere Seite (expertNotify).
 */

const DOOR = "/unterstuetzung";
const MINE = "/unterstuetzung/anfragen";
const INBOX = "/advisor/anbieten/anfragen";
const ADMIN = "/admin/buchungen";

async function signedIn(path: string) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(path));
  return createClient();
}

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function back(path: string, result: string, anchor = ""): never {
  revalidatePath(path);
  redirect(`${path}?ergebnis=${result}${anchor}`);
}

const anchorOf = (id: string) => (isUuid(id) ? `#anfrage-${id}` : "");

// ---------------------------------------------------------------------------
// Gruendende
// ---------------------------------------------------------------------------

/** "Wobei brauchst du gerade Unterstuetzung?" -> hoechstens zwei Vorschlaege plus Gesuch. */
export async function askForSupportAction(formData: FormData) {
  const client = await signedIn(DOOR);
  const topic = text(formData, "topic");
  if (!isExpertTopic(topic)) back(DOOR, "chooseTopic");
  const { data, error } = await client.rpc("suggest_experts", { p_topic: topic });
  const suggestion = error ? null : parseSuggestionResult(data);
  if (!suggestion) back(DOOR, requestErrorResult(error?.message));
  redirect(`${DOOR}${suggestionSearch(suggestion, cleanSentence(formData.get("sentence")))}#vorschlaege`);
}

export async function sendExpertRequestAction(formData: FormData) {
  const expertId = text(formData, "expertId");
  const form = isUuid(expertId) ? `/fachleute/${expertId}/anfragen` : DOOR;
  const client = await signedIn(form);
  const kind = text(formData, "kind") === "package" ? "package" : "office_hours";
  const packageId = text(formData, "packageId");
  const teamId = text(formData, "teamId");
  const topic = text(formData, "topic");
  // Nutzungsbedingungen (20270706120000): Das Haekchen im Formular stimmt genau der Fassung zu, die dort stand. Ohne
  // Haekchen entscheidet die Datenbank (terms_required, falls noch nicht zugestimmt).
  const termsVersion = readTermsVersion(formData.get("termsVersion"));
  const termsError = termsVersion && formData.get("terms") === "yes" ? (await client.rpc("accept_terms", { p_version: termsVersion })).error : null;
  const { data, error } = termsError
    ? { data: null, error: termsError }
    : await client.rpc("send_expert_request", {
        p_expert: expertId,
        p_kind: kind,
        p_package: kind === "package" && isUuid(packageId) ? packageId : null,
        p_team: isUuid(teamId) ? teamId : null,
        p_message: text(formData, "message"),
        p_wanted_by: readDate(formData.get("wantedBy")),
        p_topic: isExpertTopic(topic) ? topic : null,
      });
  if (error || typeof data !== "string") {
    const search = new URLSearchParams({ ergebnis: requestErrorResult(error?.message), art: kind === "package" ? "paket" : "sprechstunde" });
    if (kind === "package" && isUuid(packageId)) search.set("paket", packageId);
    redirect(`${form}?${search.toString()}`);
  }
  await notifyExpertFlow(expertId, "expert_request_new", "expert");
  back(MINE, "sent", anchorOf(data));
}

export async function withdrawExpertRequestAction(formData: FormData) {
  const client = await signedIn(MINE);
  const requestId = text(formData, "requestId");
  const { data, error } = await client.rpc("withdraw_expert_request", { p_request: requestId });
  if (error) back(MINE, requestErrorResult(error.message), anchorOf(requestId));
  await notifyExpertFlow(typeof data === "string" ? data : null, "expert_request_withdrawn", "expert");
  back(MINE, "withdrawn", anchorOf(requestId));
}

/** "stimmt so", "stimmt nicht" oder absagen (mit Grund). Wird per bind(null, step) gebunden. */
export async function teamBookingAction(step: "ok" | "disputed" | "cancel", formData: FormData) {
  const client = await signedIn(MINE);
  const requestId = text(formData, "requestId");
  const { data, error } = await client.rpc("team_expert_booking", {
    p_booking: text(formData, "bookingId"),
    p_action: step,
    p_reason: step === "cancel" ? text(formData, "reason") : null,
  });
  if (error) back(MINE, requestErrorResult(error.message), anchorOf(requestId));
  if (step === "cancel") await notifyExpertFlow(typeof data === "string" ? data : null, "expert_booking_changed", "expert");
  back(MINE, step === "cancel" ? "bookingCancelled" : "confirmed", anchorOf(requestId));
}

export async function givePackageFeedbackAction(formData: FormData) {
  const client = await signedIn(MINE);
  const requestId = text(formData, "requestId");
  const { error } = await client.rpc("give_package_feedback", {
    p_booking: text(formData, "bookingId"),
    p_body: text(formData, "body"),
    p_show_name: formData.get("showName") === "yes",
  });
  if (error) back(MINE, requestErrorResult(error.message), anchorOf(requestId));
  back(MINE, "feedbackSaved", anchorOf(requestId));
}

// ---------------------------------------------------------------------------
// Fachleute
// ---------------------------------------------------------------------------

/** Annehmen oder mit einem Satz absagen. Wird per bind(null, accept) gebunden. */
export async function answerExpertRequestAction(accept: boolean, formData: FormData) {
  const client = await signedIn(INBOX);
  const requestId = text(formData, "requestId");
  const { data, error } = await client.rpc("answer_expert_request", {
    p_request: requestId,
    p_accept: accept,
    p_reason: accept ? null : text(formData, "reason"),
  });
  if (error) back(INBOX, requestErrorResult(error.message), anchorOf(requestId));
  const requester = data && typeof data === "object" ? (data as { requester?: unknown }).requester : null;
  await notifyExpertFlow(typeof requester === "string" ? requester : null, "expert_request_answered", "team");
  back(INBOX, accept ? "accepted" : "declined", anchorOf(requestId));
}

/**
 * Nach einer angenommenen Anfrage Begleitung anbieten. Legt je Bereich nur eine Anfrage an; jede Person (bei einer
 * Team-Anfrage jede im Team) gibt unter "Konto" selbst frei, mit Frist, widerrufbar. Die Datenbank prueft alles.
 */
export async function offerAccompanimentAction(formData: FormData) {
  const client = await signedIn(INBOX);
  const requestId = text(formData, "requestId");
  const scopes = [...new Set(formData.getAll("scopes").map(String))];
  if (!isUuid(requestId)) back(INBOX, "error");
  if (scopes.length === 0) back(INBOX, "accompanimentScopes", anchorOf(requestId));
  const { error } = await client.rpc("offer_accompaniment_from_request", {
    p_request: requestId,
    p_scopes: scopes,
    p_note: text(formData, "note") || null,
  });
  if (error) back(INBOX, error.message.includes("scopes_required") ? "accompanimentScopes" : requestErrorResult(error.message), anchorOf(requestId));
  back(INBOX, "accompanimentOffered", anchorOf(requestId));
}

export async function recordExpertBookingAction(formData: FormData) {
  const client = await signedIn(INBOX);
  const requestId = text(formData, "requestId");
  const cents = parseEuroInput(text(formData, "price"));
  const date = readDate(formData.get("sessionDate"));
  if (cents === null || date === null) back(INBOX, "bookingInvalid", anchorOf(requestId));
  const { error } = await client.rpc("record_expert_booking", { p_request: requestId, p_net_cents: cents, p_session_date: date });
  if (error) back(INBOX, requestErrorResult(error.message), anchorOf(requestId));
  const { data } = await client.from("expert_requests").select("requester_user_id").eq("id", requestId).maybeSingle();
  await notifyExpertFlow(data?.requester_user_id ?? null, "expert_booking_new", "team");
  back(INBOX, "bookingSaved", anchorOf(requestId));
}

/** Bezahlt, absagen, verschieben, erstattet. Wird per bind(null, step) gebunden. */
export async function expertBookingAction(step: "paid" | "cancel" | "move" | "refunded", formData: FormData) {
  const client = await signedIn(INBOX);
  const requestId = text(formData, "requestId");
  const { data, error } = await client.rpc("update_expert_booking", {
    p_booking: text(formData, "bookingId"),
    p_action: step,
    p_reason: step === "paid" ? null : text(formData, "reason") || null,
    p_date: step === "move" ? readDate(formData.get("sessionDate")) : null,
  });
  if (error) back(INBOX, requestErrorResult(error.message), anchorOf(requestId));
  const requester = typeof data === "string" ? data : null;
  await notifyExpertFlow(requester, step === "paid" ? "expert_feedback_asked" : "expert_booking_changed", "team");
  back(INBOX, step === "paid" ? "bookingPaid" : "bookingChanged", anchorOf(requestId));
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function adminCommissionAction(formData: FormData) {
  await requirePlatformAdmin();
  const client = await createClient();
  const state = text(formData, "state");
  const { error } = await client.rpc("admin_set_booking_commission", {
    p_booking: text(formData, "bookingId"),
    p_state: ["none", "invoiced", "paid"].includes(state) ? state : "",
  });
  back(ADMIN, error ? "error" : "commissionSaved");
}
