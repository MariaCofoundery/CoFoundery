
import { type TeamContext } from "@/features/reporting/buildExecutiveSummary";

export function buildWorkbookHref(invitationId: string, teamContext: TeamContext | null) {
  const base = `/founder-alignment/workbook?invitationId=${encodeURIComponent(invitationId)}`;
  return teamContext ? `${base}&teamContext=${encodeURIComponent(teamContext)}` : base;
}

export function buildWorkbookDeepDiveHref(
  invitationId: string,
  teamContext: TeamContext | null,
  stepId: "decision_rules" | "collaboration_conflict" | "alignment_open_points"
) {
  return `${buildWorkbookHref(invitationId, teamContext)}&deepDiveStep=${encodeURIComponent(stepId)}`;
}
