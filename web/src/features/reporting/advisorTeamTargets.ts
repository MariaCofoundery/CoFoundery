import type { TeamContext } from "@/features/reporting/buildExecutiveSummary";

export function normalizeAdvisorTeamContext(value: string | null | undefined): TeamContext {
  return value === "existing_team" ? "existing_team" : "pre_founder";
}
