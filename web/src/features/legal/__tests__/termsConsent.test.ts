import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseTermsStatus, readTermsVersion, termsPending } from "@/features/legal/termsConsent";
import { publishErrorResult, readConsentChoice } from "@/features/legal/legalModel";
import { REQUEST_RESULT_KEYS, requestErrorResult } from "@/features/experts/requestModel";

const source = (path: string) => readFileSync(path, "utf8");
const MIGRATION = source("../supabase/migrations/20270706120000_terms_consent.sql");

test("Stand lesen: ohne Fassung ist nichts offen, mit Fassung zaehlt die Zustimmung", () => {
  assert.deepEqual(parseTermsStatus({ required_version: null, accepted: true }), { requiredVersion: null, accepted: true, acceptedBefore: false, changeNote: null });
  assert.equal(termsPending(parseTermsStatus(null)), false);
  const open = parseTermsStatus({ required_version: 3, accepted: false, accepted_before: true, change_note: " Neue Regel " });
  assert.deepEqual(open, { requiredVersion: 3, accepted: false, acceptedBefore: true, changeNote: "Neue Regel" });
  assert.equal(termsPending(open), true);
  assert.equal(termsPending(parseTermsStatus({ required_version: 3, accepted: true })), false);
  assert.equal(readTermsVersion("2"), 2);
  for (const bad of ["0", "-1", "1.5", "abc", "", null, 2]) assert.equal(readTermsVersion(bad), null, String(bad));
});

test("Datenbank: eigene Art, erste Fassung immer mit Zustimmung, Pflicht nur bei der Anfrage", () => {
  assert.match(MIGRATION, /'expert_pledge', 'expert_terms', 'member_terms'/);
  assert.match(MIGRATION, /v_requires := true;  -- die erste Fassung/);
  assert.match(MIGRATION, /raise exception 'legal_text_consent_choice'/);
  assert.match(MIGRATION, /raise exception 'legal_text_note_required'/);
  assert.match(MIGRATION, /if not public\.has_accepted_terms\(v_user\) then\s+raise exception 'terms_required'/);
  assert.match(MIGRATION, /revoke all on function public\.has_accepted_terms\(uuid\) from public, anon, authenticated;/);
  assert.match(MIGRATION, /p_version is distinct from v_current/);
  // Nur die Anfrage verlangt sie - keine andere Funktion wird angefasst.
  assert.equal((MIGRATION.match(/has_accepted_terms\(v_user\)/g) ?? []).length, 1);
  assert.match(MIGRATION, /if exists \(select 1 from public\.legal_text_versions where text_key = 'privacy' and state = 'draft'\) then\s+return;/);
});

test("Einstieg: ein Klick fuer Kodex und Nutzungsbedingungen, aber getrennt festgehalten", () => {
  const step = source("src/features/personalInvite/KodexStep.tsx");
  assert.match(step, /termsVersion \? <input type="hidden" name="termsVersion" value=\{termsVersion\} \/> : null/);
  assert.match(step, /tTerms\.rich\("entryLine"/);
  const welcome = source("src/features/profile/journey/ProgramEntryWelcome.tsx");
  assert.match(welcome, /name="termsVersion"/);
  const actions = source("src/features/personalInvite/entryActions.ts");
  assert.equal((actions.match(/await acceptTermsFromForm\(client, formData\);/g) ?? []).length, 2);
  assert.match(actions, /client\.rpc\("accept_terms", \{ p_version: version \}\)/);
  assert.match(actions, /client\.rpc\("accept_community_code"/);
  const page = source("src/app/welcome/reise/page.tsx");
  assert.match(page, /const termsVersion = termsPending\(terms\) \? terms\.requiredVersion : null;/);
});

test("Bestehende: Karte sperrt nichts, Haekchen bei der Anfrage, Fehler hat eine Rueckmeldung", () => {
  const card = source("src/features/legal/TermsReminderCard.tsx");
  assert.match(card, /if \(!termsPending\(status\)\) return null;/);
  assert.match(card, /href="\/nutzungsbedingungen#zustimmen"/);
  assert.doesNotMatch(card, /redirect\(/);
  const dashboard = source("src/app/(product)/dashboard/page.tsx");
  assert.ok(dashboard.indexOf("<KodexReminderCard") < dashboard.indexOf("<TermsReminderCard"));
  const form = source("src/app/(product)/fachleute/[userId]/anfragen/page.tsx");
  assert.match(form, /\{termsPending\(terms\) \? \(/);
  assert.match(form, /<input type="checkbox" name="terms" value="yes" required/);
  const action = source("src/features/experts/requestActions.ts");
  assert.match(action, /formData\.get\("terms"\) === "yes" \? \(await client\.rpc\("accept_terms"/);
  assert.equal(requestErrorResult("terms_required"), "termsRequired");
  assert.ok(REQUEST_RESULT_KEYS.includes("termsRequired"));
  const acceptCard = source("src/features/legal/TermsAcceptCard.tsx");
  assert.match(acceptCard, /if \(status\.requiredVersion === null\) return null;/);
});

test("Admin: Wahl Korrektur oder neue Zustimmung, nur eine Zahl statt Namen", () => {
  assert.equal(readConsentChoice("major"), true);
  assert.equal(readConsentChoice("minor"), false);
  assert.equal(readConsentChoice("yes"), null);
  assert.equal(publishErrorResult("legal_text_consent_choice"), "consentChoice");
  assert.equal(publishErrorResult("legal_text_note_required"), "noteRequired");
  assert.equal(publishErrorResult("x"), "error");
  const admin = source("src/app/(product)/admin/rechtstexte/page.tsx");
  assert.match(admin, /key === "terms" && item\.published \? \(/);
  assert.match(admin, /name="consent" value="minor" required/);
  assert.match(admin, /name="consent" value="major" required/);
  assert.match(MIGRATION, /select count\(distinct e\.user_id\) from public\.consent_events e/);
  for (const locale of ["de", "en"]) {
    const common = JSON.parse(source(`messages/${locale}/common.json`)).termsConsent;
    for (const key of ["entryLine", "cardTitle", "cardText", "cardUpdatedTitle", "cardUpdatedText", "acceptButton", "accepted", "acceptError", "requestCheckbox", "requestHint"]) {
      assert.ok(common[key], `${locale}: ${key}`);
    }
    assert.match(common.entryLine, /<link>.+<\/link>/);
    const legal = JSON.parse(source(`messages/${locale}/admin.json`)).legalTexts;
    for (const key of ["consentLabel", "consentMinor", "consentMajor", "acceptedCount", "historyConsent"]) assert.ok(legal[key], `${locale}: ${key}`);
    assert.ok(JSON.parse(source(`messages/${locale}/advisor.json`)).support.results.termsRequired);
  }
});
