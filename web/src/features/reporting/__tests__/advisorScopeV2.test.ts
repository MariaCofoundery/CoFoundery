import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

test("advisor writes and UI cannot enter founder-only Deep Dive scope", () => {
  // Workbook-Lesepfad, -Oberflaeche und seit 28.12.2026 auch das Speichern sind entfernt: Niemand schreibt
  // mehr Werkbuch-Inhalte, also auch kein Advisor in den founder-only Deep Dive. Seit dem Ende der
  // Paar-Begleitung (28.12.2026) sind Aktionsdatei und Werkbuch-Modell ganz weg und bleiben es.
  assert.equal(existsSync("src/features/reporting/founderAlignmentWorkbookActions.ts"), false);
  assert.equal(existsSync("src/features/reporting/founderAlignmentWorkbook.ts"), false);
  assert.equal(existsSync("src/features/reporting/founderAlignmentWorkbookAdvisor.ts"), false);
});

test("Advisor V2 copy is parallel and avoids current Workbook primary navigation", () => {
  const deAdvisor = JSON.parse(readFileSync("messages/de/advisor.json", "utf8"));
  const enAdvisor = JSON.parse(readFileSync("messages/en/advisor.json", "utf8"));
  const deTeams = JSON.parse(readFileSync("messages/de/teams.json", "utf8"));
  const enTeams = JSON.parse(readFileSync("messages/en/teams.json", "utf8"));
  const dashboard = readFileSync("src/app/(product)/advisor/dashboard/page.tsx", "utf8");
  const navigation = readFileSync("src/features/navigation/ProductShell.tsx", "utf8");

  assert.deepEqual(
    Object.keys(deAdvisor.dashboard.setupStatuses),
    Object.keys(enAdvisor.dashboard.setupStatuses)
  );
  assert.deepEqual(
    Object.keys(deTeams.setup.advisorView.accessStatuses),
    Object.keys(enTeams.setup.advisorView.accessStatuses)
  );
  // Das Freigabe-Feld der Paar-Begleitung (setup.advisorAccess) ist seit 28.12.2026 mit ihr entfernt.
  assert.equal(deTeams.setup.advisorAccess, undefined);
  assert.equal(enTeams.setup.advisorAccess, undefined);
  // GEAENDERT am 20.09.2026: Hier stand `assert.match(dashboard,
  // /openHistoricalWorkbook/)` - die Zusage war "das Workbook steht da nur
  // noch als HISTORISCHES, nicht als laufende Navigation". Inzwischen ist es
  // ganz aus dem Advisor-Bereich entfernt; die Zusage gilt damit staerker, und
  // der Test prueft jetzt das Ganze statt der Zwischenstufe.
  assert.doesNotMatch(dashboard, /openHistoricalWorkbook|dashboard\.openWorkbook/u);
  assert.doesNotMatch(dashboard, /workbookHref/u);
  assert.doesNotMatch(navigation, /\{t\("workbook"\)\}/u);
  assert.doesNotMatch(dashboard, /CommitmentLab|commitment-lab/u);
});
