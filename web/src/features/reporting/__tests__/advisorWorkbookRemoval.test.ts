import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

// Seit 28.12.2026 entfernt: die historische Workbook-Seite (HistoricalWorkbookPage), /advisor/report, /advisor/snapshot
// und AdvisorReportProductView.
const ADVISOR_SURFACES = [
  "src/app/(product)/advisor/dashboard/page.tsx",
  "src/features/advisor/AdvisorTeamsList.tsx",
  "src/app/(product)/advisor/session/page.tsx",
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
});

test("die Tür ist zu, nicht nur unverlinkt", () => {
  // Ein Bereich, den man nur noch ueber eine gemerkte Adresse erreicht, ist der
  // schlechteste Zustand: gepflegt wird er nicht mehr, benutzt aber doch.
  // Seit 28.12.2026 gibt es die Workbook-Seiten gar nicht mehr; gemerkte Adressen leiten weiter.
  assert.ok(!existsSync("src/features/reporting/history/HistoricalWorkbookPage.tsx"));
  assert.ok(!existsSync("src/app/(product)/founder-alignment/workbook"));
  assert.ok(source("next.config.mjs").includes('{ source: "/founder-alignment/workbook/:path*", destination: "/align", permanent: false }'));

  // `hasRelationshipAdvisorAccess` haengt NICHT am Parameter.
  const access = source("src/features/reporting/workbookRelationshipAccess.ts");
  assert.doesNotMatch(
    access.slice(access.indexOf("  return {")),
    /advisorContext/,
    "wenn der Zugriff doch am Parameter hängt, ist diese Begründung veraltet"
  );
});

// ---------------------------------------------------------------------------
// Die Teamkarte
// ---------------------------------------------------------------------------
test("die Report-Ampel hängt an dem, was sie anzeigt", () => {
  // BEHOBEN am 20.09.2026: Sie hing an `team.reportReady &&
  // team.workbookAvailable`. Ein fertiger Report sah gedämpft aus, solange
  // kein historisches Workbook existierte - und das gibt es hier gar nicht
  // mehr.
  const dashboard = codeOnly("src/features/advisor/AdvisorTeamsList.tsx");
  assert.doesNotMatch(dashboard, /active: team\.reportReady && team\.workbookAvailable/);
  assert.match(dashboard, /active: team\.reportReady,/);
});

test("die eigene Wiedervorlage steht nicht im Kasten mit dem Zustand des Teams", () => {
  // Das war die unlogische Optik: Was das TEAM angeht und was man sich SELBST
  // vorgenommen hat, stand durcheinander - und vier gleich laute Knöpfe
  // darunter, von denen keiner der nächste Schritt war.
  const dashboard = codeOnly("src/features/advisor/AdvisorTeamsList.tsx");
  const statusBox = dashboard.indexOf("dashboard.fields.report");
  const followUp = dashboard.indexOf("dashboard.fields.followUp");
  const ctaRow = dashboard.indexOf("team.sessionHref");
  assert.ok(statusBox > 0 && followUp > 0 && ctaRow > 0);
  assert.ok(followUp > ctaRow, "die Wiedervorlage steht wieder im Zustandskasten");

  // Genau EIN hervorgehobener Weg - das Sitzungsblatt, wo die eigene Arbeit
  // liegt. Der Report daneben, der Snapshot still.
  const primaryAt = dashboard.indexOf("PRIMARY_CTA_CLASS", ctaRow - 400);
  assert.ok(primaryAt > 0);
  assert.equal(
    (dashboard.slice(ctaRow - 400).match(/PRIMARY_CTA_CLASS/g) ?? []).length,
    1,
    "es gibt wieder mehr als einen hervorgehobenen Weg"
  );
});
