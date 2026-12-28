import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { buildAdvisorConfirmedFounderSetup } from "@/features/teams/founderSetupAdvisorAccessModel";

// Die Setup-Freigaben der frueheren Paar-Begleitung (founder_team_advisor_setup_grants) sind seit dem 28.12.2026 mit
// ihren Tabellen entfernt. Was bleibt: die Programm-Begleitung liest nur gemeinsam bestaetigte Inhalte.

test("advisor model contains confirmed-only fields and rejects unknown setup rows", () => {
  const items = buildAdvisorConfirmedFounderSetup([
    {
      item_key: "roles_responsibilities",
      resolution_status: "documented",
      note: "Confirmed usercontent",
      documentation_reference: "https://example.com/document",
      confirmed_at: "2026-08-24T12:00:00.000Z",
    },
    {
      item_key: "unknown_item",
      resolution_status: "clarified",
      note: "Must not render",
      documentation_reference: null,
      confirmed_at: "2026-08-24T12:00:00.000Z",
    },
  ]);

  assert.deepEqual(items, [{
    itemKey: "roles_responsibilities",
    resolutionStatus: "documented",
    note: "Confirmed usercontent",
    documentationReference: "https://example.com/document",
    confirmedAt: "2026-08-24T12:00:00.000Z",
  }]);
  assert.equal("workingNote" in items[0]!, false);
  assert.equal("pendingRevision" in items[0]!, false);
  assert.equal("confirmations" in items[0]!, false);
});

test("die Setup-Freigaben der Paar-Begleitung sind weg - Seite und Bauteile", () => {
  for (const file of [
    "src/features/teams/FounderSetupAdvisorAccessPanel.tsx",
    "src/features/teams/founderSetupAdvisorAccessActions.ts",
    "src/features/teams/founderSetupAdvisorAccessData.ts",
  ]) {
    assert.equal(existsSync(file), false, file);
  }
  const page = readFileSync("src/app/(product)/teams/[teamId]/setup/page.tsx", "utf8");
  assert.doesNotMatch(page, /FounderSetupAdvisorAccess|get_founder_team_advisor_setup_access/);
  // Die Programm-Begleitung nutzt weiter nur die bestaetigten Inhalte.
  assert.match(readFileSync("src/features/advisor/teamProgramData.ts", "utf8"), /buildAdvisorConfirmedFounderSetup/);
});
