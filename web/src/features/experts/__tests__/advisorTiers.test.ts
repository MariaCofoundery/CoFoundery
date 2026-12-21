import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { KODEX_TEXT_VERSION } from "@/features/kodex/kodex";
import { EXPERT_PLEDGE_ITEMS, EXPERT_PLEDGE_VERSION } from "@/features/experts/pledge";
import { EXPERT_TOPICS, MAX_EXPERT_TOPICS } from "@/features/experts/topics";
import { parseAdvisorStanding } from "@/features/experts/standing";

const MIGRATION = readFileSync("../supabase/migrations/20270627120000_advisor_tiers_admissions.sql", "utf8");
const read = (path: string) => readFileSync(path, "utf8");

test("App und Datenbank kennen dieselbe Kodex-Fassung", () => {
  // Die Aufnahme verlangt die GELTENDE Fassung; die Datenbank muss wissen, welche das ist. Neue Kodex-Fassung = neue
  // Migration, die current_community_code_version() neu setzt - sonst scheitert dieser Test.
  const dir = "../supabase/migrations";
  const latest = readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .filter((name) => /create (or replace )?function public\.current_community_code_version\(\)/.test(read(`${dir}/${name}`)))
    .at(-1);
  assert.ok(latest, "keine Migration setzt die Kodex-Fassung");
  const body = read(`${dir}/${latest}`);
  const match = body.match(/current_community_code_version\(\)[\s\S]*?select '([^']+)'::text/);
  assert.equal(match?.[1], KODEX_TEXT_VERSION);
});

test("App und Datenbank kennen dieselbe Fassung der Zusage", () => {
  const match = MIGRATION.match(/current_expert_pledge_version\(\)[\s\S]*?select '([^']+)'::text/);
  assert.equal(match?.[1], EXPERT_PLEDGE_VERSION);
});

test("App und Datenbank kennen dieselben zehn Themenfelder", () => {
  const match = MIGRATION.match(/expert_topic_keys\(\)[\s\S]*?array\[([^\]]+)\]/);
  const inDatabase = (match?.[1] ?? "").split(",").map((part) => part.trim().replace(/'/g, ""));
  assert.deepEqual(inDatabase, [...EXPERT_TOPICS]);
  assert.equal(EXPERT_TOPICS.length, 10);
  assert.equal(MAX_EXPERT_TOPICS, 3);
  assert.match(MIGRATION, /cardinality\(topics\) between 1 and 3/);
});

test("jedes Themenfeld und jeder Satz der Zusage hat in beiden Sprachen einen Text", () => {
  for (const locale of ["de", "en"]) {
    const offer = JSON.parse(read(`messages/${locale}/advisor.json`)).offer;
    for (const topic of EXPERT_TOPICS) assert.ok(offer.topics[topic], `${locale}: ${topic}`);
    for (const item of EXPERT_PLEDGE_ITEMS) assert.ok(offer.pledge.items[item], `${locale}: Zusage ${item}`);
    assert.equal(Object.keys(offer.pledge.items).length, 5, `${locale}: die Zusage hat fuenf Saetze`);
  }
});

test("die Notizen zur Aufnahme sind nie fuer die Person selbst lesbar und nie im Export", () => {
  assert.doesNotMatch(MIGRATION, /create policy [a-z_]+ on public\.advisor_admission_notes/);
  assert.match(MIGRATION, /revoke all on public\.advisor_admission_notes from public, anon, authenticated;/);
  const exportList = read("src/features/account/accountExport.ts");
  assert.match(exportList, /table: "advisor_admissions"/);
  assert.match(exportList, /table: "advisor_tiers"/);
  assert.match(exportList, /table: "advisor_tier_events"/);
  assert.doesNotMatch(exportList, /table: "advisor_admission_notes"/);
});

test("die Stufe setzt nur die Datenbank, nie ein direktes Schreiben", () => {
  assert.doesNotMatch(MIGRATION, /grant (insert|update|delete)[^;]*on (table )?public\.advisor_(tiers|tier_events|admissions)/i);
  assert.match(MIGRATION, /revoke all on function public\.advisor_set_tier_internal\([^)]*\) from public, anon, authenticated/);
});

test("die Mitteilung zur Entscheidung sagt nur, DASS entschieden ist", () => {
  for (const locale of ["de", "en"]) {
    const text: string = JSON.parse(read(`messages/${locale}/notices.json`)).kinds.expert_admission_decided;
    assert.ok(text);
    assert.doesNotMatch(text, /aufgenommen|abgelehnt|admitted|declined|rejected/i);
  }
});

test("der Stand wird vorsichtig gelesen: Unbekanntes wird nicht geglaubt", () => {
  assert.equal(parseAdvisorStanding(null), null);
  const standing = parseAdvisorStanding({
    is_advisor: true,
    tier: 7,
    blocker: "something_new",
    kodex_ok: true,
    pledge_ok: "yes",
    admission: { id: "a", status: "open", topics: ["finance", "astrology"], created_at: "2026-12-21", decided_at: null, decline_reason: "x", message: null, retry_after: null },
  });
  assert.equal(standing?.tier, 1);
  assert.equal(standing?.blocker, null);
  assert.equal(standing?.pledgeOk, false);
  assert.deepEqual(standing?.admission?.topics, ["finance"]);
  assert.equal(standing?.admission?.declineReason, null);
});

test("die Pflicht-Mail fragt keine Schalter ab und verraet die Entscheidung nicht", async () => {
  const source = read("src/features/experts/admissionNotify.ts");
  assert.doesNotMatch(source, /claim_network_notification|wants_email_notification/);
  const { admissionDecidedCopy } = await import("@/features/experts/admissionNotify");
  for (const locale of ["de", "en"] as const) {
    const copy = admissionDecidedCopy(locale);
    const all = Object.values(copy).join(" ");
    assert.doesNotMatch(all, /aufgenommen|abgelehnt|Absage|willkommen|admitted|declined|rejected|welcome/i, locale);
  }
});

test("die Seite Anbieten zeigt nur den eigenen Stand: keine Liste, keine Zahl anderer", () => {
  const page = read("src/app/(product)/advisor/anbieten/page.tsx");
  assert.doesNotMatch(page, /admin_advisor|from\("advisor_/);
  assert.match(page, /getMyAdvisorStanding/);
  // Die Begruendung steht hier; die Mail nennt sie nie.
  assert.match(page, /decisionMessage/);
  // Ein Haupt-Knopf je Flaeche, kein Verlauf auf Knoepfen.
  assert.doesNotMatch(page, /brand-moment/);
});
