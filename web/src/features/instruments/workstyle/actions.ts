"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseWorkstyleV5Answer } from "@/features/instruments/workstyle/answers";
import { workstyleRegistryFor } from "@/features/instruments/workstyle/registry";
import { getMyWorkstylePretest, type WorkstyleSession } from "@/features/instruments/workstyle/data";

const root = "/research/workstyle-pretest";
const failure = { ok: false as const, error: "Das konnte nicht gespeichert werden. Bitte lade deinen Stand neu und versuche es noch einmal." };

/**
 * v5 (seit 13.11.2026, einzige Fassung seit 28.12.2026): Arbeitsprofil starten oder fortsetzen. Kein Forschungsteil,
 * keine Einwilligung, keine Antwortzeiten.
 */
export async function startWorkstyleV5(newAssessment = false) {
  const client = await createClient();
  const { data, error } = await client.rpc("start_workstyle_v5", { p_new: newAssessment });
  if (error) return failure;
  revalidatePath(root);
  revalidatePath("/me/profile/workstyle");
  return { ok: true as const, session: data as WorkstyleSession };
}

export async function saveWorkstyleV5(assessmentId: string, itemKey: string, input: unknown) {
  const session = await getMyWorkstylePretest("8.5a-v5");
  if (!session || session.assessment_id !== assessmentId) return failure;
  let answer;
  try {
    answer = parseWorkstyleV5Answer(itemKey, workstyleRegistryFor("8.5a-v5").pool_version, input);
  } catch { return failure; }
  const client = await createClient();
  const { data, error } = await client.rpc("save_workstyle_v5", {
    p_assessment_id: assessmentId, p_item_key: answer.item_key, p_item_version: answer.item_version,
    p_response_value: answer.response_value, p_response_option: answer.response_option, p_missing_reason: answer.missing_reason,
    p_rendered_order: answer.rendered_order,
  });
  if (error) return failure;
  const saved = data as { submitted_at: string | null; answer: WorkstyleSession["answers"][number] };
  if (saved.submitted_at !== (session.submitted_at ?? null)) {
    revalidatePath(root);
    revalidatePath("/me/profile/workstyle");
  }
  return { ok: true as const, answer: saved.answer, submitted_at: saved.submitted_at };
}
