import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { EXPERT_MAIL_KINDS, expertMailPath } from "@/features/experts/expertNotify";
import {
  activeTopics,
  cleanSentence,
  groupDirectory,
  parseDirectory,
  parseMyRequests,
  parseSuggestionResult,
  readSuggestionSearch,
  REQUEST_RESULT_KEYS,
  requestErrorResult,
  suggestionSearch,
} from "@/features/experts/requestModel";
import { parseMaintenance } from "@/features/experts/requestMaintenance";
import { FOUNDER_AREA_KEYS } from "@/features/navigation/founder/founderNav";
import { IN_APP_NOTICE_KINDS } from "@/features/notifications/inAppNotice";

const source = (path: string) => readFileSync(path, "utf8");
const code = (path: string) => source(path).replace(/^\s*\/\/.*$/gm, " ").replace(/\/\*[\s\S]*?\*\//g, " ");
const MIGRATION = source("../supabase/migrations/20270701120000_expert_requests_bookings.sql");
const de = JSON.parse(source("messages/de/advisor.json")).support;
const en = JSON.parse(source("messages/en/advisor.json")).support;
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const P = "33333333-3333-4333-8333-333333333333";

test("Uebersicht: nach Themenfeld der festen Liste, innerhalb alphabetisch, leere Felder fallen weg", () => {
  const entries = parseDirectory([
    { user_id: A, name: "Zora", tier: 3, topics: ["finance", "team"], helps_with: "x", office_hours: true, has_packages: true },
    { user_id: B, name: "Anna", tier: 2, topics: ["finance", "astrologie"], helps_with: "y", office_hours: false, has_packages: false },
    { name: "ohne id" },
  ]);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries[1].topics, ["finance"], "unbekannte Themen fallen weg");
  const groups = groupDirectory(entries, "de");
  assert.deepEqual(groups.map((group) => group.topic), ["finance", "team"]);
  assert.deepEqual(groups[0].people.map((person) => person.name), ["Anna", "Zora"]);
  assert.deepEqual(activeTopics(entries), ["finance", "team"]);
});

test("Vorschlaege reisen ueber die Adresse, nur mit gueltigen IDs, und nur nach dem Fragen", () => {
  const suggestion = parseSuggestionResult({ topic: "finance", office: { user_id: A }, package: { user_id: B, package_id: P } });
  assert.ok(suggestion);
  const search = suggestionSearch(suggestion, "Wir brauchen Geld");
  const query = Object.fromEntries(new URLSearchParams(search.slice(1)));
  assert.deepEqual(readSuggestionSearch(query), suggestion);
  assert.equal(readSuggestionSearch({ thema: "finance" }), null, "ohne gefragt=1 keine Vorschlaege");
  assert.equal(readSuggestionSearch({ ...query, paket: "kaputt" })?.packageId, null);
  assert.equal(parseSuggestionResult({ topic: "astrologie" }), null);
  assert.equal(cleanSentence("  zwei\n\nZeilen  "), "zwei Zeilen");
  assert.equal(cleanSentence("x".repeat(300))?.length, 200);
  assert.equal(cleanSentence("   "), null);
});

test("Anfragen lesen: Status, Buchung und Rueckmeldung, Unbekanntes faellt weg", () => {
  const mine = parseMyRequests({
    sent: [
      {
        id: A, role: "sent", status: "accepted", kind: "package", package_title: "Antrag", expert: { user_id: B, name: "Frieda" },
        booking: { id: P, net_cents: 150000, session_date: "2027-01-10", status: "paid", team_confirmation: "ok", commission_percent: null, feedback: null },
      },
      { id: B, status: "irgendwas" },
    ],
    received: "kaputt",
  });
  assert.equal(mine.sent.length, 1);
  assert.equal(mine.received.length, 0);
  assert.equal(mine.sent[0].booking?.status, "paid");
  assert.equal(mine.sent[0].booking?.commissionPercent, null);
});

test("Fehler der Datenbank: bekannte Codes werden zu Texten, jeder Text steht in beiden Sprachen", () => {
  assert.equal(requestErrorResult("expert_request_duplicate"), "duplicate");
  assert.equal(requestErrorResult("expert_decline_reason_required"), "reasonRequired");
  assert.equal(requestErrorResult("geheim"), "error");
  const pageResults = ["sent", "withdrawn", "confirmed", "bookingCancelled", "feedbackSaved", "accepted", "declined", "bookingSaved", "bookingPaid", "bookingChanged", "chooseTopic"];
  for (const key of [...REQUEST_RESULT_KEYS, ...pageResults]) assert.ok(de.results[key] && en.results[key], key);
  for (const status of ["open", "accepted", "declined", "withdrawn", "expired"]) assert.ok(de.status[status] && en.status[status], status);
});

test("Pflicht-Mails: nur bekannte Hinweisarten, ohne Namen oder Betraege, mit passendem Ziel", () => {
  for (const kind of EXPERT_MAIL_KINDS) assert.ok((IN_APP_NOTICE_KINDS as readonly string[]).includes(kind), kind);
  const notify = code("src/features/experts/expertNotify.ts");
  assert.doesNotMatch(notify, /\{name\}|\{amount\}|message|decline_reason/);
  assert.equal(expertMailPath("expert_request_new", "expert"), "/advisor/anbieten/anfragen");
  assert.equal(expertMailPath("expert_request_answered", "team"), "/unterstuetzung/anfragen");
  assert.equal(expertMailPath("expert_auto_paused", "expert"), "/advisor/anbieten#erreichbarkeit");
  assert.deepEqual(parseMaintenance([{ user_id: A, kind: "expert_auto_paused" }, { user_id: B, kind: "boese" }]), [{ userId: A, kind: "expert_auto_paused" }]);
  assert.match(code("src/app/api/cron/connect-suggestions/route.ts"), /runExpertRequestMaintenance\(\)/);
});

test("Datenbank: Seitenleiste kennt dieselben Bereiche, Wartung nur fuer den Lauf, Tor fuer Mitglieder zu", () => {
  const keys = MIGRATION.match(/v_keys constant text\[\] := array\[([^\]]+)\]/)?.[1].match(/'([a-z]+)'/g)?.map((key) => key.slice(1, -1));
  assert.deepEqual(keys, [...FOUNDER_AREA_KEYS]);
  assert.match(MIGRATION, /grant execute on function public\.run_expert_request_maintenance\(\) to service_role;/);
  assert.match(MIGRATION, /public\.experts_visible\(\) or public\.is_platform_admin\(\)/);
  assert.doesNotMatch(MIGRATION, /response_time|avg\(|average|rating|stars/i);
});

test("Seiten: Tuer erst mit offenem Tor, Anfrage zeigt der Fachperson nur Name, Team und Text, keine Zahlen ueber Menschen", () => {
  for (const page of ["src/app/(product)/unterstuetzung/page.tsx", "src/app/(product)/unterstuetzung/fachleute/page.tsx"]) {
    assert.match(code(page), /if \(!(open|\(await getExpertsDoorOpen\(client\)\))\) notFound\(\);/, page);
    assert.match(code(page), /robots: \{ index: false, follow: false \}/, page);
  }
  assert.match(de.form.privacy, /Namen, den Teamnamen und diesen Text, sonst nichts/);
  assert.match(de.form.cancelHint, /sag kurz ab/);
  const form = code("src/app/(product)/fachleute/[userId]/anfragen/page.tsx");
  // terms/termsVersion gehen nur an accept_terms (Nutzungsbedingungen, 20270706120000), nie an die Fachperson.
  assert.deepEqual([...new Set([...form.matchAll(/name="([a-zA-Z]+)"/g)].map((match) => match[1]))].sort(), ["expertId", "kind", "message", "packageId", "teamId", "terms", "termsVersion", "topic", "wantedBy"]);
  const termsSql = code("../supabase/migrations/20270706120000_terms_consent.sql");
  const storedRequest = termsSql.slice(termsSql.indexOf("insert into public.expert_requests")).split("returning id")[0];
  assert.doesNotMatch(storedRequest, /terms/);
  for (const page of ["src/app/(product)/unterstuetzung/page.tsx", "src/app/(product)/unterstuetzung/fachleute/page.tsx", "src/app/(product)/fachleute/[userId]/page.tsx"]) {
    assert.doesNotMatch(code(page), /score|rating|stars|average|percent/i, page);
  }
});

test("Schritte per bind, Absage mit Grund, Rueckmeldung nur melden, Beschwerde in die Moderation", () => {
  const inbox = code("src/app/(product)/advisor/anbieten/anfragen/page.tsx");
  assert.match(inbox, /answerExpertRequestAction\.bind\(null, true\)/);
  assert.match(inbox, /answerExpertRequestAction\.bind\(null, false\)/);
  assert.match(inbox, /name="reason" required minLength=\{10\}/);
  assert.match(inbox, /reportHref\("rueckmeldung"/);
  assert.doesNotMatch(inbox, /delete_?feedback|deleteFeedback/);
  const mine = code("src/app/(product)/unterstuetzung/anfragen/page.tsx");
  assert.match(mine, /teamBookingAction\.bind\(null, "cancel"\)/);
  assert.match(mine, /reportHref\("profil", request\.expert\.userId/);
  assert.match(code("src/features/moderation/reportTarget.ts"), /rueckmeldung: "package_feedback"/);
});

test("Menue: Unterstuetzung nur mit offener Tuer und in der Founder-Sicht", () => {
  const shell = code("src/features/navigation/ProductShell.tsx");
  // Seit Etappe C (Angebote von Made2Found) reicht eine der beiden Tueren; die Unterpunkte zeigen nur, was offen ist.
  assert.match(shell, /isFounderView && !isConnectOnly && \(expertsDoorOpen \|\| offersDoorOpen\) \? \[supportItem\] : \[\]/);
  assert.match(shell, /\.\.\.\(expertsDoorOpen\s*\?\s*\[\s*\{ href: "\/unterstuetzung", label: t\("supportAsk"\)/);
  assert.match(code("src/app/layout.tsx"), /get_experts_door_open/);
  for (const locale of ["de", "en"]) {
    const nav = JSON.parse(source(`messages/${locale}/navigation.json`));
    for (const key of ["areaSupport", "supportAsk", "supportExperts", "supportRequests"]) assert.ok(nav[key], `${locale}: ${key}`);
  }
});

test("Offenlegung: Fachleute lesen die Vorschlagsregel, so wie sie in der Datenbank steht; ohne Namen ist ehrlich erklaert", () => {
  const page = code("src/app/(product)/advisor/anbieten/page.tsx");
  assert.match(page, /data-ranking-rule/);
  const items = page.match(/const RANKING_ITEMS = \[([^\]]+)\]/)?.[1].match(/"([a-z]+)"/g)?.map((item) => item.slice(1, -1)) ?? [];
  const offer = { de: JSON.parse(source("messages/de/advisor.json")).offer.ranking, en: JSON.parse(source("messages/en/advisor.json")).offer.ranking };
  for (const locale of ["de", "en"] as const) assert.deepEqual(Object.keys(offer[locale].items), items, locale);
  assert.match(MIGRATION, /order by p\.last_suggested_at asc nulls first, pg_catalog\.random\(\)/);
  assert.match(MIGRATION, /interval '90 days'/);
  assert.match(offer.de.items.skip, /90 Tagen/);
  assert.match(offer.de.items.nothing, /kaufen/);
  assert.match(de.feedback.anonymousHint, /Fachperson weiß aus eurer Buchung trotzdem/);
  assert.match(code("src/app/(product)/unterstuetzung/anfragen/page.tsx"), /t\("feedback\.anonymousHint"\)/);
});
