import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { EXPERT_LANGUAGES, expertErrorResult, formatEuro, parseEuroInput } from "@/features/experts/packageFormat";
import { EXPERT_TERMS_ITEMS, EXPERT_TERMS_VERSION } from "@/features/experts/terms";

const source = (path: string) => readFileSync(path, "utf8");
const MIGRATION = source("../supabase/migrations/20270630120000_expert_profiles_packages.sql");
const de = JSON.parse(source("messages/de/advisor.json")).offer;
const en = JSON.parse(source("messages/en/advisor.json")).offer;

test("Fassung der Bedingungen und Sprachliste sind in App und Datenbank gleich", () => {
  assert.equal(MIGRATION.match(/current_expert_terms_version\(\)[\s\S]*?select '([^']+)'::text/)?.[1], EXPERT_TERMS_VERSION);
  const dbLanguages = MIGRATION.match(/expert_language_keys\(\)[\s\S]*?array\[([^\]]+)\]/)?.[1].match(/'([a-z]+)'/g)?.map((item) => item.slice(1, -1));
  assert.deepEqual(dbLanguages, [...EXPERT_LANGUAGES]);
});

test("Preis: ganze Euro rein, Cent in die Datenbank, ordentlich formatiert raus", () => {
  assert.equal(parseEuroInput("450"), 45000);
  assert.equal(parseEuroInput("1.500"), 150000);
  assert.equal(parseEuroInput("450,00 €"), 45000);
  for (const bad of ["0", "-5", "abc", "10001", "", null, "450,50"]) assert.equal(parseEuroInput(bad), null, String(bad));
  assert.match(formatEuro(45000, "de"), /^450\s?€$/);
  assert.match(formatEuro(45050, "de"), /450,50/);
});

test("Fehler der Datenbank werden zu bekannten Rueckmeldungen, jede hat einen Text", () => {
  assert.equal(expertErrorResult("expert_package_limit"), "packageLimit");
  assert.equal(expertErrorResult("expert_terms_required"), "termsRequired");
  assert.equal(expertErrorResult("irgendwas geheimes"), "error");
  for (const key of ["profileInvalid", "pauseInvalid", "packageInvalid", "packageInReview", "packageLimit", "packageIncomplete", "termsRequired", "restricted", "notAdmitted"]) {
    assert.ok(de.result[key] && en.result[key], key);
  }
});

test("Bedingungen, Gruende und Pausentexte stehen in beiden Sprachen", () => {
  for (const item of EXPERT_TERMS_ITEMS) assert.ok(de.terms.items[item] && en.terms.items[item], item);
  assert.match(de.terms.items.commission, /\{percent\}/);
  for (const reason of ["no_profile", "tier", "pledge", "paused", "restricted", "gate"]) assert.ok(de.reasons[reason] && en.reasons[reason], reason);
});

test("Profil-Formular: keine Merkmale wie Geschlecht, Herkunft oder Alter, Foto aus der bestehenden Freigabe", () => {
  const page = source("src/app/(product)/advisor/anbieten/profil/page.tsx");
  const names = [...page.matchAll(/name="([a-zA-Z]+)"/g)].map((match) => match[1]);
  assert.deepEqual([...new Set(names)].sort(), ["about", "calendarUrl", "headline", "helpsWith", "intro", "languages", "officeHours", "officeMinutes", "officeRhythm", "quote", "topics"]);
});

test("Profilansicht: nur Angemeldete, kein Suchindex, 404 wenn nicht sichtbar, Melden, keine Zahlen", () => {
  const page = source("src/app/(product)/fachleute/[userId]/page.tsx");
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.match(page, /buildLoginRedirectPath/);
  assert.match(page, /if \(!profile\) notFound\(\);/);
  assert.match(page, /reportHref\("profil"/);
  assert.match(page, /rel="noopener noreferrer nofollow"/);
  assert.doesNotMatch(page, /score|rating|stars|%/i);
});

test("Pakete: Schritte per bind, Bedingungen vor der Pruefung, Hinweis Vermittlung", () => {
  const page = source("src/app/(product)/advisor/anbieten/pakete/page.tsx");
  assert.match(page, /packageStepAction\.bind\(null, kind\)/);
  assert.match(page, /acceptExpertTermsAction/);
  assert.match(source("src/features/experts/PackageDetails.tsx"), /packages\.broker/);
  assert.match(de.packages.broker, /nicht Vertragspartei/);
});

test("Admin: Pakete pruefen nur fuer Admins, Tor nur mit Bestaetigung", () => {
  const page = source("src/app/(product)/admin/pakete/page.tsx");
  assert.match(page, /requirePlatformAdmin\(\)/);
  assert.match(page, /href="\/admin"/);
  assert.match(page, /adminSetExpertsVisibleAction\.bind\(null, true\)/);
  const actions = source("src/features/experts/adminActions.ts");
  assert.match(actions, /if \(enabled && formData\.get\("confirm"\) !== "yes"\)/);
});

test("Anbieten: Profil, Pakete und Pause ab Stufe 2", () => {
  const page = source("src/app/(product)/advisor/anbieten/page.tsx");
  assert.match(page, /<OfferOverview expert=\{expert\} userId=\{user\.id\} \/>/);
  assert.match(page, /<PauseControl expert=\{expert\} locale=\{locale\} \/>/);
  assert.match(page, /href="\/advisor\/anbieten\/pakete"/);
});
