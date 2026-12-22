import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  AGREEMENT_MAX_PERCENT,
  AGREEMENT_RESULT_KEYS,
  agreementErrorResult,
  parseAdminAgreements,
  parseMyAgreement,
  readPercent,
} from "@/features/experts/agreementModel";
import { EXPERT_MAIL_KINDS, expertMailPath } from "@/features/experts/expertNotify";
import { IN_APP_NOTICE_KINDS } from "@/features/notifications/inAppNotice";

const source = (path: string) => readFileSync(path, "utf8");
const MIGRATION = source("../supabase/migrations/20270703120000_expert_commission_agreements.sql");
const A = "11111111-1111-4111-8111-111111111111";
const P = "22222222-2222-4222-8222-222222222222";
const row = { id: A, percent: 12, valid_from: "2027-01-01", valid_until: "2027-06-30", agreed_on: "2026-12-22", confirmed_at: null, state: "current", note: "Startbonus" };

test("Vereinbarung lesen: Satz 0 bis 15, die Fachperson bekommt nie eine Notiz", () => {
  const mine = parseMyAgreement({ base_percent: 15, today_percent: 12, agreements: [row, { ...row, id: "kaputt" }, { ...row, id: P, percent: 20 }] });
  assert.ok(mine);
  assert.equal(mine.todayPercent, 12);
  assert.equal(mine.agreements.length, 1);
  assert.equal(mine.agreements[0].note, null);
  assert.equal(parseMyAgreement(null), null);
  const admin = parseAdminAgreements([{ user_id: P, name: "Frieda", tier: 3, today_percent: 12, agreements: [row] }, { name: "ohne id" }]);
  assert.equal(admin.length, 1);
  assert.equal(admin[0].agreements[0].note, "Startbonus");
});

test("Formular: nur ganze Prozent bis 15, Fehler der Datenbank werden zu Texten in beiden Sprachen", () => {
  assert.equal(readPercent("12"), 12);
  assert.equal(readPercent("12 %"), 12);
  assert.equal(readPercent("0"), 0);
  assert.equal(readPercent("16"), null);
  assert.equal(readPercent("12,5"), null);
  assert.equal(readPercent("-1"), null);
  assert.equal(AGREEMENT_MAX_PERCENT, 15);
  assert.match(MIGRATION, /check \(percent between 0 and 15\)/);
  assert.match(MIGRATION, /select 15::smallint|p_percent > public\.current_expert_commission_percent\(\)/);
  assert.equal(agreementErrorResult('expert_agreement_overlap'), "overlap");
  assert.equal(agreementErrorResult("irgendwas"), "error");
  for (const locale of ["de", "en"]) {
    const admin = JSON.parse(source(`messages/${locale}/admin.json`));
    for (const key of AGREEMENT_RESULT_KEYS) assert.ok(admin.agreements.results[key], `${locale}: ${key}`);
    assert.ok(admin.overview.areas.agreements, `${locale}: Kachel`);
    const offer = JSON.parse(source(`messages/${locale}/advisor.json`)).offer;
    for (const key of ["agreementConfirmed", "agreementError"]) assert.ok(offer.result[key], `${locale}: ${key}`);
    for (const key of ["title", "today", "none", "lineUntil", "afterBase", "lineOpen", "confirm", "confirmedOn", "rest"]) assert.ok(offer.agreement[key], `${locale}: ${key}`);
  }
});

test("Pflicht-Mail ohne Inhalt fuehrt zur Vereinbarung; Hinweisart ist bekannt", () => {
  assert.ok((EXPERT_MAIL_KINDS as readonly string[]).includes("expert_agreement_new"));
  assert.ok((IN_APP_NOTICE_KINDS as readonly string[]).includes("expert_agreement_new"));
  assert.equal(expertMailPath("expert_agreement_new", "expert"), "/advisor/anbieten#vereinbarung");
  assert.match(MIGRATION, /'expert_agreement_new'\n\]::text\[\]/);
});

test("Datenbank: Notiz getrennt und nicht im Export, Buchung nimmt den Satz vom Tag, nie rueckwirkend, Vorschlaege unberuehrt", () => {
  assert.match(MIGRATION, /create table public\.expert_agreement_notes/);
  assert.match(MIGRATION, /revoke all on public\.expert_agreement_notes from public, anon, authenticated;/);
  const exportSource = source("src/features/account/accountExport.ts");
  assert.match(exportSource, /table: "expert_commission_agreements", column: "user_id"/);
  assert.doesNotMatch(exportSource, /table: "expert_agreement_notes"/);
  assert.match(MIGRATION, /public\.expert_commission_percent_for\(v_user, public\.berlin_today\(\)\)/);
  assert.match(MIGRATION, /p_valid_until < public\.berlin_today\(\)/);
  assert.match(MIGRATION, /p_last_day < public\.berlin_today\(\)/);
  assert.doesNotMatch(MIGRATION, /function public\.suggest_experts/);
});

test("Seiten: Admin nur fuer Admins, Notiz nur dort; Fachperson bestaetigt, sieht keine Notiz", () => {
  const admin = source("src/app/(product)/admin/vereinbarungen/page.tsx");
  assert.match(admin, /await requirePlatformAdmin\(\)/);
  assert.match(admin, /robots: \{ index: false, follow: false \}/);
  assert.match(admin, /row\.note/);
  const card = source("src/features/experts/ExpertAgreementCard.tsx");
  assert.match(card, /confirmExpertAgreementAction/);
  assert.doesNotMatch(card, /\.note\b/);
  assert.match(source("src/app/(product)/advisor/anbieten/page.tsx"), /<ExpertAgreementCard client=\{client\} \/>/);
  assert.match(source("src/features/admin/AdminOverview.tsx"), /\["\/admin\/vereinbarungen", "agreements"\]/);
  assert.match(source("src/features/navigation/productChromePath.ts"), /pathname === "\/admin\/vereinbarungen"/);
});
