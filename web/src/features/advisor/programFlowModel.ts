import { checkInHref } from "@/features/checkIn/checkInModel";
import { EC_FLOW_HREF } from "@/features/instruments/emotional/current";
import { financingHref } from "@/features/financing/financingModel";
import { isProgramView, type ProgramView } from "@/features/advisor/programViews";
import { stepHref, type TodoStepKey } from "@/features/advisor/programTodoModel";

/**
 * Programmablauf (02.12.2026, Konzept https://claude.ai/artifact/MqiGSfGCJWk6V2QEFfb4GH): einmal je Organisation, Pflicht oder optional,
 * Reihenfolge als Empfehlung, freiwillige Frist je Pflichtschritt. Reine Rechnung auf dem, was `get_my_program_flow` bzw.
 * `get_program_flow` liefert. Kein Prozent, kein "x von y", keine Rangfolge; eine Frist fuehrt nur zu Erinnerungen.
 */
export type FlowStepSetting = { view: ProgramView; required: boolean; dueOn: string | null };
export type FlowStep = FlowStepSetting & { done: boolean; href: string; kind: "person" | "team"; due: DueState };
export type DueState = "none" | "upcoming" | "soon" | "today" | "past";
export type ProgramFlow = {
  programId: string;
  teamId: string;
  teamName: string | null;
  orgName: string;
  iApproved: boolean;
  isActive: boolean;
  steps: FlowStep[];
  /** Spaeter hinzugenommene Bereiche: brauchen die eigene Zustimmung (`mine` = schon zugestimmt, wartet auf andere). */
  pending: { view: ProgramView; mine: boolean }[];
};

const PERSON: ReadonlySet<ProgramView> = new Set(["work", "capability", "strengths", "direction", "values", "background", "venture", "emotional"]);

export function flowStepHref(view: ProgramView, teamId: string): string {
  const team = encodeURIComponent(teamId);
  switch (view) {
    case "team_compare": return `/teams/${team}/workstyle`;
    case "venture_compare": return `/teams/${team}/vorhaben-beta`;
    case "setup": return `/teams/${team}/setup`;
    case "financing": return financingHref(teamId);
    case "checkin": return checkInHref(teamId);
    case "testproject": return `/teams/${team}#team-deep-dives`;
    case "emotional": return EC_FLOW_HREF;
    default: return stepHref(view as TodoStepKey, teamId);
  }
}

/** Fristenstand in Kalendertagen (Berlin, `today` kommt aus der Datenbank): ab sieben Tagen vorher "bald". */
export function dueState(dueOn: string | null, today: string): DueState {
  if (!dueOn) return "none";
  const days = Math.round((Date.parse(`${dueOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  if (days < 0) return "past";
  if (days === 0) return "today";
  return days <= 7 ? "soon" : "upcoming";
}

export function parseFlowSettings(raw: unknown): FlowStepSetting[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row): FlowStepSetting[] => {
    const r = (row ?? {}) as Record<string, unknown>;
    const view = r.view_key ?? r.view;
    if (!isProgramView(view)) return [];
    return [{ view, required: r.required !== false, dueOn: typeof r.due_on === "string" ? r.due_on.slice(0, 10) : null }];
  });
}

export function parseProgramFlows(raw: unknown): ProgramFlow[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): ProgramFlow[] => {
    const r = (entry ?? {}) as Record<string, unknown>;
    const teamId = typeof r.team_id === "string" ? r.team_id : null;
    const programId = typeof r.program_id === "string" ? r.program_id : null;
    if (!teamId || !programId) return [];
    const today = typeof r.today === "string" ? r.today.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const steps = (Array.isArray(r.steps) ? r.steps : []).flatMap((row): FlowStep[] => {
      const s = (row ?? {}) as Record<string, unknown>;
      if (!isProgramView(s.view)) return [];
      const dueOn = typeof s.due_on === "string" ? s.due_on.slice(0, 10) : null;
      const done = s.done === true;
      // Emotionale Kompetenzen: wer fertig ist, kommt zum Teamvergleich (eigene Freigabe je Bereich), sonst zum Fragebogen.
      const href = s.view === "emotional" && done ? `/teams/${encodeURIComponent(teamId)}/emotionale-kompetenzen` : flowStepHref(s.view, teamId);
      return [{ view: s.view, required: s.required !== false, dueOn, done, href, kind: PERSON.has(s.view) ? "person" : "team", due: done ? "none" : dueState(dueOn, today) }];
    });
    const pending = (Array.isArray(r.pending) ? r.pending : []).flatMap((row): ProgramFlow["pending"] => {
      const s = (row ?? {}) as Record<string, unknown>;
      return isProgramView(s.view) ? [{ view: s.view, mine: s.mine === true }] : [];
    });
    return [{
      programId, teamId,
      teamName: typeof r.team_name === "string" ? r.team_name : null,
      orgName: typeof r.org_name === "string" ? r.org_name : "",
      iApproved: r.i_approved === true,
      isActive: r.is_active === true,
      steps, pending,
    }];
  });
}

/** "Als Nächstes": der erste offene Pflichtschritt in der Reihenfolge des Programms; ohne offene Pflicht der erste offene optionale. */
export function nextFlowStep(flow: ProgramFlow): FlowStep | null {
  return flow.steps.find((step) => step.required && !step.done) ?? null;
}

/** Fuer die Startseite: je Programm der naechste Pflichtschritt, danach weitere offene Pflichtschritte, hoechstens `limit`. */
export function nextFlowSteps(flows: ProgramFlow[], limit: number): { flow: ProgramFlow; step: FlowStep }[] {
  return flows
    .filter((flow) => flow.iApproved)
    .flatMap((flow) => flow.steps.filter((step) => step.required && !step.done).map((step) => ({ flow, step })))
    .slice(0, limit);
}
