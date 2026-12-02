import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getTeamProgramCodeSummary, getTeamProgramInvite } from "@/features/advisor/teamProgramData";
import { programEntryFromPath } from "@/features/auth/betaAccess";

/**
 * Programm-Einstieg (02.12.2026): Wer ueber einen Programmcode oder Teamlink kommt, will zu seinem Team - nicht zwischen Align, Find und Connect waehlen.
 * Hier steht nur, ob der Zielpfad ein solcher Einstieg ist und wie die Organisation heisst (wenn Code oder Link gueltig sind). Pfad allein erlaubt nichts:
 * Code und Link prueft weiterhin die Datenbank, wenn die Person dort ankommt.
 */
export type ProgramEntryInfo = { orgName: string | null };

export async function getProgramEntryInfo(client: SupabaseClient, next: string): Promise<ProgramEntryInfo | null> {
  const entry = programEntryFromPath(next);
  if (!entry || entry.kind === "advisor-org") return null;
  try {
    const orgName = entry.kind === "code"
      ? (await getTeamProgramCodeSummary(client, entry.value))?.orgName ?? null
      : (await getTeamProgramInvite(client, entry.value))?.orgName ?? null;
    return { orgName };
  } catch {
    return { orgName: null };
  }
}
