"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ecAnswerArgs } from "@/features/instruments/emotional/answers";
import { EC_FLOW_HREF, EC_REPORT_HREF, EC_STRAIN_TEXT_VERSION } from "@/features/instruments/emotional/current";
import type { EcState } from "@/features/instruments/emotional/data";

const failure = { ok: false as const, error: "Das hat gerade nicht geklappt. Deine gespeicherten Antworten bleiben erhalten." };

function refresh() {
  revalidatePath(EC_FLOW_HREF);
  revalidatePath(EC_REPORT_HREF);
  revalidatePath("/me/profile");
  revalidatePath("/align");
}

/** Starten oder fortsetzen; `fresh` beginnt nach einem abgeschlossenen Durchgang einen neuen. */
export async function startEmotionalCompetence(fresh = false) {
  const client = await createClient();
  const { data, error } = await client.rpc("start_emotional_competence", { p_new: fresh });
  if (error) return failure;
  refresh();
  return { ok: true as const, state: data as EcState };
}

export async function saveEmotionalCompetence(runId: string, itemKey: string, input: unknown) {
  let args;
  try { args = ecAnswerArgs(itemKey, input); } catch { return failure; }
  const client = await createClient();
  const { data, error } = await client.rpc("save_emotional_competence", { p_run_id: runId, ...args });
  if (error) return failure;
  const saved = data as { submitted_at: string | null };
  if (saved.submitted_at) refresh();
  return { ok: true as const, submitted_at: saved.submitted_at };
}

/** Block 8: Zustimmen (nur waehrend eines Durchgangs) oder Ablehnen/Widerrufen (jederzeit; loescht die Antworten). */
export async function decideEmotionalCompetenceStrain(runId: string, consent: boolean) {
  const client = await createClient();
  const { data, error } = await client.rpc("set_emotional_competence_strain", { p_run_id: runId, p_consent: consent, p_text_version: EC_STRAIN_TEXT_VERSION });
  if (error) return failure;
  refresh();
  return { ok: true as const, state: data as EcState };
}

/** Einen Durchgang ganz loeschen (Formular im Bericht). */
export async function deleteEmotionalCompetenceAction(formData: FormData) {
  const runId = String(formData.get("runId") ?? "");
  if (!runId) return;
  const client = await createClient();
  await client.rpc("delete_my_emotional_competence", { p_run_id: runId });
  refresh();
}

/** Widerruf von Block 8 aus dem Bericht heraus (Formular). */
export async function withdrawEmotionalCompetenceStrainAction(formData: FormData) {
  const runId = String(formData.get("runId") ?? "");
  if (!runId) return;
  await decideEmotionalCompetenceStrain(runId, false);
}

/** Teamfreigabe je Bereich (Formular auf /teams/<id>/emotionale-kompetenzen). Die Datenbank prueft Mitgliedschaft und Bereiche. */
export async function setEcTeamShareAction(formData: FormData) {
  const teamId = String(formData.get("teamId") ?? "");
  if (!teamId) return;
  const areas = formData.getAll("areas").map(String);
  const client = await createClient();
  const { error } = await client.rpc("set_ec_team_share", { p_team_id: teamId, p_areas: areas });
  const path = `/teams/${encodeURIComponent(teamId)}/emotionale-kompetenzen`;
  revalidatePath(path);
  revalidatePath(EC_REPORT_HREF);
  redirect(`${path}?freigabe=${error ? "fehler" : "gespeichert"}`);
}
