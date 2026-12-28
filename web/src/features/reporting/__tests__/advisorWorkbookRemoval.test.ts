import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

// Seit 28.12.2026 entfernt: die historische Workbook-Seite (HistoricalWorkbookPage), /advisor/report, /advisor/snapshot,
// AdvisorReportProductView und mit der Paar-Begleitung auch die Teamkarte (AdvisorTeamsList) und das Sitzungsblatt
// (/advisor/session).
const ADVISOR_SURFACES = [
  "src/app/(product)/advisor/dashboard/page.tsx",
  "src/app/(product)/advisor/begleitung/page.tsx",
];
const REMOVED_ADVISOR_SURFACES = [
  "src/features/advisor/AdvisorTeamsList.tsx",
  "src/app/(product)/advisor/session/page.tsx",
  "src/app/(product)/advisor/session/document/page.tsx",
];

// ---------------------------------------------------------------------------
// Das Workbook ist aus dem Advisor-Bereich heraus
// ---------------------------------------------------------------------------
test("keine Advisor-Fläche führt mehr ins Workbook", () => {
  // Es war der vierte Knopf auf der Teamkarte, beschriftet als "historisch".
  // Was es leisten sollte, leisten inzwischen der Report, der Snapshot und das
  // Sitzungsblatt.
  for (const path of ADVISOR_SURFACES) {
    const code = codeOnly(path);
    assert.doesNotMatch(code, /buildAdvisorWorkbookHref/, `${path} baut noch einen Workbook-Link`);
    assert.doesNotMatch(code, /workbookHref/, `${path} reicht den Workbook-Link noch durch`);
    assert.doesNotMatch(
      code,
      /openHistoricalWorkbook|historicalWorkbookAvailable/,
      `${path} zeigt das historische Workbook noch an`
    );
  }
  for (const path of REMOVED_ADVISOR_SURFACES) {
    assert.ok(!existsSync(path), `${path} ist wieder da`);
  }
});

test("die Tür ist zu, nicht nur unverlinkt", () => {
  // Ein Bereich, den man nur noch ueber eine gemerkte Adresse erreicht, ist der
  // schlechteste Zustand: gepflegt wird er nicht mehr, benutzt aber doch.
  // Seit 28.12.2026 gibt es die Workbook-Seiten gar nicht mehr; gemerkte Adressen leiten weiter.
  assert.ok(!existsSync("src/features/reporting/history/HistoricalWorkbookPage.tsx"));
  assert.ok(!existsSync("src/app/(product)/founder-alignment/workbook"));
  assert.ok(source("next.config.mjs").includes('{ source: "/founder-alignment/workbook/:path*", destination: "/align", permanent: false }'));

  // Der Zugriffsweg ueber die Paar-Bindung (workbookRelationshipAccess.ts) ist seit 28.12.2026 ebenfalls entfernt.
  assert.ok(!existsSync("src/features/reporting/workbookRelationshipAccess.ts"));
});

// "die Report-Ampel hängt an dem, was sie anzeigt" und "die eigene Wiedervorlage steht nicht im Kasten mit dem
// Zustand des Teams" prueften die Teamkarte der Paar-Begleitung (AdvisorTeamsList), die seit 28.12.2026 entfernt ist.
