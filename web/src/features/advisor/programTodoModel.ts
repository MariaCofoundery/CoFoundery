import { CURRENT_WORKSTYLE_HREF } from "@/features/instruments/workstyle/current";
import { viewsFromDb, type ProgramView } from "@/features/advisor/programViews";

/**
 * "Für euer Programm noch zu tun" (Accelerator-Programm, 01.12.2026): der eigene Stand der angemeldeten Person je Programm, nur die
 * Schritte, die das Programm gewählt hat. Häkchen statt Zahl: kein Prozent, kein "4 von 7". Reine Rechnung auf dem, was
 * `get_my_program_todo` liefert (Migration 20270529120000).
 */
export const TODO_STEP_KEYS = ["work", "work_share", "capability", "strengths", "direction", "values", "background", "venture", "venture_share"] as const;
export type TodoStepKey = (typeof TODO_STEP_KEYS)[number];

export type TodoStep = { key: TodoStepKey; done: boolean; href: string };
export type TodoTeamItem = { key: "team_compare" | "venture_compare" | "setup"; done: boolean; href: string };
export type ProgramTodo = {
  programId: string;
  teamId: string;
  teamName: string | null;
  orgName: string;
  accessEndsAt: string | null;
  views: ProgramView[];
  iApproved: boolean;
  isActive: boolean;
  steps: TodoStep[];
  team: TodoTeamItem[];
  /** Es gibt etwas zu tun: die Zustimmung oder mindestens ein offener Schritt. */
  hasOpen: boolean;
};

export function stepHref(key: TodoStepKey, teamId: string): string {
  switch (key) {
    case "work": return CURRENT_WORKSTYLE_HREF;
    case "work_share": return `/teams/${encodeURIComponent(teamId)}#teamfreigabe`;
    case "capability": return "/profile?step=areas";
    case "strengths": return "/profile/strengths-interview";
    case "direction": return "/profile/direction";
    case "values": return "/me/profile/werte";
    case "background": return "/profile?step=identity";
    case "venture": return `/founder-alignment/vorhaben/beta?venture=${encodeURIComponent(teamId)}`;
    case "venture_share": return `/founder-alignment/vorhaben/beta?venture=${encodeURIComponent(teamId)}#teilen`;
  }
}

export function parseProgramTodos(raw: unknown): ProgramTodo[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): ProgramTodo[] => {
    if (!entry || typeof entry !== "object") return [];
    const r = entry as Record<string, unknown>;
    const teamId = typeof r.team_id === "string" ? r.team_id : null;
    const programId = typeof r.program_id === "string" ? r.program_id : null;
    if (!teamId || !programId) return [];
    const stepsRaw = (r.steps && typeof r.steps === "object" ? r.steps : {}) as Record<string, unknown>;
    const teamRaw = (r.team && typeof r.team === "object" ? r.team : {}) as Record<string, unknown>;
    const steps = TODO_STEP_KEYS.filter((key) => typeof stepsRaw[key] === "boolean").map((key) => ({ key, done: stepsRaw[key] === true, href: stepHref(key, teamId) }));
    const team: TodoTeamItem[] = [
      ...(typeof teamRaw.team_compare === "boolean" ? [{ key: "team_compare" as const, done: teamRaw.team_compare, href: `/teams/${encodeURIComponent(teamId)}/workstyle` }] : []),
      ...(typeof teamRaw.venture_compare === "boolean" ? [{ key: "venture_compare" as const, done: teamRaw.venture_compare, href: `/teams/${encodeURIComponent(teamId)}/vorhaben-beta` }] : []),
      ...(typeof teamRaw.setup === "boolean" ? [{ key: "setup" as const, done: teamRaw.setup, href: `/teams/${encodeURIComponent(teamId)}/setup` }] : []),
    ];
    const iApproved = r.i_approved === true;
    return [{
      programId,
      teamId,
      teamName: typeof r.team_name === "string" ? r.team_name : null,
      orgName: typeof r.org_name === "string" ? r.org_name : "",
      accessEndsAt: typeof r.access_ends_at === "string" ? r.access_ends_at : null,
      views: viewsFromDb(r.views),
      iApproved,
      isActive: r.is_active === true,
      steps,
      team,
      hasOpen: !iApproved || steps.some((step) => !step.done),
    }];
  });
}

/** Die nächsten offenen Schritte für die Startseite: zuerst die Zustimmung (steht auf der Programmseite), dann die Schritte der Reihe nach. */
export function nextOpenSteps(todos: ProgramTodo[], limit: number): { todo: ProgramTodo; step: TodoStep }[] {
  return todos.filter((todo) => todo.iApproved).flatMap((todo) => todo.steps.filter((step) => !step.done).map((step) => ({ todo, step }))).slice(0, limit);
}
