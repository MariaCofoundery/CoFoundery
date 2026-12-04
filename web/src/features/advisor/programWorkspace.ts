import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getMyAdvisorOrgs } from "@/features/advisor/orgData";
import { getOrgTeamPrograms } from "@/features/advisor/teamProgramData";

type Org = Awaited<ReturnType<typeof getMyAdvisorOrgs>>[number];
type Program = Awaited<ReturnType<typeof getOrgTeamPrograms>>[number];

/**
 * Das Programm-Team und die Organisation, zu der es gehoert - wie es die frueheren Programmseiten gefunden haben: Die Datenbank liefert nur
 * Programme, die diese Person sehen darf. `null`, wenn die Person das Team ueber keine Organisation sieht (dann fehlen nur Verwaltung und
 * Programmangaben, nicht die Seite).
 */
export async function findMyProgram(client: SupabaseClient, programId: string): Promise<{ program: Program; org: Org } | null> {
  const orgs = await getMyAdvisorOrgs(client);
  for (const org of orgs) {
    const program = (await getOrgTeamPrograms(client, org.id)).find((entry) => entry.programId === programId);
    if (program) return { program, org };
  }
  return null;
}
