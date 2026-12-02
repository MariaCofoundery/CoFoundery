"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isProgramView } from "@/features/advisor/programViews";
import { deliverProgramStepMessages } from "@/features/advisor/programStepReminders";
import { createClient } from "@/lib/supabase/server";

/**
 * Programmablauf (02.12.2026): speichern (Organisation), neuen Bereichen zustimmen (Founder), Team erinnern (Programmleitung).
 * Die Regeln stehen in der Datenbank (Migration 20270604120000); hier wird nur weitergereicht und zurueckgeleitet.
 */
const flowTab = (orgId: string, extra = "") => `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=enroll${extra}#programmablauf`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const flowParam = (flowId: string) => (UUID.test(flowId) ? `&flow=${flowId}` : "");

/** Wortlaut-Stand des Hinweises bei neu hinzugenommenen Bereichen (`text_version`). Bei geaendertem Text hochzaehlen. */
const VIEWS_EXTENSION_TEXT_VERSION = "program-views-extension-2026-12-02";

async function requireUser(next: string) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(next)}`);
  return client;
}

export async function saveProgramFlowAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(flowTab(orgId));
  let steps: { view: string; required: boolean; due_on: string | null }[] = [];
  try {
    const raw = JSON.parse(String(formData.get("steps") ?? "[]")) as unknown;
    steps = (Array.isArray(raw) ? raw : []).flatMap((entry) => {
      const e = (entry ?? {}) as Record<string, unknown>;
      if (!isProgramView(e.view)) return [];
      const required = e.required !== false;
      const due = typeof e.dueOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.dueOn) && required ? e.dueOn : null;
      return [{ view: e.view, required, due_on: due }];
    });
  } catch {
    redirect(flowTab(orgId, "&flowError=invalid"));
  }
  // Benannte Ablaeufe (02.12.2026): mit flowId wird genau dieser Ablauf gespeichert (auch sein Name), sonst der Standard.
  const flowId = String(formData.get("flowId") ?? "");
  const name = String(formData.get("name") ?? "").trim().slice(0, 80) || null;
  if (steps.length === 0) redirect(flowTab(orgId, `${flowParam(flowId)}&flowError=empty`));
  const { error } = UUID.test(flowId)
    ? await client.rpc("save_program_flow_steps", { p_flow_id: flowId, p_name: name, p_steps: steps })
    : await client.rpc("save_program_flow", { p_org_id: orgId, p_steps: steps });
  if (error) {
    const msg = error.message ?? "";
    const code = msg.includes("needs_work") ? "needsWork" : msg.includes("owner_required") ? "forbidden" : msg.includes("emotional_optional") ? "emotionalOptional" : msg.includes("program_flows_name_unique") || msg.includes("duplicate key") ? "nameTaken" : "invalid";
    redirect(flowTab(orgId, `${flowParam(flowId)}&flowError=${code}`));
  }
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(flowTab(orgId, `${flowParam(flowId)}&flowSaved=1`));
}

/** Neuer Ablauf als Kopie (eines anderen oder des Standards). */
export async function createProgramFlowAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(flowTab(orgId));
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const copyFrom = String(formData.get("copyFrom") ?? "");
  if (!name) redirect(flowTab(orgId, "&flowError=name"));
  const { data, error } = await client.rpc("create_program_flow", { p_org_id: orgId, p_name: name, p_copy_from: UUID.test(copyFrom) ? copyFrom : null });
  if (error) redirect(flowTab(orgId, `&flowError=${(error.message ?? "").includes("unique") || (error.message ?? "").includes("duplicate") ? "nameTaken" : "invalid"}`));
  revalidatePath("/advisor/organisation");
  redirect(flowTab(orgId, `${flowParam(String(data ?? ""))}&flowCreated=1`));
}

export async function deleteProgramFlowAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(flowTab(orgId));
  const flowId = String(formData.get("flowId") ?? "");
  const { error } = await client.rpc("delete_program_flow", { p_flow_id: flowId });
  if (error) redirect(flowTab(orgId, `${flowParam(flowId)}&flowError=${(error.message ?? "").includes("in_use") ? "inUse" : "invalid"}`));
  revalidatePath("/advisor/organisation");
  redirect(flowTab(orgId, "&flowDeleted=1"));
}

/** Einem offenen Code oder noch nicht eingeloesten Teamlink einen anderen Ablauf geben. */
export async function assignProgramFlowAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const back = `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=enroll`;
  const client = await requireUser(back);
  const kind = formData.get("kind") === "invite" ? "invite" : "code";
  const { error } = await client.rpc("assign_program_flow", { p_kind: kind, p_entry_id: String(formData.get("entryId") ?? ""), p_flow_id: String(formData.get("flowId") ?? "") });
  revalidatePath("/advisor/organisation");
  redirect(`${back}${error ? "&flowError=assign" : "&flowAssigned=1"}#${kind === "invite" ? "org-invite-title" : "org-codes-title"}`);
}

export async function consentProgramViewsAction(formData: FormData) {
  const client = await requireUser("/programm");
  const programId = String(formData.get("programId") ?? "");
  const views = formData.getAll("views").map(String).filter(isProgramView);
  const { error } = await client.rpc("consent_team_program_views", { p_program_id: programId, p_views: views, p_text_version: VIEWS_EXTENSION_TEXT_VERSION });
  revalidatePath("/programm");
  redirect(error ? "/programm?ablauf=fehler" : "/programm?ablauf=zugestimmt");
}

export async function nudgeProgramTeamAction(formData: FormData) {
  const back = String(formData.get("back") ?? "/advisor/teams");
  const safeBack = back.startsWith("/advisor/") ? back : "/advisor/teams";
  const client = await requireUser(safeBack);
  const programId = String(formData.get("programId") ?? "");
  const { data, error } = await client.rpc("nudge_program_team", { p_program_id: programId });
  const join = safeBack.includes("?") ? "&" : "?";
  if (error) redirect(`${safeBack}${join}erinnert=${(error.message ?? "").includes("too_soon") ? "zufrueh" : "fehler"}`);
  const rows = ((data ?? []) as { recipient_user_id: string; wants_email: boolean }[]).map((row) => ({ ...row, program_id: programId }));
  await deliverProgramStepMessages(rows, "program_step_nudge").catch(() => null);
  revalidatePath("/advisor/teams");
  redirect(`${safeBack}${join}erinnert=ja`);
}
