import assert from "node:assert/strict";
import test from "node:test";
import { normalizeAdvisorTeamContext } from "@/features/reporting/advisorTeamTargets";

test("advisor team context normalization defaults unknown values to pre-founder", () => {
  assert.equal(normalizeAdvisorTeamContext("existing_team"), "existing_team");
  assert.equal(normalizeAdvisorTeamContext("anything-else"), "pre_founder");
  assert.equal(normalizeAdvisorTeamContext(undefined), "pre_founder");
});
