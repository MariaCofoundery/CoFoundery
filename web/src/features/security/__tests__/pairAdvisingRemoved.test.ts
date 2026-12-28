import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

// Die fruehere Paar-Begleitung (relationship_advisors, advisor_team_invites, Setup-Freigaben) ist seit dem 28.12.2026
// komplett entfernt: erst die App-Wege, dann mit Tabellen und Funktionen. Es gab nur Testdaten. Begleitung laeuft ueber
// Programme und gemeinsame Auswertungen. Dieser Test haelt fest, dass nichts davon zurueckkommt.

test("kein App-Weg der Paar-Begleitung mehr - weder Vorschlagen noch Zurücknehmen", () => {
  for (const file of [
    "src/features/teams/FounderRelationshipAdvisorPanel.tsx",
    "src/features/teams/founderRelationshipAdvisorActions.ts",
    "src/features/teams/FounderSetupAdvisorAccessPanel.tsx",
    "src/features/teams/founderSetupAdvisorAccessActions.ts",
    "src/features/teams/founderSetupAdvisorAccessData.ts",
    "src/features/dashboard/advisorTeamInviteActions.ts",
    "src/features/dashboard/advisorTeamInviteData.ts",
    "src/features/dashboard/AdvisorTeamInviteForm.tsx",
  ]) {
    assert.equal(existsSync(file), false, file);
  }
  const teamPage = readFileSync("src/app/(product)/teams/[teamId]/page.tsx", "utf8");
  const setupPage = readFileSync("src/app/(product)/teams/[teamId]/setup/page.tsx", "utf8");
  assert.doesNotMatch(teamPage + setupPage, /RelationshipAdvisor|SetupAdvisorAccess|relationship_advisors/);
});

test("kein App-Code liest die Tabellen der Paar-Begleitung", () => {
  const sources = [
    "src/features/teams/founderTeamHomebaseData.ts",
    "src/features/dashboard/dashboardRoleData.ts",
    "src/features/onboarding/invitationDashboardData.ts",
  ].map((file) => readFileSync(file, "utf8").replace(/^\s*\/\/.*$/gm, "")).join("\n");
  assert.doesNotMatch(sources, /relationship_advisors|advisor_team_invites|founder_team_advisor_setup_grants/);
});
