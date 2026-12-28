import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

// Seit 28.12.2026 entfernt: alle Seiten unter /debug (auch founder-scoring), ihr Loader, /advisor/report und mit der
// Paar-Begleitung auch der Loader der Advisor-Berichtsseite (advisorReportPageData.ts).
const advisorDashboardPage = readFileSync(
  "src/app/(product)/advisor/dashboard/page.tsx",
  "utf8"
);

test("founder scoring debug route is gone", () => {
  assert.ok(!existsSync("src/app/(product)/debug"), "die Debug-Seiten sind wieder da");
});

test("founder scoring debug loader is gone", () => {
  assert.ok(!existsSync("src/features/scoring/founderScoringDebug.ts"));
});

test("advisor report loader is gone", () => {
  assert.ok(!existsSync("src/features/reporting/advisorReportPageData.ts"));
});

test("advisor dashboard logs name the operation and no direct identifiers", () => {
  const loggingStatements = [
    ...advisorDashboardPage.matchAll(/console\.(?:log|info|warn|error)\([\s\S]*?\n\s*\}\);/gu),
  ].map((match) => match[0]);

  // GEAENDERT am 28.12.2026: Die Pruefung lief auch ueber den Loader der Advisor-Berichtsseite, der verlangte,
  // dass abgelehnte Zugriffe protokolliert werden ("load_advisor_report", "forbidden"). Seite und Loader sind
  // entfernt. Die Zusage bleibt fuer das Dashboard: Was protokolliert wird, nennt den Vorgang und den Status und
  // KEINE Personen- oder Objektkennung.
  for (const statement of loggingStatements) {
    assert.match(statement, /operation: "/u, `ohne Vorgang: ${statement.slice(0, 60)}`);
  }

  for (const statement of loggingStatements) {
    assert.doesNotMatch(
      statement,
      /\b(?:userId|teamId|relationshipId|invitationId|reportRunId|email|token|score|answer)\b/u
    );
  }
});
