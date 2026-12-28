import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(`${root}/${path}`, "utf8");

// GEAENDERT am 28.12.2026: Die Advisor-Team-Einladung und die Paar-Begleitung sind aus der App entfernt.
// Die Datenbankvertraege bleiben (Tabellen und Migrationen sind unveraendert); die App-Aktionen dazu gibt es
// nicht mehr. Founder koennen bestehende Advisor-Zugaenge nur noch beenden.

test("advisor team invite delivery stays a narrow DB contract; the app code for it stays removed", () => {
  const migration = read("../supabase/migrations/20260828120000_advisor_invitation_ux_reliability.sql");
  assert.match(migration, /founder_a_send_status[\s\S]*founder_b_send_status/);
  assert.match(migration, /record_advisor_team_invite_delivery/);
  assert.match(migration, /rotate_advisor_team_invite_founder_token/);
  assert.match(migration, /create_advisor_team_invite_reliable/);
  assert.match(migration, /expires_at > pg_catalog\.now\(\)/);
  assert.match(migration, /founder_a_user_id is null/);
  assert.match(migration, /founder_b_user_id is null/);
  for (const file of [
    "src/features/dashboard/advisorTeamInviteActions.ts",
    "src/features/dashboard/advisorTeamInviteData.ts",
    "src/features/dashboard/advisorTeamInviteDelivery.ts",
    "src/features/dashboard/AdvisorTeamInviteForm.tsx",
  ]) {
    assert.ok(!existsSync(`${root}/${file}`), file);
  }
});

test("founders can only end existing advisor access; nothing proposes, approves or invites anymore", () => {
  const teamPage = read("src/app/(product)/teams/[teamId]/page.tsx");
  const setupPage = read("src/app/(product)/teams/[teamId]/setup/page.tsx");
  const founderPanel = read("src/features/teams/FounderRelationshipAdvisorPanel.tsx");
  const founderActions = read("src/features/teams/founderRelationshipAdvisorActions.ts");
  const setupPanel = read("src/features/teams/FounderSetupAdvisorAccessPanel.tsx");
  const setupActions = read("src/features/teams/founderSetupAdvisorAccessActions.ts");

  // Paar-Begleitung: kein Vorschlagen, Zustimmen oder Einladen mehr - der Widerruf bleibt.
  for (const source of [founderPanel, founderActions]) {
    assert.doesNotMatch(
      source,
      /proposeRelationshipAdvisorFromTeamAction|approveRelationshipAdvisorFromTeamAction|sendRelationshipAdvisorInviteFromTeamAction/,
    );
  }
  assert.match(founderPanel, /revokeRelationshipAdvisorFromTeamAction/);
  assert.match(founderActions, /export async function revokeRelationshipAdvisorFromTeamAction/);
  assert.match(founderActions, /rpc\("revoke_relationship_advisor"/);
  assert.match(teamPage, /<FounderRelationshipAdvisorPanel team=\{team\} names=\{names\} \/>/);

  // Setup-Einsicht: keine Aufgabe "Advisor wartet" mehr, keine neue Freigabe - der Widerruf bleibt.
  assert.doesNotMatch(teamPage, /pendingSetupAdvisorTask|setup\.advisorTask/);
  for (const source of [setupPanel, setupActions]) {
    assert.doesNotMatch(source, /proposeFounderSetupAdvisorAccessAction|confirmFounderSetupAdvisorAccessAction|approveFounderSetupAdvisorAccess/);
  }
  assert.match(setupPanel, /id="advisor-setup-access"/);
  assert.match(setupPanel, /revokeFounderSetupAdvisorAccessAction/);
  assert.match(setupActions, /rpc\("revoke_founder_team_advisor_setup_grant"/);
  assert.match(setupPage, /<FounderSetupAdvisorAccessPanel teamId=\{teamId\} access=\{advisorAccess\} \/>/);
});
