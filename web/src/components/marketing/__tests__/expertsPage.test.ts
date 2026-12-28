import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getHomepageContent } from "@/data/homepage";
import { getExpertsPageContent } from "@/data/expertsPage";
import { getSiteContent } from "@/data/site";
import { EXPERT_PLEDGE_ITEMS } from "@/features/experts/pledge";
import { EXPERT_COMMISSION_PERCENT } from "@/features/experts/terms";
import { EXPERT_TOPICS, MAX_EXPERT_TOPICS } from "@/features/experts/topics";

const page = readFileSync("src/app/(marketing)/fuer-fachleute/page.tsx", "utf8");
const sitemap = readFileSync("src/app/sitemap.ts", "utf8");
const messages = (locale: string) => JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8")).offer;

type Locale = "de" | "en";
const LOCALES: Locale[] = ["de", "en"];

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  return typeof value;
}

test("the experts page carries the same structure in de and en", () => {
  assert.deepEqual(shape(getExpertsPageContent("de")), shape(getExpertsPageContent("en")));
});

test("topics and pledge are word for word what experts confirm in the tool", () => {
  // Die Zusage ist eine eigene Zustimmung im Tool; die Seite darf nichts anderes versprechen.
  const pledgeDe = messages("de").pledge.items;
  assert.deepEqual(getExpertsPageContent("de").pledge.items, EXPERT_PLEDGE_ITEMS.map((key) => pledgeDe[key]));
  for (const locale of LOCALES) {
    const topics = messages(locale).topics;
    assert.deepEqual(getExpertsPageContent(locale).topics.items, EXPERT_TOPICS.map((key) => topics[key]), locale);
  }
  assert.equal(MAX_EXPERT_TOPICS, 3);
  assert.match(getExpertsPageContent("de").topics.text, /bis zu drei/);
});

test("the commission comes from the expert terms, is public without 'provisional', and only after payment", () => {
  for (const locale of LOCALES) {
    const c = getExpertsPageContent(locale);
    const text = JSON.stringify(c);
    assert.ok(c.price.cards.some((card) => card.amount === `${EXPERT_COMMISSION_PERCENT} %`), locale);
    assert.doesNotMatch(text, /vorläufig|provisional|vorlaeufig/i, `${locale}: Maria, 28.12.2026: the rate is public`);
  }
  assert.match(getExpertsPageContent("de").price.example, new RegExp(`${(1000 * EXPERT_COMMISSION_PERCENT) / 100}\\s?€`));
  // Was die Bedingungen im Tool sagen: direkt mit dem Team, Provision erst nach Zahlung, bei Absage keine.
  const terms = messages("de").terms.items;
  assert.match(terms.broker, /direkt mit dem Team/);
  assert.match(terms.commission, /nachdem das Team bezahlt hat/);
  assert.match(getExpertsPageContent("de").price.cards[1].text, /nachdem das Team dich bezahlt hat/);
  assert.match(getExpertsPageContent("de").why.items[2].text, /direkt mit dem Team/);
});

test("the page promises only what the tool does: account needed, no team comparison by default, no paid ranking", () => {
  for (const locale of LOCALES) {
    const text = JSON.stringify(getExpertsPageContent(locale));
    assert.doesNotMatch(text, /ohne Konto|Konto brauchst du (dafür )?(noch )?nicht|without an account|no account needed/i, locale);
    assert.doesNotMatch(getExpertsPageContent(locale).profile.request.text, /Teamvergleich|team comparison/i, locale);
    assert.doesNotMatch(text, /Programme können dich|programs can request you/i, locale);
  }
  assert.match(page, /const APPLY_PATH = "\/advisor\/anbieten";/);
  assert.match(page, /\/start\?next=\$\{encodeURIComponent\(APPLY_PATH\)\}/);
  assert.match(page, /\/login\?next=\$\{encodeURIComponent\(APPLY_PATH\)\}/);
  assert.match(page, /getBetaAccessRequestHref\(\)/);
  assert.match(getExpertsPageContent("de").faq.items[1].a, /Nur angemeldete Mitglieder.*Suchmaschinen sehen es nicht/);
  assert.match(getExpertsPageContent("de").faq.items[3].a, /Coaching ja, Therapie nein/);
  assert.match(getExpertsPageContent("de").profile.example, /erfunden/);
  assert.ok(page.includes("{p.example}"));
});

test("the page uses the shared look, is in the sitemap, the header, the footer and the start page doors", () => {
  assert.match(page, /<SiteShell /);
  assert.match(page, /alternates: \{ canonical: "\/fuer-fachleute" \}/);
  assert.match(page, /faqLd\(c\.faq\.items\)/);
  assert.match(sitemap, /"\/fuer-fachleute"/);
  for (const locale of LOCALES) {
    assert.ok(getSiteContent(locale).nav.some((link) => link.href === "/fuer-fachleute"), locale);
    assert.ok(getSiteContent(locale).footer.some((col) => col.links.some((link) => link.href === "/fuer-fachleute")), locale);
    assert.ok(getHomepageContent(locale).home.doors.items.some((door) => door.href === "/fuer-fachleute"), locale);
    const c = getExpertsPageContent(locale);
    for (const [title, accent] of [[c.why.title, c.why.accent], [c.topics.title, c.topics.accent], [c.stages.title, c.stages.accent], [c.pledge.title, c.pledge.accent], [c.price.title, c.price.accent], [c.faq.title, c.faq.accent], [c.join.title, c.join.accent]]) {
      assert.ok(title.endsWith(accent), `${locale}: ${title} / ${accent}`);
    }
  }
});
