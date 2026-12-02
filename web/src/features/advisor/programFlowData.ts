import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { dueState, parseFlowSettings, parseProgramFlows, type DueState, type FlowStepSetting, type ProgramFlow } from "@/features/advisor/programFlowModel";
import { isProgramView, type ProgramView } from "@/features/advisor/programViews";

/** Der Ablauf einer Organisation (nur fuer ihre Mitglieder); leer = noch kein Ablauf, dann gilt das Ankreuzen je Code/Link. */
export async function getProgramFlow(client: SupabaseClient, orgId: string): Promise<FlowStepSetting[]> {
  const { data, error } = await client.rpc("get_program_flow", { p_org_id: orgId });
  return error ? [] : parseFlowSettings(data);
}

/** Benannte Ablaeufe einer Organisation (seit 02.12.2026): Standard zuerst, mit Zahl der Schritte, laufenden Teams und offenen Codes/Links. */
export type ProgramFlowSummaryRow = { flowId: string; name: string; isDefault: boolean; steps: number; teams: number; entries: number };

export async function getProgramFlows(client: SupabaseClient, orgId: string): Promise<ProgramFlowSummaryRow[]> {
  const { data, error } = await client.rpc("get_program_flows", { p_org_id: orgId });
  if (error) return [];
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    flowId: row.flow_id as string,
    name: String(row.name ?? ""),
    isDefault: row.is_default === true,
    steps: Number(row.steps ?? 0),
    teams: Number(row.teams ?? 0),
    entries: Number(row.entries ?? 0),
  }));
}

export async function getProgramFlowSteps(client: SupabaseClient, flowId: string): Promise<FlowStepSetting[]> {
  const { data, error } = await client.rpc("get_program_flow_steps", { p_flow_id: flowId });
  return error ? [] : parseFlowSettings(data);
}

/** Der eigene Weg je Programm mit Ablauf (nur ja/nein je Schritt). */
export async function getMyProgramFlows(client: SupabaseClient): Promise<ProgramFlow[]> {
  const { data, error } = await client.rpc("get_my_program_flow");
  return error ? [] : parseProgramFlows(data);
}

export type FlowStatusStep = { view: ProgramView; required: boolean; dueOn: string | null; open: number; members: number; due: DueState };
export type FlowStatus = { active: boolean; steps: FlowStatusStep[]; lastNudge: string | null; nudgeAllowed: boolean };

/** Stand der Schritte eines Teams fuer die Organisation: nur, wie viele einen Schritt noch offen haben. Keine Inhalte, keine Namen. */
export async function getProgramFlowStatus(client: SupabaseClient, programId: string): Promise<FlowStatus | null> {
  const { data, error } = await client.rpc("get_program_flow_status", { p_program_id: programId });
  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  const today = typeof r.today === "string" ? r.today.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const steps = (Array.isArray(r.steps) ? r.steps : []).flatMap((row): FlowStatusStep[] => {
    const s = (row ?? {}) as Record<string, unknown>;
    if (!isProgramView(s.view)) return [];
    const dueOn = typeof s.due_on === "string" ? s.due_on.slice(0, 10) : null;
    const open = Number(s.open ?? 0);
    return [{ view: s.view, required: s.required !== false, dueOn, open, members: Number(s.members ?? 0), due: open > 0 ? dueState(dueOn, today) : "none" }];
  });
  const lastNudge = typeof r.last_nudge === "string" ? r.last_nudge : null;
  const nudgeAllowed = !lastNudge || Date.now() - Date.parse(lastNudge) > 7 * 86_400_000;
  return { active: r.active === true, steps, lastNudge, nudgeAllowed };
}
