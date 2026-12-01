import type { ProgramView } from "@/features/advisor/programViews";

/**
 * Die Checkliste des Accelerators (Accelerator-Programm, 01.12.2026): je Person und fürs Team, nur "erledigt" oder "offen".
 * Kein Prozent, kein "x von y", keine Gesamtbewertung - und vor der Zustimmung aller nur, wer schon zugestimmt hat.
 *
 * Reine Rechnung auf dem, was `get_program_team_checklist` liefert (Migration 20270526120000); die Datenbank entscheidet, was zu sehen ist.
 */
export type ChecklistMember = { personId: string | null; name: string; consented: boolean; steps: Record<string, boolean> };
export type ClosedReason = "waiting_consent" | "solo_unconfirmed" | "closed";
export type ProgramChecklist = {
  active: boolean;
  /** Warum ein Team zu ist (nur bei `active: false`). */
  reason: ClosedReason | null;
  views: ProgramView[];
  members: ChecklistMember[];
  team: { teamCompare?: boolean; ventureCompare?: boolean; setup?: boolean; financing?: boolean; testproject?: boolean; checkinLast?: string | null };
};

export function parseChecklist(raw: unknown): ProgramChecklist | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const members = Array.isArray(r.members) ? r.members : [];
  const team = (r.team && typeof r.team === "object" ? r.team : {}) as Record<string, unknown>;
  return {
    active: r.active === true,
    reason: r.active === true ? null : r.reason === "solo_unconfirmed" || r.reason === "closed" ? r.reason : "waiting_consent",
    views: Array.isArray(r.views) ? (r.views.filter((v) => typeof v === "string") as ProgramView[]) : [],
    members: members.map((member) => {
      const m = member as Record<string, unknown>;
      const steps = (m.steps && typeof m.steps === "object" ? m.steps : {}) as Record<string, unknown>;
      return {
        personId: typeof m.person_id === "string" ? m.person_id : null,
        name: typeof m.name === "string" ? m.name : "",
        consented: m.consented === true,
        steps: Object.fromEntries(Object.entries(steps).map(([k, v]) => [k, v === true])),
      };
    }),
    team: {
      teamCompare: typeof team.team_compare === "boolean" ? team.team_compare : undefined,
      ventureCompare: typeof team.venture_compare === "boolean" ? team.venture_compare : undefined,
      setup: typeof team.setup === "boolean" ? team.setup : undefined,
      financing: typeof team.financing === "boolean" ? team.financing : undefined,
      testproject: typeof team.testproject === "boolean" ? team.testproject : undefined,
      checkinLast: typeof team.checkin_last === "string" ? team.checkin_last : team.checkin_last === null && "checkin_last" in team ? null : undefined,
    },
  };
}

/** Die Schritte je Person, die das Programm gewählt hat - in der Reihenfolge der Liste. */
export const PERSON_STEP_KEYS = ["work", "capability", "strengths", "direction", "values", "background", "venture"] as const;
export type PersonStep = (typeof PERSON_STEP_KEYS)[number];

export function stepsOf(checklist: ProgramChecklist): PersonStep[] {
  return PERSON_STEP_KEYS.filter((key) => checklist.views.includes(key));
}

/** Wer hat einen Schritt noch offen? Nur Personen, die zugestimmt haben und deren Stand das Programm sehen darf. */
export function openFor(checklist: ProgramChecklist, step: PersonStep): string[] {
  return checklist.members.filter((m) => m.consented && m.steps[step] === false).map((m) => m.name || "");
}

export type TeamState = "waiting_consent" | "open_steps" | "ready_for_setup" | "running";

/** Der grobe Stand eines Teams für Filter und Reihenfolge - Worte, keine Zahl. */
export function teamState(checklist: ProgramChecklist): TeamState {
  if (!checklist.active) return "waiting_consent";
  if (stepsOf(checklist).some((step) => openFor(checklist, step).length > 0)) return "open_steps";
  if (checklist.team.setup === true) return "running";
  return "ready_for_setup";
}

export const consentMissing = (checklist: ProgramChecklist) => checklist.members.filter((m) => !m.consented).length;
