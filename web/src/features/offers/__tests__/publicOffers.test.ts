import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { psychologyPage } from "@/data/psychologyPage";
import { OFFER_AREAS } from "@/features/offers/offerModel";
import {
  centsToPriceInput,
  formatPriceFrom,
  groupPublicOffers,
  publicWorlds,
  parseAdminPublicRequests,
  parsePublicCatalog,
  parsePublicOffer,
  priceInputToCents,
  publicRequestErrorKey,
  PUBLIC_REQUEST_ERRORS,
  safePublicReturn,
  type PublicOfferSummary,
} from "@/features/offers/publicOfferModel";

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");
const landing = read("app/(marketing)/psychologie-des-gruendens/page.tsx");
const themen = read("app/(marketing)/psychologie-des-gruendens/themen/page.tsx");
const detail = read("app/(marketing)/psychologie-des-gruendens/[slug]/page.tsx");
const form = read("features/offers/public/PublicRequestForm.tsx");
const actions = read("features/offers/publicOfferActions.ts");
const migration = readFileSync(new URL("../../../../../supabase/migrations/20270710120000_m2f_offers_public.sql", import.meta.url), "utf8");

const offer = (over: Partial<PublicOfferSummary>): PublicOfferSummary => ({ id: "id", slug: "s", number: 1, area: "team", title: "T", focus: null, featured: false, updatedAt: null, ...over });

test("Katalog: zu bleibt zu, kaputte Eintraege fallen weg", () => {
  assert.deepEqual(parsePublicCatalog(null), { open: false });
  assert.deepEqual(parsePublicCatalog({ open: false, offers: [{ id: "a", slug: "a", title: "A" }] }), { open: false });
  const catalog = parsePublicCatalog({
    open: true,
    formats: [{ key: "workshop", title: "Workshop", duration_note: "halber Tag", details: ["x", 3], price_from_cents: 120000, highlighted: true }, { key: "fremd" }],
    offers: [{ id: "a", slug: "a", title: "A", area: "team", number: 3 }, { slug: "ohne-id", title: "B" }, { id: "c", slug: "c", title: "C", area: "nirgends" }],
  });
  assert.equal(catalog.open, true);
  if (!catalog.open) return;
  assert.equal(catalog.formats.length, 1);
  assert.deepEqual(catalog.formats[0].details, ["x"]);
  assert.deepEqual(catalog.offers.map((o) => o.slug), ["a", "c"]);
  assert.equal(catalog.offers[1].area, null);
});

test("Workshop-Seite: nur die oeffentlichen Felder, keine Leitung, keine Notiz", () => {
  const parsed = parsePublicOffer({ id: "a", slug: "a", title: "A", summary: "S", internal_note: "geheim", leads: [{ user_id: "u" }], related: [{ slug: "b", title: "B" }, { slug: "x" }] });
  assert.ok(parsed);
  assert.equal("internalNote" in (parsed as object), false);
  assert.equal("leads" in (parsed as object), false);
  assert.deepEqual(parsed?.related, [{ slug: "b", title: "B", number: null }]);
  assert.equal(parsePublicOffer({ slug: "a", title: "A" }), null);
});

test("Je Welt hoechstens zwei Einstiege: markierte zuerst, sonst die ersten", () => {
  const groups = groupPublicOffers([
    offer({ slug: "t1", area: "team" }),
    offer({ slug: "t2", area: "team", featured: true }),
    offer({ slug: "t3", area: "team" }),
    offer({ slug: "d1", area: "decision" }),
    offer({ slug: "d2", area: "decision" }),
    offer({ slug: "d3", area: "decision" }),
  ]);
  assert.deepEqual(groups.map((g) => g.area), ["team", "decision"]);
  assert.deepEqual(groups[0].entries.map((o) => o.slug), ["t2"]);
  assert.deepEqual(groups[1].entries.map((o) => o.slug), ["d1", "d2"]);
  assert.equal(groups[1].all.length, 3);
});

test("Preise: ab-Preis, auf Anfrage, Eingabe in Cent und zurueck", () => {
  assert.equal(formatPriceFrom(null), null);
  assert.match(formatPriceFrom(49000) ?? "", /^ab 490 €$/);
  assert.match(formatPriceFrom(129050) ?? "", /^ab 1\.290,50 €$/);
  assert.equal(priceInputToCents(""), null);
  assert.equal(priceInputToCents("490"), 49000);
  assert.equal(priceInputToCents("1290,5 €"), 129050);
  assert.equal(priceInputToCents("abc"), undefined);
  assert.equal(priceInputToCents("-5"), undefined);
  assert.equal(centsToPriceInput(49000), "490");
  assert.equal(centsToPriceInput(129050), "1290,50");
  assert.equal(centsToPriceInput(null), "");
});

test("Rueckweg nach dem Absenden bleibt auf den Workshop-Seiten", () => {
  assert.equal(safePublicReturn("/psychologie-des-gruendens"), "/psychologie-des-gruendens");
  assert.equal(safePublicReturn("/psychologie-des-gruendens/macht-im-team"), "/psychologie-des-gruendens/macht-im-team");
  for (const bad of ["https://boese.example", "//boese.example", "/admin", "/psychologie-des-gruendens/../admin", null]) {
    assert.equal(safePublicReturn(bad), "/psychologie-des-gruendens");
  }
  assert.equal(publicRequestErrorKey("offer_public_limit"), "limit");
  assert.equal(publicRequestErrorKey("offers_closed"), "closed");
  assert.equal(publicRequestErrorKey("irgendwas"), "error");
  for (const key of PUBLIC_REQUEST_ERRORS) assert.ok(psychologyPage.request.errors[key], key);
});

test("Admin-Anfragen ohne Konto: Status und Art sind abgesichert", () => {
  const [r] = parseAdminPublicRequests([{ id: "1", email: "a@b.de", for_kind: "boss", status: "weird", name: "A", message: "M" }, { id: "2" }]);
  assert.equal(r.forKind, "self");
  assert.equal(r.status, "open");
  assert.equal(parseAdminPublicRequests([{ id: "2" }]).length, 0);
});

test("Alle fuenf Welten haben Frage, Name und Text", () => {
  for (const area of OFFER_AREAS) {
    const copy = psychologyPage.areaCopy[area];
    assert.ok(copy.name && copy.question.endsWith("?") && copy.text, area);
  }
});

test("Seiten: Tor zu heisst 404 und noindex, keine Scores, kein Kleingedrucktes-Bruch", () => {
  for (const source of [landing, themen, detail]) {
    assert.match(source, /notFound\(\)/);
    assert.match(source, /robots: \{ index: false, follow: false \}/);
    assert.doesNotMatch(source, /score|Score|Prozent|percent|ranking/i);
  }
  assert.match(landing, /if \(!catalog\.open\) notFound\(\)/);
  assert.match(detail, /if \(!offer\) notFound\(\)/);
  // Kodex-Grenze und Datenschutzversprechen stehen sichtbar auf der Seite
  assert.match(psychologyPage.formats.boundary, /Coaching, keine Therapie/);
  assert.match(psychologyPage.request.privacyAfter, /zwölf Monaten/);
  // Keine erfundenen Belege: kein "beliebteste", keine Platzhalter-Stimmen
  assert.doesNotMatch(JSON.stringify(psychologyPage), /beliebt|am häufigsten|\[PREIS\]|\[Zeit\]|Lorem/i);
});

test("Formular: Honigtopf, Mindestzeit, Datenschutz-Haken, sicherer Rueckweg", () => {
  assert.match(form, /name="website"/);
  assert.match(form, /name="t"/);
  assert.match(form, /name="privacy" required/);
  assert.match(actions, /safePublicReturn/);
  assert.match(actions, /submit_m2f_public_request/);
});

test("Datenbank: Anfragen ohne Konto bleiben in der Hand des Teams", () => {
  assert.match(migration, /alter table public\.m2f_public_requests enable row level security/);
  assert.match(migration, /grant execute on function public\.submit_m2f_public_request\([^)]*\) to anon, authenticated/);
  assert.doesNotMatch(migration, /grant (select|insert|update|delete)[^;]*m2f_public_requests[^;]*to (anon|authenticated)/);
  // Die oeffentliche Workshop-Funktion gibt weder Leitung noch interne Notiz heraus
  const fn = migration.slice(migration.indexOf("create or replace function public.public_m2f_offer("), migration.indexOf("create or replace function public.public_m2f_offer(") + 2500);
  assert.doesNotMatch(fn, /internal_note|leads|m2f_offer_leads/);
});

test("Erscheinungsbild (28.12.2026): alle drei Seiten im Kit der oeffentlichen Seiten, Inhalt auf Deutsch markiert", () => {
  for (const page of [landing, themen, detail]) {
    assert.match(page, /<SiteShell[^>]*lang="de"/);
    assert.doesNotMatch(page, /PublicShell|psychology\.module/);
  }
  assert.match(read("components/site/SiteShell.tsx"), /<main id="inhalt" lang=\{lang\}>/);
  assert.match(form, /components\/site\/site\.module\.css/);
  // Die Saetze zum Wiedererkennen laufen auch hier als Scroll-Buehne.
  assert.match(landing, /<QuoteScroller/);
});

test("Preise (28.12.2026): Endpreis pro Team inkl. USt., Pilotpreis nur mit Schalter, Programme netto", () => {
  const parts = read("features/offers/public/WorkshopParts.tsx");
  assert.match(psychologyPage.formats.vat, /pro Team, inkl\. USt\./);
  assert.match(psychologyPage.formats.perHead, /ganze Team, nicht pro Person/);
  assert.match(psychologyPage.programs.fine, /netto/);
  assert.match(psychologyPage.detail.formatsFine, /inkl\. USt\./);
  assert.match(parts, /\{price \? <span className=\{s\.amtNote\}>\{c\.formats\.vat\}<\/span> : null\}/);
  assert.match(parts, /return c\.pilot\.on \? \(/);
  assert.equal(typeof psychologyPage.pilot.on, "boolean");
  assert.match(landing, /<PriceCards /);
  assert.match(detail, /<PriceBar formats=\{offer\.formatList\} \/>/);
  // Beide Preisansichten nennen den Preis pro Team inkl. USt. und zeigen den Pilotpreis nur mit Schalter
  assert.equal(parts.match(/\{price \? <span className=\{s\.amtNote\}>\{c\.formats\.vat\}<\/span> : null\}/g)?.length, 2);
  assert.equal(parts.match(/<Pilot \/>/g)?.length, 2);
  assert.match(landing, /c\.formats\.boundary/);
});

test("strukturierte Daten: Workshop-Preise gelten inkl. USt., wie auf der Seite", () => {
  const seo = readFileSync("src/features/offers/public/publicSeo.ts", "utf8");
  assert.match(seo, /valueAddedTaxIncluded: true/);
  assert.doesNotMatch(seo, /valueAddedTaxIncluded: false/);
});

test("Workshop-Welten (28.12.2026): eigene Farbe und Sternbild je Welt, Uebung als Herzstueck, Blaettern in der Welt", () => {
  const motif = read("components/site/WorldMotif.tsx");
  const css = read("components/site/site.module.css");
  for (const area of OFFER_AREAS) {
    assert.match(motif, new RegExp(`\\b${area}: \\{`), area);
    assert.match(css, new RegExp(area === "cofounder" ? "\\.world \\{ --w:" : `\\.world\\[data-world="${area}"\\]`), area);
    const takeaways = psychologyPage.takeaways[area];
    assert.equal(takeaways.length, 3, area);
    for (const t of takeaways) assert.doesNotMatch(t, /\d+\s?%|garantiert|Score|Rangliste/i, area);
  }
  assert.match(motif, /aria-hidden="true"/);
  // Detailseite: Welt um alles, Uebung (summary) gross, Ablauf, Mitnehmen, Blaettern innerhalb der Welt
  assert.match(detail, /<div className=\{s\.world\} data-world=\{offer\.area \?\? "cofounder"\}>/);
  assert.match(detail, /<blockquote className=\{s\.exText\}[^>]*>\{offer\.summary\}<\/blockquote>/);
  assert.match(detail, /c\.detail\.flow\.map/);
  assert.match(detail, /c\.takeaways\[offer\.area\]/);
  assert.match(detail, /catalog\.offers\.filter\(\(o\) => o\.area === offer\.area\)/);
  const order = ["exCard", "flowGrid", "<PriceBar", "leadBox", "moreInWorld", "c.detail.related", "<RequestSection"].map((m) => detail.indexOf(m));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(order.every((i) => i > 0));
  // Alle Themen: Sprungleiste und Kapitel je Welt
  assert.match(themen, /<nav aria-label=\{c\.all\.jump\}/);
  assert.match(themen, /<WorldMotif area=\{group\.area\} \/>/);
  assert.match(landing, /data-world=\{group\.area\}/);
});

test("Acht Welten (20270712120000): Hinweise je Zielgruppe statt fest 2 bis 4 Gruendende, keine Zahl in den Ueberschriften", () => {
  assert.match(detail, /offer\.audience\.includes\("founders"\) \? \[c\.detail\.checks\.founders\]/);
  assert.match(detail, /offer\.audience\.includes\("teams"\) \? \[c\.detail\.checks\.teams\]/);
  assert.match(detail, /c\.detail\.checks\.boundary/);
  // Die Startseite zeigt alle acht Welten, auch ohne veroeffentlichten Workshop ("auf Anfrage") - deshalb darf
  // sie "acht" sagen. "Alle Themen" zeigt nur Welten mit buchbaren Workshops und nennt keine Zahl.
  assert.match(landing, /const groups = publicWorlds\(catalog\.offers\)/);
  assert.match(landing, /<a href="#anfrage" className=\{s\.cardMore\}>\{c\.areas\.onRequest\}<\/a>/);
  assert.match(psychologyPage.areas.titleBefore, /^Acht /);
  assert.doesNotMatch(JSON.stringify(psychologyPage.all), /\b(fünf|acht)\b/i);
  assert.equal(Object.keys(psychologyPage.areaCopy).length, 8);
  assert.deepEqual(publicWorlds([]).map((w) => w.area), [...OFFER_AREAS]);
  const config = readFileSync("next.config.mjs", "utf8");
  assert.match(config, /wie-viel-rabatt-kostet-dich-die-angst-vor-einem-nein", destination: "\/psychologie-des-gruendens\/preisgespraech-ohne-entschuldigung"/);
});
