import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getMyAdvisorOrgs } from "@/features/advisor/orgData";
import { parseChecklist, type ProgramChecklist } from "@/features/advisor/programChecklistModel";
import { viewsFromDb, type ProgramView } from "@/features/advisor/programViews";

/**
 * Die Teams im Programm, wie sie die Programmleitung und die zugeordneten Coaches sehen (Accelerator-Programm, 01.12.2026).
 * `get_org_team_programs` liefert nur, was die Person sehen darf (Leitung: alle Teams, Coach: die eigenen); die Checkliste und die
 * Werkzeuge kommen aus Funktionen, die erneut prüfen (Zustimmung aller, Liste, Programmende). Die Seite entscheidet nichts.
 */
export type StaffProgram = {
  programId: string;
  orgId: string;
  orgName: string;
  teamId: string;
  teamName: string | null;
  isContact: boolean;
  memberCount: number;
  /** Woher das Team kam (Code oder Link der Organisation, 03.12.2026). Nur wer Teams einladen darf sieht das; sonst null. */
  origin: { kind: "code" | "invite"; label: string | null } | null;
  checklist: ProgramChecklist | null;
};

export async function listStaffPrograms(client: SupabaseClient): Promise<StaffProgram[]> {
  const orgs = await getMyAdvisorOrgs(client);
  const perOrg = await Promise.all(
    orgs.map(async (org) => {
      const [{ data }, { data: originData }] = await Promise.all([
        client.rpc("get_org_team_programs", { p_org_id: org.id }),
        client.rpc("list_program_origins", { p_org_id: org.id }),
      ]);
      const origins = new Map<string, { kind: "code" | "invite"; label: string | null }>();
      for (const row of (Array.isArray(originData) ? originData : []) as Record<string, unknown>[]) {
        if (row.kind === "code" || row.kind === "invite") origins.set(String(row.program_id), { kind: row.kind, label: (row.label as string | null) ?? null });
      }
      return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
        origin: origins.get(row.program_id as string) ?? null,
        programId: row.program_id as string,
        orgId: org.id,
        orgName: org.name,
        teamId: row.team_id as string,
        teamName: (row.team_name as string | null) ?? null,
        isContact: row.is_contact === true,
        memberCount: Number(row.member_count ?? 0),
      }));
    }),
  );
  const rows = perOrg.flat();
  return Promise.all(rows.map(async (row) => ({ ...row, checklist: await getProgramChecklist(client, row.programId) })));
}

export async function getProgramChecklist(client: SupabaseClient, programId: string): Promise<ProgramChecklist | null> {
  const { data, error } = await client.rpc("get_program_team_checklist", { p_program_id: programId });
  return error ? null : parseChecklist(data);
}

export async function getStaffProgram(client: SupabaseClient, programId: string): Promise<StaffProgram | null> {
  const all = await listStaffPrograms(client);
  return all.find((program) => program.programId === programId) ?? null;
}

async function rpcOrNull<T>(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T | null> {
  const { data, error } = await client.rpc(fn, args);
  return error ? null : (data as T);
}

export const getProgramFinancing = (client: SupabaseClient, teamId: string) =>
  rpcOrNull<{ items: { item_key: string; status: string; updated_at: string }[]; alignments: { started_at: string; closed_at: string | null; people: { name: string; answers: Record<string, string> }[] }[] }>(client, "get_program_team_financing", { p_team_id: teamId });

export const getProgramCheckIns = (client: SupabaseClient, teamId: string) =>
  rpcOrNull<{ interval_days: number; open_round: boolean; rounds: { started_at: string; closed_at: string | null; topics: { item_key: string | null; custom_text: string | null; same: number; partly: number; talk: number }[] }[] }>(client, "get_program_team_check_ins", { p_team_id: teamId });

export const getProgramTestProjects = (client: SupabaseClient, teamId: string) =>
  rpcOrNull<{ projects: { project_id: string; pair: string[]; title: string; task: string; weeks: number; status: string; started_at: string | null; ends_at: string | null; closed_at: string | null; phases: { phase: string; people: { name: string; outcome: string | null; answers: { q: string; a: string }[] }[] }[] }[] }>(client, "get_program_team_test_projects", { p_team_id: teamId });

export const getProgramPersonValues = (client: SupabaseClient, personId: string) =>
  rpcOrNull<{ slot: number; value_key: string; label: string | null; meaning: string | null }[]>(client, "get_program_person_values", { p_person_id: personId });

export const getProgramPersonVenture = (client: SupabaseClient, personId: string, teamId: string) =>
  rpcOrNull<{ person_id: string; submitted_at: string; answers: { item_key: string; value: Record<string, unknown> | null; missing_reason: string | null }[] } | null>(client, "get_program_person_venture", { p_person_id: personId, p_team_id: teamId });

export type ProgramMeta = {
  programId: string;
  teamId: string;
  teamName: string | null;
  orgName: string;
  accessEndsAt: string | null;
  views: ProgramView[];
  isActive: boolean;
};

/** Stammdaten für die Teamseiten; `null`, wer das Programm nicht sehen darf. */
export async function getProgramMeta(client: SupabaseClient, programId: string): Promise<ProgramMeta | null> {
  const { data, error } = await client.rpc("get_program_staff_meta", { p_program_id: programId });
  const row = ((data ?? []) as Record<string, unknown>[])[0];
  if (error || !row) return null;
  return {
    programId: row.program_id as string,
    teamId: row.team_id as string,
    teamName: (row.team_name as string | null) ?? null,
    orgName: row.org_name as string,
    accessEndsAt: (row.access_ends_at as string | null) ?? null,
    views: viewsFromDb(row.views),
    isActive: row.is_active === true,
  };
}

/** Hintergrund, wie zugestimmt: Ort, Branchen, Fachwissen - ohne Kurzbeschreibung (Sicherheitsdurchsicht 01.12.2026). */
export const getProgramPersonBackground = async (client: SupabaseClient, personId: string) =>
  ((await rpcOrNull<{ location_region: string | null; industries: string[]; expertise: string[] }[]>(client, "get_program_person_background", { p_person_id: personId })) ?? [])[0] ?? null;

/** Stärken in eigenen Worten: Bezeichnung und Satz, ohne Fremdeinschätzung. */
export const getProgramPersonStrengths = (client: SupabaseClient, personId: string) =>
  rpcOrNull<{ label: string | null; statement: string }[]>(client, "get_program_person_strengths", { p_person_id: personId });
