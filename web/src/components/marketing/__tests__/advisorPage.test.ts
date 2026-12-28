import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getAdvisorPageContent } from "@/data/advisorPage";
import { FREE_NOW, getHomepageContent } from "@/data/homepage";
import { getSiteContent } from "@/data/site";

const page = readFileSync("src/app/(marketing)/fuer-programme/page.tsx", "utf8");
const homePage = readFileSync("src/app/(marketing)/page.tsx", "utf8");
const sitemap = readFileSync("src/app/sitemap.ts", "utf8");
const nextConfig = readFileSync("next.config.mjs", "utf8");

type Locale = "de" | "en";
const LOCALES: Locale[] = ["de", "en"];
const text = (locale: Locale) => JSON.stringify(getAdvisorPageContent(locale));
/** Alles ausser dem einen Preissatz, der "kostenlos" sagen darf. */
const withoutPrice = (locale: Locale) => text(locale).split(JSON.stringify(FREE_NOW[locale]).slice(1, -1)).join("");

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  return typeof value;
}

test("the advisor page carries the same structure in de and en", () => {
  assert.deepEqual(shape(getAdvisorPageContent("de")), shape(getAdvisorPageContent("en")));
});

test("the advisor page names no score or ranking, makes no promises, and says 'free' only in the one price sentence", () => {
  for (const locale of LOCALES) {
    assert.doesNotMatch(withoutPrice(locale), /kompatibel|compatib|score|punkte|prozent|percent|ranking|rangliste|rangfolge|passt zu|ampel/i, locale);
    assert.doesNotMatch(withoutPrice(locale), /kostenlos|free of charge|gratis|\d+\s*%|garantiert|guarantee|bleibt kostenlos|always free|preis|price list/i, locale);
    assert.ok(text(locale).includes(JSON.stringify(FREE_NOW[locale]).slice(1, -1)), `${locale}: the price sentence is on the page`);
  }
});

test("what Maria decided on 24.11.2026 is on the page: going solo works, access by code; who invites whom is told as built", () => {
  const de = getAdvisorPageContent("de").faq.items;
  assert.match(de[0].a, /allein/);
  // 28.12.2026 (mit Maria): "Einladungen in beide Richtungen" gab es im Tool nie. Die Seite sagt, was geht: Advisor laden
  // Teams ein. Erst wenn Teams Advisor von sich aus einladen koennen, darf das wieder auf die Seite.
  assert.match(de[1].a, /Du lädst die Teams ein/);
  assert.match(getAdvisorPageContent("de").faq.items[4].a, /Zugangscode/);
  const en = getAdvisorPageContent("en").faq.items;
  assert.match(en[0].a, /on your own/);
  assert.match(en[1].a, /You invite the teams/);
  assert.match(en[4].a, /access code/);
  for (const locale of LOCALES) {
    const text = JSON.stringify(getAdvisorPageContent(locale));
    assert.doesNotMatch(text, /beide Richtungen|both ways|Teams laden dich ein|Teams invite you|teams can invite you/i, locale);
  }
});

test("advisors only see what teams share: the page says so and keeps the shares separate", () => {
  for (const locale of LOCALES) {
    const shares = getAdvisorPageContent(locale).features.shares;
    assert.match(shares.text, locale === "de" ? /getrennte Freigaben/ : /separate shares/);
  }
});

test("every example is labelled as an example, the screen-reader labels say made up, and the page invents no voices", () => {
  for (const locale of LOCALES) {
    const f = getAdvisorPageContent(locale).features;
    for (const label of [f.team.example, f.program.example, f.shares.example]) assert.match(label, locale === "de" ? /^Beispiel/ : /^Example/, label);
    assert.match(f.team.windowLabel, locale === "de" ? /erfundenen/ : /made-up/);
  }
  for (const marker of ["f.team.example", "f.program.example", "f.shares.example"]) assert.ok(page.includes(`{${marker}}`), marker);
  assert.doesNotMatch(page, /Was andere sagen|Platzhalter|testimonial/i);
});

test("every call to action leads into the sign-in, the conversation by mail or the beta access box", () => {
  // Seit 28.12.2026: Programme sind die Hauptzielgruppe, deshalb steht das Gespraech gleich oben neben "Als Advisor starten".
  assert.equal((page.match(/href="\/start"/g) ?? []).length >= 2, true);
  assert.equal((page.match(/href=\{talkHref\}/g) ?? []).length >= 2, true);
  assert.match(page, /id="zugang"/);
  assert.match(page, /getBetaAccessRequestHref\(\)/);
});

test("programs get a conversation offer by mail instead of a price", () => {
  assert.match(page, /mailto:\$\{BETA_ACCESS_REQUEST_EMAIL\}\?subject=/);
  assert.match(getAdvisorPageContent("de").talk.title, /Programm/);
});

test("the page lives at /fuer-programme, is in the sitemap, linked from the start page and every header and footer; the old address redirects", () => {
  // Seit 28.12.2026 /fuer-programme statt /fuer-advisor; die alte Adresse war oeffentlich und leitet dauerhaft weiter.
  assert.match(sitemap, /"\/fuer-programme"/);
  assert.match(nextConfig, /\{ source: "\/fuer-advisor", destination: "\/fuer-programme", permanent: true \}/);
  assert.ok(getHomepageContent("de").home.doors.items.some((door) => door.href === "/fuer-programme"));
  assert.match(homePage, /h\.doors\.items/);
  assert.ok(getSiteContent("de").nav.some((link) => link.href === "/fuer-programme"));
  assert.ok(getSiteContent("de").footer.some((col) => col.links.some((link) => link.href === "/fuer-programme")));
  assert.equal(getHomepageContent("de").net.advisor.moreHref, "/fuer-programme");
  assert.equal(getHomepageContent("en").net.advisor.moreHref, "/fuer-programme");
  assert.match(page, /alternates: \{ canonical: "\/fuer-programme" \}/);
  for (const locale of LOCALES) {
    assert.doesNotMatch(JSON.stringify(getSiteContent(locale)), /fuer-advisor/);
    assert.doesNotMatch(JSON.stringify(getHomepageContent(locale)), /fuer-advisor/);
  }
});

test("the page uses the shared public look, the shares stay separate cards, and the workshop series only shows with an open catalogue", () => {
  assert.match(page, /<SiteShell /);
  assert.doesNotMatch(page, /HomepageNav|landing\.module|FloatingStart/);
  for (const locale of LOCALES) {
    const cards = getAdvisorPageContent(locale).features.shares.cards;
    assert.equal(cards.length, 3);
    assert.deepEqual(cards.map((card) => card.shared), [true, true, false]);
  }
  assert.match(page, /\{catalog\.open \? \(\s*<Link href=\{`\$\{PUBLIC_BASE\}#programme`\}/);
  // Jedes kursive Satzende ist wirklich das Ende seines Satzes (sonst stuende der Akzent nicht da).
  for (const locale of LOCALES) {
    const c = getAdvisorPageContent(locale);
    for (const [title, accent] of [[c.features.title, c.features.accent], [c.features.team.title, c.features.team.accent], [c.features.program.title, c.features.program.accent], [c.features.shares.title, c.features.shares.accent], [c.steps.title, c.steps.accent], [c.faq.title, c.faq.accent]]) {
      assert.ok(title.endsWith(accent), `${locale}: ${title} / ${accent}`);
    }
  }
});
