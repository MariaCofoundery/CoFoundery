import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../../../../", import.meta.url).pathname;
const read = (path: string) => readFileSync(`${root}${path}`, "utf8");

// 28.12.2026: Nach der Anfrage Begleitung anbieten. Das Angebot ist eine Frage je Bereich, kein Zugang.
test("the offer sits only on accepted requests and calls exactly one database function", () => {
  const page = read("src/app/(product)/advisor/anbieten/anfragen/page.tsx");
  const accepted = page.slice(page.indexOf('{request.status === "accepted" ? ('));
  assert.ok(accepted.indexOf("<form action={offerAccompanimentAction}") > 0, "inside the accepted part");
  assert.match(page, /ADVISOR_SCOPES\.map/);
  const actions = read("src/features/experts/requestActions.ts");
  const body = actions.slice(actions.indexOf("export async function offerAccompanimentAction"), actions.indexOf("export async function recordExpertBookingAction"));
  assert.equal((body.match(/client\.rpc\(/g) ?? []).length, 1);
  assert.match(body, /"offer_accompaniment_from_request"/);
  assert.doesNotMatch(body, /advisor_person_grants|service/i, "no direct writes, no service key");
});

test("the database creates only requests, asks each team member separately and leads to the own decision", () => {
  const sql = read("../supabase/migrations/20270714120000_begleitung_aus_anfrage.sql");
  assert.match(sql, /insert into public\.advisor_person_grants \(subject_user_id, advisor_user_id, scope, requested_by_user_id, request_note\)/);
  assert.doesNotMatch(sql, /status = 'active'|approved_at = pg_catalog\.now\(\)/, "never opens access");
  assert.match(sql, /where public\.advisor_person_grants\.status in \('declined', 'revoked'\)/, "an active access is not touched");
  assert.match(sql, /v_request\.status <> 'accepted'/);
  assert.match(sql, /is_network_interaction_blocked/);
  assert.match(sql, /'\/account#person-access'/);
  assert.match(read("src/features/notifications/inAppNotice.ts"), /"expert_accompaniment_offered"/);
});

test("the copy says it is only a question and that one yes never counts for the others", () => {
  for (const locale of ["de", "en"]) {
    const accompany = JSON.parse(read(`messages/${locale}/advisor.json`)).support.inbox.accompany;
    for (const key of ["title", "text", "team", "scopes", "note", "noteHint", "send", "list"]) assert.ok(accompany[key], `${locale} ${key}`);
    const notices = read(`messages/${locale}/notices.json`);
    assert.match(notices, /"expert_accompaniment_offered"/);
  }
  const de = JSON.parse(read("messages/de/advisor.json")).support.inbox.accompany;
  assert.match(de.text, /nur eine Frage/);
  assert.match(de.team, /Ein Ja gilt nie für die anderen/);
});
