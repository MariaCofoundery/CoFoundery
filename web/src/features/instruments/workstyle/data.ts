import "server-only";
import { createClient } from "@/lib/supabase/server";
import { CURRENT_WORKSTYLE_VERSION } from "@/features/instruments/workstyle/current";

/** Eine gespeicherte Antwort der eigenen Teilnahme (Fassung 5). */
export type WorkstyleSessionAnswer = { item_key: string; item_version: string; response_value: number | null; response_option?: string | null; rendered_order?: string[] | null; answered_at?: string; missing_reason: "cannot_assess" | null };

/**
 * Die eigene Teilnahme an der aktuellen Fassung (8.5a-v5). `submitted_at` = Arbeitsprofil fertig (29. Antwort,
 * gesetzt von der DB). Kein Forschungsteil: keine Einwilligung, kein Kontext, keine Antwortzeiten, keine Rueckmeldung.
 */
export type WorkstyleSession = {
  assessment_id: string; session_id: string; assessment_version: string; manifest_version?: string | null;
  started_at: string; submitted_at?: string | null; completed_at: string | null; answers: WorkstyleSessionAnswer[];
};

export async function getMyWorkstylePretest(version = CURRENT_WORKSTYLE_VERSION): Promise<WorkstyleSession | null> {
  const client = await createClient();
  const { data, error } = await client.rpc("get_my_workstyle_pretest_version", { p_assessment_version: version });
  if (error) throw new Error("workstyle_load_failed");
  return data as WorkstyleSession | null;
}
