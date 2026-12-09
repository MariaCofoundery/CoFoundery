"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Founder Setup im Team-Arbeitsplatz (02.12.2026): Hinweise geben, antworten, erledigt markieren; der neuen Zustimmungsfassung zustimmen. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KEY = /^[a-z_]{2,40}$/;
// Zurueck nur in den eigenen Bereich: Advisor-Teamseiten (Setup, Durchgang-Schritt Setup) oder Setup-Seiten eines Teams.
const safeBack = (value: FormDataEntryValue | null, fallback: string) => {
  const v = String(value ?? "");
  // Seit 09.12.2026 auch der Schritt „Founder Setup“ im Durchgang der Begleitung.
  return /^\/(advisor\/teams\/[0-9a-f-]{36}\/setup|advisor\/teams\/[0-9a-f-]{36}\/durchgang\?schritt=setup|teams\/[0-9a-f-]{36}\/setup(\/[a-z_]+)?)(#[a-z_-]+)?$/.test(v) ? v : fallback;
};

async function requireUser(next: string) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(next)}`);
  return client;
}

const withStatus = (back: string, status: string) => {
  const [path, anchor] = back.split("#");
  return `${path}${path.includes("?") ? "&" : "?"}hinweis=${status}${anchor ? `#${anchor}` : ""}`;
};

export async function addProgramSetupHintAction(formData: FormData) {
  const programId = String(formData.get("programId") ?? "");
  const itemKey = String(formData.get("itemKey") ?? "");
  const back = safeBack(formData.get("back"), `/advisor/teams/${programId}/setup`);
  const client = await requireUser(back);
  const body = String(formData.get("body") ?? "").trim().slice(0, 2000);
  if (!UUID.test(programId) || !KEY.test(itemKey) || !body) redirect(withStatus(back, "leer"));
  const { error } = await client.rpc("add_program_setup_hint", { p_program_id: programId, p_item_key: itemKey, p_body: body });
  revalidatePath(back.split("#")[0]);
  redirect(withStatus(back, error ? "fehler" : "gesendet"));
}

export async function replyProgramSetupHintAction(formData: FormData) {
  const back = safeBack(formData.get("back"), "/dashboard");
  const client = await requireUser(back);
  const hintId = String(formData.get("hintId") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 2000);
  if (!UUID.test(hintId) || !body) redirect(withStatus(back, "leer"));
  const { error } = await client.rpc("reply_program_setup_hint", { p_hint_id: hintId, p_body: body });
  revalidatePath(back.split("#")[0]);
  redirect(withStatus(back, error ? "fehler" : "geantwortet"));
}

export async function resolveProgramSetupHintAction(formData: FormData) {
  const back = safeBack(formData.get("back"), "/dashboard");
  const client = await requireUser(back);
  const hintId = String(formData.get("hintId") ?? "");
  const { error } = await client.rpc("set_program_setup_hint_resolved", { p_hint_id: hintId, p_resolved: formData.get("resolved") === "yes" });
  revalidatePath(back.split("#")[0]);
  redirect(withStatus(back, error ? "fehler" : "erledigt"));
}

export async function reconsentProgramAction(formData: FormData) {
  const client = await requireUser("/programm");
  const { error } = await client.rpc("reconsent_team_program", { p_program_id: String(formData.get("programId") ?? "") });
  revalidatePath("/programm");
  redirect(error ? "/programm?ablauf=fehler" : "/programm?ablauf=zugestimmt");
}
