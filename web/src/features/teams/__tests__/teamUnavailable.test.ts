import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
const MIGRATION = source("../supabase/migrations/20270702120000_team_unavailable_members.sql");

test("Team sieht 'gerade nicht verfuegbar', ohne Grund oder Dauer, und nur ueber andere Mitglieder", () => {
  assert.match(MIGRATION, /revoke execute on function public\.is_account_restricted\(uuid\) from authenticated;/);
  assert.match(MIGRATION, /m\.user_id <> auth\.uid\(\)/);
  assert.match(MIGRATION, /me\.team_id = p_team_id and me\.user_id = auth\.uid\(\)/);
  assert.doesNotMatch(MIGRATION.replace(/--.*$/gm, ""), /until|reason|kind\b/);
  const page = source("src/app/(product)/teams/[teamId]/page.tsx");
  assert.match(page, /rpc\("get_team_unavailable_members", \{ p_team_id: teamId \}\)/);
  const overview = source("src/features/teams/TeamOverview.tsx");
  assert.match(overview, /t\("memberUnavailable", \{ name: member\.displayName \}\)/);
  for (const locale of ["de", "en"]) {
    const text = JSON.parse(source(`messages/${locale}/teams.json`)).homebase.memberUnavailable as string;
    assert.match(text, /^\{name\} \(/);
    assert.doesNotMatch(text, /gesperrt|suspended|excluded|ausgeschlossen/i);
  }
});

test("Niemand ruft den Sperrstatus aus der Oberflaeche direkt ab", () => {
  const hits = execSync(`grep -rln "is_account_restricted" src --include="*.ts" --include="*.tsx" || true`).toString().split("\n").filter(Boolean);
  assert.deepEqual(hits.filter((file) => !file.includes("__tests__")), []);
});
