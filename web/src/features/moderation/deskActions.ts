"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireModerator } from "@/features/moderation/access";
import {
  ACTION_LEVELS,
  deskErrorResult,
  deskUrl,
  deskView,
  isActionKind,
  suspensionEnd,
  type DeskResult,
  type DeskView,
} from "@/features/moderation/deskModel";
import { sendModerationMail } from "@/features/moderation/moderationNotify";

/**
 * Handeln auf der Moderationsseite (Etappe 2, Schritt 2). Jede Aktion ruft genau eine Datenbankfunktion; was wer darf
 * (Stufe 1/2 Moderation, ab 3 Admin, Sperre und Ausschluss mit zweiter Person, Einspruch nur Unbeteiligte), entscheidet
 * die Datenbank. Die Seite zeigt nur die passende Rueckmeldung.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function uuid(formData: FormData, name: string) {
  const value = text(formData, name);
  return UUID.test(value) ? value : null;
}

function back(view: DeskView, result: DeskResult): never {
  revalidatePath("/admin/moderation");
  redirect(deskUrl(view, result));
}

export async function closeReportAction(formData: FormData) {
  const { client, isAdmin } = await requireModerator();
  const view = deskView(text(formData, "view"), isAdmin);
  const id = uuid(formData, "reportId");
  const source = text(formData, "source");
  const outcome = text(formData, "outcome");
  if (!id || (source !== "safety" && source !== "legacy") || (outcome !== "no_action" && outcome !== "action")) back(view, "invalid");
  const { error } = await client.rpc("moderation_close_report", { p_source: source, p_report: id, p_outcome: outcome });
  back(view, error ? deskErrorResult(error.message) : "closed");
}

export async function createModerationActionAction(formData: FormData) {
  const { client, isAdmin } = await requireModerator();
  const view = deskView(text(formData, "view"), isAdmin);
  const kind = text(formData, "kind");
  const userId = uuid(formData, "userId");
  const reason = text(formData, "reason");
  const message = text(formData, "message");
  if (!isActionKind(kind) || !userId) back(view, "invalid");
  if (reason.length < 10 || reason.length > 1000) back(view, "reason_required");
  if (kind !== "hide" && (message.length < 20 || message.length > 1200)) back(view, "message_required");

  const source = text(formData, "source");
  const reportId = uuid(formData, "reportId");
  const targetKind = text(formData, "targetKind");
  const targetId = uuid(formData, "targetId");
  if (kind === "hide" && (!targetId || (targetKind !== "network_message" && targetKind !== "org_chat_message" && targetKind !== "package_feedback"))) back(view, "target_missing");
  const endsAt = kind === "suspension" ? suspensionEnd(text(formData, "endsOn")) : null;
  if (kind === "suspension" && !endsAt) back(view, "ends_invalid");
  const demoteTo = kind === "demotion" ? Number(text(formData, "demoteTo")) : null;
  if (kind === "demotion" && demoteTo !== 1 && demoteTo !== 2) back(view, "demote_invalid");

  const { data, error } = await client.rpc("moderation_create_action", {
    p_user: userId,
    p_level: ACTION_LEVELS[kind],
    p_kind: kind,
    p_reason: reason,
    p_message: kind === "hide" ? message || null : message,
    p_report: source === "safety" ? reportId : null,
    p_legacy_report: source === "legacy" ? reportId : null,
    p_target_kind: kind === "hide" ? targetKind : null,
    p_target_id: kind === "hide" ? targetId : null,
    p_ends_at: endsAt,
    p_demote_to: demoteTo,
    p_acute: formData.get("acute") === "on",
  });
  if (error) back(view, deskErrorResult(error.message));
  const created = data as { user_id?: string; status?: string; hearing?: boolean } | null;
  // Pflichtmail ohne Inhalt, sobald die Person etwas lesen soll: wirksam (Stufe 1) oder zur Anhoerung eingeladen.
  // Ausblenden (Stufe 2) bekommt wie in der Datenbank (moderation_apply_internal) keinen eigenen Hinweis und keine Mail.
  if (created?.user_id && kind !== "hide" && (created.status === "active" || created.hearing)) await sendModerationMail(created.user_id);

  // Die Meldung gleich mit schliessen ("gehandelt"), wenn gewuenscht. Die meldende Person bekommt dann ihren Hinweis.
  if (reportId && (source === "safety" || source === "legacy") && formData.get("closeReport") === "on") {
    await client.rpc("moderation_close_report", { p_source: source, p_report: reportId, p_outcome: "action" });
  }
  back(view, created?.status === "active" ? "created" : "proposed");
}

export async function confirmModerationActionAction(formData: FormData) {
  const { client, isAdmin } = await requireModerator();
  const id = uuid(formData, "actionId");
  if (!id) back("massnahmen", "invalid");
  const { data, error } = await client.rpc("moderation_confirm_action", { p_action: id });
  if (error) back("massnahmen", deskErrorResult(error.message));
  const confirmed = data as { user_id?: string } | null;
  if (confirmed?.user_id) await sendModerationMail(confirmed.user_id);
  back(deskView("massnahmen", isAdmin), "confirmed");
}

export async function rejectModerationActionAction(formData: FormData) {
  const { client } = await requireModerator();
  const id = uuid(formData, "actionId");
  if (!id) back("massnahmen", "invalid");
  const { error } = await client.rpc("moderation_reject_action", { p_action: id });
  back("massnahmen", error ? deskErrorResult(error.message) : "rejected");
}

export async function liftModerationActionAction(formData: FormData) {
  const { client } = await requireModerator();
  const id = uuid(formData, "actionId");
  const reason = text(formData, "liftReason");
  if (!id) back("massnahmen", "invalid");
  if (reason.length < 10 || reason.length > 1000) back("massnahmen", "reason_required");
  const { error } = await client.rpc("moderation_lift_action", { p_action: id, p_reason: reason });
  back("massnahmen", error ? deskErrorResult(error.message) : "lifted");
}

export async function decideAppealAction(formData: FormData) {
  const { client } = await requireModerator();
  const id = uuid(formData, "actionId");
  const outcome = text(formData, "outcome");
  const message = text(formData, "decisionMessage");
  if (!id || (outcome !== "upheld" && outcome !== "lifted")) back("massnahmen", "invalid");
  if (message.length < 20 || message.length > 1200) back("massnahmen", "message_required");
  const { data, error } = await client.rpc("moderation_decide_appeal", { p_action: id, p_outcome: outcome, p_message: message });
  if (error) back("massnahmen", deskErrorResult(error.message));
  const decided = data as { user_id?: string } | null;
  if (decided?.user_id) await sendModerationMail(decided.user_id);
  back("massnahmen", "appeal");
}

/** Moderator:innen benennen oder entziehen. Nur Admins (die Datenbank prueft das). */
export async function setModeratorAction(formData: FormData) {
  const { client, isAdmin } = await requireModerator();
  if (!isAdmin) back("offen", "admin_only");
  const on = text(formData, "on") === "1";
  let userId = uuid(formData, "userId");
  if (on) {
    const email = text(formData, "email");
    if (!email.includes("@") || email.length > 320) back("team", "invalid");
    if (formData.get("confidentiality") !== "on") back("team", "invalid");
    const { data } = await client.rpc("admin_find_user_by_email", { p_email: email });
    userId = typeof data === "string" && UUID.test(data) ? data : null;
    if (!userId) back("team", "not_found_email");
  }
  if (!userId) back("team", "invalid");
  const { error } = await client.rpc("admin_set_moderator", {
    p_user: userId,
    p_on: on,
    p_confidentiality_confirmed: on,
  });
  back("team", error ? deskErrorResult(error.message) : "moderator");
}
