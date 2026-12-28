import type { CompareFoundersResult } from "@/features/reporting/founderMatchingEngine";
import type { AdvisorDimensionInput, AdvisorJointState, AdvisorRiskLevel } from "@/features/reporting/advisor-report/advisorReportTypes";

export function selectAdvisorDimensionInputs(
  compareResult: CompareFoundersResult
): AdvisorDimensionInput[] {
  return compareResult.dimensions.map((dimension) => ({
    dimensionKey: dimension.dimension,
    founderAScore: typeof dimension.scoreA === "number" ? dimension.scoreA : null,
    founderBScore: typeof dimension.scoreB === "number" ? dimension.scoreB : null,
    jointState: (dimension.jointState ?? null) as AdvisorJointState | null,
    riskLevel: (dimension.riskLevel ?? null) as AdvisorRiskLevel | null,
    hasSharedBlindSpotRisk: Boolean(dimension.hasSharedBlindSpotRisk),
  }));
}
