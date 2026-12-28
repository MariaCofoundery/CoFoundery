import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../../../../", import.meta.url).pathname;
const read = (path: string) => readFileSync(`${root}${path}`, "utf8");

// 28.12.2026: Wer von /fuer-fachleute kommt und im Einstieg nicht "Begleiten" gewaehlt hat, landete still auf dem Dashboard.
test("Anbieten without the advisor role offers to turn it on instead of redirecting silently", () => {
  const page = read("src/app/(product)/advisor/anbieten/page.tsx");
  assert.doesNotMatch(page, /redirect\("\/dashboard"\)/);
  assert.match(page, /case "not_advisor":\s*\/\/[^\n]*\n\s*return "role";/);
  assert.match(page, /case "founder_only":\s*return "founderOnly";/, "accounts that joined through a program stay founder-only");
  assert.match(page, /<form action=\{enableAdvisorRoleAction\}/);
  for (const locale of ["de", "en"]) {
    const offer = JSON.parse(read(`messages/${locale}/advisor.json`)).offer;
    for (const key of ["title", "text", "cta"]) assert.ok(offer.role[key], `${locale} role.${key}`);
    assert.ok(offer.result.roleOn, `${locale} result.roleOn`);
    assert.ok(offer.reasons.no_role, `${locale} reasons.no_role`);
  }
});

test("turning on the role only adds 'advisor' to the own profile and keeps the other roles", () => {
  const actions = read("src/features/experts/actions.ts");
  const body = actions.slice(actions.indexOf("export async function enableAdvisorRoleAction"), actions.indexOf("/** Den Steckbrief schicken."));
  assert.match(body, /getProfileBasicsRow\(client, user\.id\)/);
  assert.match(body, /\.\.\.normalizeProfileRoles\(existing\.roles\), "advisor"/);
  assert.match(body, /if \(!existing\) redirect\("\/welcome\/reise"\)/, "without a profile row the way goes through the start");
  assert.doesNotMatch(body, /service|admin/i);
});

test("the database checks the role itself: invitations and team rounds without an organisation, expert visibility", () => {
  const sql = read("../supabase/migrations/20270713120000_advisor_rolle_pruefen.sql");
  assert.match(sql, /'no_role'/);
  assert.match(sql, /before insert on public\.advisor_person_invites/);
  assert.match(sql, /before insert on public\.team_intake_rounds/);
  assert.match(sql, /new\.org_id is null/);
  assert.match(read("src/features/experts/profileData.ts"), /"no_role"/);
});
