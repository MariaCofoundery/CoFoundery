import assert from "node:assert/strict";
import test from "node:test";
import {
  findEnglishReportCopyQualityIssues,
  findForbiddenEnglishReportPhrases,
  findGermanResidueInEnglishReportCopy,
  findHardPercentageClaims,
} from "@/features/reporting/content/__tests__/reportCopyGuards";

test("copy guards flag forbidden English report phrases without failing on neutral copy", () => {
  const neutralCopy =
    "This tension field gives the team a practical conversation prompt for the next decision.";
  const riskyCopy =
    "This is a perfect match. The other founder is a low performer and this reads like a diagnosis.";

  assert.deepEqual(findForbiddenEnglishReportPhrases(neutralCopy), []);
  assert.deepEqual(
    findForbiddenEnglishReportPhrases(riskyCopy).map((issue) => issue.match),
    ["perfect match", "diagnosis", "low performer"]
  );
});

test("copy guards flag hard percentage claims only when they sound like promises", () => {
  const carefulCopy = "The chart shows 72% coverage for answered inputs, not a suitability claim.";
  const riskyCopy = "The two founders are a 92% match with 88% compatibility.";

  assert.deepEqual(findHardPercentageClaims(carefulCopy), []);
  assert.deepEqual(
    findHardPercentageClaims(riskyCopy).map((issue) => issue.match),
    ["92% match", "88% compatibility"]
  );
});

test("copy guards flag likely German residue in English report fachcopy", () => {
  const englishCopy = "Discuss this tension field before the next operating decision.";
  const mixedCopy = "Use this Spannungsfeld as a Gesprächsimpuls for the next Entscheidung.";

  assert.deepEqual(findGermanResidueInEnglishReportCopy(englishCopy), []);
  assert.deepEqual(
    findGermanResidueInEnglishReportCopy(mixedCopy).map((issue) => issue.match),
    ["Spannungsfeld", "Gesprächsimpuls", "Entscheidung"]
  );
});

test("combined report copy guard returns ordered issues for future English builder outputs", () => {
  const issues = findEnglishReportCopyQualityIssues(
    "This is a bad match with 100% certainty. Bitte besprecht dieses Spannungsfeld."
  );

  assert.deepEqual(
    issues.map((issue) => [issue.kind, issue.match]),
    [
      ["forbidden_phrase", "bad match"],
      ["hard_percentage_claim", "100% certainty"],
      ["german_residue", "Spannungsfeld"],
    ]
  );
});
