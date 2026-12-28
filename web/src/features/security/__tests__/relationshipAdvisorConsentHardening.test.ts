import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const migration = readFileSync(
  new URL(
    "../../../../../supabase/migrations/20260825130000_harden_relationship_advisor_consent.sql",
    import.meta.url
  ),
  "utf8"
);
// GEAENDERT am 28.12.2026: Die Paar-Begleitung ist entfernt - mit ihr die Werkbuch-Aktionen, die
// Advisor-Team-Einladung, das Zugriffspraedikat (relationshipAdvisorAccess.ts), advisorTeamContext.ts und der
// Loader der Advisor-Berichtsseite. Die Datenbankvertraege bleiben unveraendert und werden weiter geprueft.
// In der App bleibt nur der Widerruf durch die Founder (FounderRelationshipAdvisorPanel).
const founderActions = readFileSync(
  new URL("../../teams/founderRelationshipAdvisorActions.ts", import.meta.url),
  "utf8"
);
const srcRoot = fileURLToPath(new URL("../../../", import.meta.url));
const appSourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === "__tests__" ? [] : appSourceFiles(path);
    return /\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts") ? [path] : [];
  });
const appSources = appSourceFiles(srcRoot).map((path) => ({ path, code: readFileSync(path, "utf8") }));
const founderPanel = readFileSync(
  new URL("../../teams/FounderRelationshipAdvisorPanel.tsx", import.meta.url),
  "utf8"
);
const deTeams = JSON.parse(
  readFileSync(new URL("../../../../messages/de/teams.json", import.meta.url), "utf8")
);
const enTeams = JSON.parse(
  readFileSync(new URL("../../../../messages/en/teams.json", import.meta.url), "utf8")
);

test("relationship advisor writes are RPC-only and each founder can approve only their own slot", () => {
  assert.match(migration, /revoke insert, update, delete on table public\.relationship_advisors from authenticated/);
  assert.match(migration, /create or replace function public\.propose_relationship_advisor/);
  assert.match(migration, /create or replace function public\.approve_relationship_advisor/);
  assert.match(migration, /v_is_founder_a := v_uid = v_invitation\.inviter_user_id/);
  assert.match(migration, /founder_a_approved = case when v_is_founder_a then true else founder_a_approved end/);
  assert.match(migration, /founder_b_approved = case when not v_is_founder_a then true else founder_b_approved end/);
  assert.match(migration, /security definer[\s\S]*set search_path = ''/);
  // Die App schreibt die Tabelle nirgends direkt.
  for (const { path, code } of appSources) {
    assert.doesNotMatch(code, /\.from\("relationship_advisors"\)\s*\.(insert|update|upsert|delete)/, path);
  }
});

test("invite issue and general revoke own all server-managed relationship advisor fields", () => {
  assert.match(migration, /create or replace function public\.issue_relationship_advisor_invite/);
  assert.match(migration, /invite_token_hash = p_invite_token_hash/);
  assert.match(migration, /invite_expires_at = pg_catalog\.now\(\) \+ interval '14 days'/);
  assert.match(migration, /create or replace function public\.revoke_relationship_advisor/);
  assert.match(migration, /status = 'revoked'/);
  assert.match(migration, /invite_token_hash = null/);
  // Seit 28.12.2026 schlaegt die App keinen Advisor mehr vor, stimmt nicht zu und laedt nicht ein;
  // nur der Widerruf durch die Founder laeuft noch ueber die RPC.
  for (const { path, code } of appSources) {
    assert.doesNotMatch(code, /\.rpc\("(issue_relationship_advisor_invite|propose_relationship_advisor|approve_relationship_advisor)"/, path);
  }
  assert.match(founderActions, /\.rpc\("revoke_relationship_advisor"/);
});

test("no app path grants access through the old pair advising anymore", () => {
  // Frueher: das gemeinsame Zugriffspraedikat fuer Bericht und Werkbuch (widerrufen = kein Zugriff).
  // Seit 28.12.2026 gibt es weder das Praedikat noch etwas, das es oeffnen koennte.
  for (const file of [
    "../../reporting/relationshipAdvisorAccess.ts",
    "../../reporting/advisorTeamContext.ts",
    "../../reporting/advisorReportPageData.ts",
    "../../dashboard/advisorTeamInviteData.ts",
  ]) {
    assert.equal(existsSync(new URL(file, import.meta.url)), false, file);
  }
  // Gelesen wird die Tabelle nur noch fuer die Widerrufsliste der Founder auf der Team-Startseite.
  const readers = appSources
    .filter(({ code }) => /\.from\("relationship_advisors"\)/.test(code))
    .map(({ path }) => path.slice(srcRoot.length));
  assert.deepEqual(readers, ["features/teams/founderTeamHomebaseData.ts"]);
});

test("advisor-owned team invites use narrow create and pending-revoke RPCs", () => {
  assert.match(migration, /revoke insert, update, delete on table public\.advisor_team_invites from authenticated/);
  assert.match(migration, /create or replace function public\.create_advisor_team_invite/);
  assert.match(migration, /create or replace function public\.revoke_pending_advisor_team_invite/);
  // Die Aktionen dazu sind seit 28.12.2026 entfernt; nichts in der App legt solche Einladungen an oder schreibt sie.
  assert.equal(existsSync(new URL("../../dashboard/advisorTeamInviteActions.ts", import.meta.url)), false);
  for (const { path, code } of appSources) {
    assert.doesNotMatch(code, /\.rpc\(\s*"(create_advisor_team_invite\w*|revoke_pending_advisor_team_invite)"/, path);
    assert.doesNotMatch(code, /\.from\("advisor_team_invites"\)\s*\.(update|insert|upsert|delete)/, path);
  }
});

test("founders receive a minimal bilingual revoke control with confirmation", () => {
  // Seit 28.12.2026 nur noch im Team: aufklappen, Hinweis lesen, dann bestaetigen.
  assert.match(founderPanel, /\{t\("revoke"\)\}<\/summary>[\s\S]{0,200}\{t\("revokeDescription"\)\}[\s\S]{0,200}<form action=\{revokeRelationshipAdvisorFromTeamAction\.bind\(/);
  assert.match(founderPanel, /\{t\("confirmRevoke"\)\}/);
  assert.equal(deTeams.homebase.advisor.revoke, "Advisor-Zugriff widerrufen");
  assert.equal(enTeams.homebase.advisor.revoke, "Revoke advisor access");
  assert.match(deTeams.homebase.advisor.revokeDescription, /Founder Setup/);
  assert.match(enTeams.homebase.advisor.revokeDescription, /Founder Setup/);
});
