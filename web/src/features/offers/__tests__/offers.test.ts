import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  groupOffers,
  OFFER_AREAS,
  offerErrorResult,
  parseMyOfferRequests,
  parseOffer,
  parseOfferDetail,
  SLUG_PATTERN,
  slugFromTitle,
  type Offer,
} from "@/features/offers/offerModel";

// Angebote von Made2Found (Etappe C, 25.12.2026 mit Maria): Workshops gehoeren Made2Found, nicht einer Fachperson, und es
// gibt keine Grenze bei der Anzahl. Eine Liste mit Art, damit spaeter Event-Formate, Zirkel und Kurse dazukommen.

const source = (path: string) => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
const migration = readFileSync(new URL("../../../../../supabase/migrations/20270709120000_m2f_offers.sql", import.meta.url), "utf8");
const eightWorlds = readFileSync(new URL("../../../../../supabase/migrations/20270712120000_workshops_acht_welten.sql", import.meta.url), "utf8");
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const fn = (name: string) => {
  const start = migration.indexOf(`create or replace function public.${name}(`);
  assert.ok(start >= 0, name);
  return migration.slice(start, migration.indexOf("$$;", start));
};
const de = JSON.parse(source("messages/de/advisor.json")).offers;
const en = JSON.parse(source("messages/en/advisor.json")).offers;

const offer = (patch: Partial<Offer>): Offer => ({
  id: "o", kind: "workshop", slug: "s", number: 1, area: "team", title: "T", focus: null, summary: "S", audience: ["teams"], formats: ["online"],
  duration: null, priceNote: null, status: "published", leads: [], ...patch,
});

test("Parser: unbekannte Werte fallen weg, keine interne Notiz im Modell fuer Mitglieder", () => {
  const parsed = parseOffer({ id: "1", slug: "a-b", kind: "astrologie", area: "mond", audience: ["teams", "investors"], formats: ["online", "telepathie"], internal_note: "geheim" });
  assert.equal(parsed?.kind, "workshop");
  assert.equal(parsed?.area, null);
  assert.deepEqual(parsed?.audience, ["teams"]);
  assert.deepEqual(parsed?.formats, ["online"]);
  assert.ok(!("internalNote" in (parsed ?? {})));
  assert.equal(parseOfferDetail({ id: "1", slug: "a", my_open_request: "r1", preview: true })?.myOpenRequest, "r1");
  assert.equal(parseMyOfferRequests([{ id: "r", status: "erfunden", for_kind: "team", team_name: "X" }])[0].status, "open");
});

test("Katalog: feste Reihenfolge der Bereiche, leere fallen weg, ohne Bereich ans Ende", () => {
  const groups = groupOffers([offer({ id: "1", area: "decision" }), offer({ id: "2", area: null }), offer({ id: "3", area: "cofounder" })]);
  assert.deepEqual(groups.map((group) => group.area), ["cofounder", "decision", null]);
  // Acht Welten seit dem Portfolio 2027 (20270712120000); dieselbe Reihenfolge wie in der Datenbank.
  assert.deepEqual([...OFFER_AREAS], ["identity", "courage", "action", "cofounder", "team", "decision", "resilience", "leadership"]);
  assert.match(eightWorlds, /array\['identity', 'courage', 'action', 'cofounder', 'team', 'decision', 'resilience', 'leadership'\]/);
});

test("Kurzname aus dem Titel passt zur Regel der Datenbank", () => {
  for (const title of ["Würdest du mit dir selbst gründen?", "50/50 und trotzdem fühlt es sich unfair an", "Tag 43 – Das Geld reicht nicht", "Größe & Maß"]) {
    assert.match(slugFromTitle(title), SLUG_PATTERN, title);
  }
  assert.equal(slugFromTitle("Streit, aber richtig"), "streit-aber-richtig");
  assert.match(migration, /slug ~ '\^\[a-z0-9\]\+\(-\[a-z0-9\]\+\)\*\$'/);
});

test("Fehler der Datenbank werden zu Texten, die es in beiden Sprachen gibt", () => {
  for (const [code, key] of [["offer_request_duplicate", "duplicate"], ["offer_request_limit", "limit"], ["terms_required", "termsRequired"], ["x", "error"]] as const) {
    assert.equal(offerErrorResult(code), key);
    assert.ok(de.results[key] && en.results[key], key);
  }
});

test("Mitglieder bekommen nie Interna: keine interne Notiz, keine Notiz zur Anfrage", () => {
  for (const name of ["m2f_offer_public_json", "get_m2f_offer", "get_m2f_offers", "get_my_m2f_offer_requests", "get_m2f_offers_led_by"]) {
    assert.doesNotMatch(fn(name), /internal_note|m2f_offer_request_notes/, name);
  }
  assert.match(fn("admin_m2f_offer_requests"), /m2f_offer_request_notes/);
  assert.match(migration, /revoke select on public\.m2f_offers, public\.m2f_offer_request_notes from anon, authenticated;/);
  const accountExport = source("src/features/account/accountExport.ts");
  assert.match(accountExport, /table: "m2f_offer_requests"/);
  assert.doesNotMatch(code(accountExport), /m2f_offer_request_notes/);
});

test("Die 40 Themen kommen als Entwuerfe, Interna nur in der internen Notiz", () => {
  const seed = migration.slice(migration.indexOf("insert into public.m2f_offers (number, slug"));
  const rows = seed.match(/^\s+\(\d+, '/gm) ?? [];
  assert.equal(rows.length, 40);
  assert.doesNotMatch(seed, /'published'/, "nichts wird ungefragt veroeffentlicht");
  for (const line of seed.split("\n").filter((row) => /^\s+\(\d+, '/.test(row))) {
    const [beforeNote] = line.split(/, (?:null|'[^']*Begerow[^']*'|'Früherer[^']*'|'Körper[^']*'|'Founder Identity[^']*')\),?$/);
    assert.doesNotMatch(beforeNote, /Begerow|Früherer Titel/, line.slice(0, 60));
  }
  assert.doesNotMatch(JSON.stringify(de.areas) + JSON.stringify(en.areas), /Kompatib|compatib/i, "Passung statt Kompatibilitaet");
});

test("Katalog und Angebot: nur Angemeldete, kein Suchindex, 404 bis zum Tor, Hinweis keine Therapie", () => {
  const list = source("src/app/(product)/unterstuetzung/angebote/page.tsx");
  const detail = source("src/app/(product)/unterstuetzung/angebote/[slug]/page.tsx");
  for (const page of [list, detail]) {
    assert.match(page, /robots: \{ index: false, follow: false \}/);
    assert.match(page, /buildLoginRedirectPath/);
    assert.match(page, /t\("practiceNote"\)/);
  }
  assert.match(list, /if \(!open\) notFound\(\);/);
  assert.match(detail, /if \(!offer\) notFound\(\);/);
  assert.match(de.practiceNote, /keine Persönlichkeitstests und keine Therapie/);
  assert.doesNotMatch(code(list) + code(detail), /score|rating|Sterne|beliebt|popular/i);
});

test("Anfrage: nur die noetigen Felder, Datenschutzsatz sagt, wer was sieht", () => {
  const detail = source("src/app/(product)/unterstuetzung/angebote/[slug]/page.tsx");
  const names = [...new Set([...detail.matchAll(/name="([a-zA-Z]+)"/g)].map((match) => match[1]))].sort();
  assert.deepEqual(names, ["for", "format", "groupSize", "message", "offerId", "slug", "terms", "termsVersion"]);
  assert.match(de.detail.privacy, /Namen, deine E-Mail-Adresse, auf Wunsch den Team- oder Programmnamen und diesen Text\. Sonst nichts\./);
  assert.match(fn("send_m2f_offer_request"), /m\.role in \('owner', 'coordinator'\)/, "fuer ein Programm nur aus der Koordination");
  assert.match(fn("send_m2f_offer_request"), /has_accepted_terms/);
});

test("Admin: jede Seite nur fuer das Plattform-Team, Leitung nur aus Team und aufgenommenen Advisor", () => {
  for (const path of ["src/app/(product)/admin/angebote/page.tsx", "src/app/(product)/admin/angebote/[id]/page.tsx", "src/app/(product)/admin/angebote/anfragen/page.tsx"]) {
    assert.match(source(path), /await requirePlatformAdmin\(\)/, path);
  }
  assert.match(fn("m2f_can_lead"), /platform_admins[\s\S]*advisor_current_tier\(p_user\) >= 2/);
  assert.match(source("src/features/offers/adminOfferActions.ts"), /requirePlatformAdmin/);
});

test("Navigation und Einstieg: Unterstuetzung zeigt nur, was offen ist", () => {
  const shell = source("src/features/navigation/ProductShell.tsx");
  assert.match(shell, /\(expertsDoorOpen \|\| offersDoorOpen\) \? \[supportItem\]/);
  assert.match(shell, /offersDoorOpen \? \[\{ href: "\/unterstuetzung\/angebote"/);
  assert.match(source("src/app/layout.tsx"), /get_offers_door_open/);
  assert.match(source("src/app/(product)/unterstuetzung/page.tsx"), /if \(!open && offersOpen\) redirect\("\/unterstuetzung\/angebote"\);/);
  assert.match(source("src/app/(product)/fachleute/[userId]/page.tsx"), /data-expert-leads-offers/);
});

test("Workshop in der App: ohne eingetragene Leitung steht Maria da, wie auf der oeffentlichen Seite", () => {
  const page = source("src/app/(product)/unterstuetzung/angebote/[slug]/page.tsx");
  const defaultLead = page.indexOf("data-offer-lead-default");
  assert.ok(defaultLead > page.indexOf("offer.leads.length ?"), "Maria nur, wenn keine Leitung eingetragen ist");
  assert.match(page, /psychologyPage\.maria\.name/);
  assert.match(page, /href=\{AUTHOR_PATH\}/);
});
