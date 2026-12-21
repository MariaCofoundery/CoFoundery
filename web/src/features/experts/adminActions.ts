"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { notifyAdmissionDecided } from "@/features/experts/admissionNotify";
import { requirePlatformAdmin } from "@/features/moderation/access";

const PAGE = "/admin/aufnahme";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const VIEWS = new Set(["open", "decided", "tiers"]);

function back(view: string, result: string, anchor = ""): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?ansicht=${VIEWS.has(view) ? view : "open"}&ergebnis=${result}${anchor ? `#${anchor}` : ""}`);
}

/** Notiz zum Gespraech (nur Admins lesen sie). Leer speichern loescht sie. */
export async function adminSaveAdmissionNoteAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const id = String(formData.get("admissionId") ?? "");
  const view = String(formData.get("view") ?? "open");
  if (!UUID.test(id)) back(view, "error");
  const { error } = await client.rpc("admin_set_admission_note", { p_admission: id, p_note: String(formData.get("note") ?? "").trim() });
  back(view, error ? "error" : "saved", `a-${id}`);
}

const ERROR_RESULT: Record<string, string> = {
  admission_already_decided: "already",
  admission_not_advisor: "notAdvisor",
  admission_decline_reason_required: "reason",
  admission_message_required: "message",
};

/**
 * Entscheiden: spaeter (Gespraech geplant), aufnehmen, direkt Fachperson, absagen. Die Wahl kommt aus einer Auswahlgruppe im
 * Formular, nicht aus dem Namen eines Knopfes (der geht bei formAction verloren).
 */
export async function adminDecideAdmissionAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const id = String(formData.get("admissionId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!UUID.test(id) || !["later", "admitted", "direct_expert", "declined"].includes(decision)) back("open", "error");
  const reason = String(formData.get("declineReason") ?? "");
  const { data, error } = await client.rpc("admin_decide_admission", {
    p_admission: id,
    p_decision: decision,
    p_message: String(formData.get("message") ?? "").trim() || null,
    p_decline_reason: decision === "declined" && (reason === "not_yet" || reason === "stance") ? reason : null,
  });
  if (error) {
    const key = Object.keys(ERROR_RESULT).find((code) => error.message?.includes(code));
    back("open", key ? ERROR_RESULT[key] : "error", `a-${id}`);
  }
  const userId = (data as { user_id?: string } | null)?.user_id;
  if (decision !== "later" && userId) await notifyAdmissionDecided(userId);
  back(decision === "later" ? "open" : "decided", decision === "later" ? "later" : "decided");
}

/** Stufe direkt setzen (Korrektur, Zurueckstufen). Immer mit Grund; der steht im Verlauf. */
export async function adminSetAdvisorTierAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const userId = String(formData.get("userId") ?? "");
  const tier = Number(formData.get("tier"));
  const reason = String(formData.get("reason") ?? "").trim();
  if (!UUID.test(userId) || ![1, 2, 3].includes(tier)) back("tiers", "error");
  if (reason.length < 10) back("tiers", "tierReason");
  const { error } = await client.rpc("admin_set_advisor_tier", { p_user: userId, p_tier: tier, p_reason: reason });
  if (error) back("tiers", error.message?.includes("admission_not_advisor") ? "notAdvisor" : "error");
  back("tiers", "saved");
}

const PACKAGES_PAGE = "/admin/pakete";

function backToPackages(view: string, result: string): never {
  revalidatePath(PACKAGES_PAGE);
  redirect(`${PACKAGES_PAGE}?ansicht=${view === "live" ? "live" : "review"}&ergebnis=${result}`);
}

/** Paket freigeben oder mit Hinweis zurueckgeben (Schritt 3). Die Wahl kommt aus einer Auswahlgruppe, nicht vom Knopf. */
export async function adminReviewPackageAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const id = String(formData.get("versionId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!UUID.test(id) || (decision !== "approve" && decision !== "return")) backToPackages("review", "error");
  if (decision === "return" && note.length < 10) backToPackages("review", "note");
  const { error } = await client.rpc("admin_review_package", { p_version: id, p_decision: decision, p_note: note || null });
  if (error) {
    const code = error.message ?? "";
    backToPackages("review", code.includes("expert_review_own") ? "own" : code.includes("expert_package_not_in_review") ? "stale" : code.includes("expert_review_note_required") ? "note" : "error");
  }
  backToPackages("review", decision === "approve" ? "approved" : "returned");
}

/** Das Tor: Fachleute fuer Mitglieder sichtbar schalten oder wieder verbergen. Einschalten nur mit Bestaetigung. */
export async function adminSetExpertsVisibleAction(enabled: boolean, formData: FormData) {
  const client = await requirePlatformAdmin();
  if (enabled && formData.get("confirm") !== "yes") backToPackages("review", "confirm");
  const { error } = await client.rpc("admin_set_platform_switch", { p_key: "experts_visible", p_enabled: enabled });
  backToPackages("review", error ? "error" : "gate");
}
