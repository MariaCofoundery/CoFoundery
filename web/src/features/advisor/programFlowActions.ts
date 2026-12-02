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
  if (steps.length === 0) redirect(flowTab(orgId, "&flowError=empty"));
  const { error } = await client.rpc("save_program_flow", { p_org_id: orgId, p_steps: steps });
  if (error) {
    const msg = error.message ?? "";
    const code = msg.includes("needs_work") ? "needsWork" : msg.includes("owner_required") ? "forbidden" : msg.includes("emotional_optional") ? "emotionalOptional" : "invalid";
    redirect(flowTab(orgId, `&flowError=${code}`));
  }
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(flowTab(orgId, "&flowSaved=1"));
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
