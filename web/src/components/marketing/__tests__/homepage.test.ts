import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { getHomepageContent, HOMEPAGE_ALLOWED_CLAIMS } from "@/data/homepage";
import { getSiteContent, visibleLinks } from "@/data/site";

// Startseite und /fuer-gruendende im Erscheinungsbild "Signature" (27.12.2026), plus der gemeinsame Rahmen.
const page = readFileSync("src/app/(marketing)/page.tsx", "utf8");
const founders = readFileSync("src/app/(marketing)/fuer-gruendende/page.tsx", "utf8");
const shell = readFileSync("src/components/site/SiteShell.tsx", "utf8");
const nav = readFileSync("src/components/site/SiteNav.tsx", "utf8");
const sky = readFileSync("src/components/site/SiteSky.tsx", "utf8");
const effects = readFileSync("src/components/site/SiteEffects.tsx", "utf8");
const journey = readFileSync("src/components/site/SiteJourney.tsx", "utf8");
const css = readFileSync("src/components/site/site.module.css", "utf8");
const fonts = readFileSync("src/components/site/siteFonts.ts", "utf8");

type Locale = "de" | "en";
const LOCALES: Locale[] = ["de", "en"];

function allText(locale: Locale) {
  return JSON.stringify(getHomepageContent(locale)) + JSON.stringify(getSiteContent(locale));
}
/** Der gesamte Text, ohne die wenigen Saetze, in denen Scores oder der Preis ausdruecklich genannt werden duerfen. */
function textWithoutAllowedClaims(locale: Locale) {
  return HOMEPAGE_ALLOWED_CLAIMS[locale].reduce((text, claim) => text.split(JSON.stringify(claim).slice(1, -1)).join(""), allText(locale));
}

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  return typeof value;
}

test("de and en carry exactly the same structure, down to the list lengths", () => {
  assert.deepEqual(shape(getHomepageContent("de")), shape(getHomepageContent("en")));
  assert.deepEqual(shape(getSiteContent("de")), shape(getSiteContent("en")));
});

test("the public pages name no score, ranking or compatibility verdict, except where they deny them", () => {
  for (const locale of LOCALES) {
    assert.doesNotMatch(textWithoutAllowedClaims(locale), /kompatibel|compatib|score|punkte|prozent|percent|ranking|rangliste|rangfolge|passt zu|traffic light|ampel/i, locale);
  }
});

test("the few sentences that mention a score or the price are exactly the allowed ones, and say no", () => {
  for (const locale of LOCALES) {
    const [noScore, findNote, price] = HOMEPAGE_ALLOWED_CLAIMS[locale];
    for (const claim of HOMEPAGE_ALLOWED_CLAIMS[locale]) assert.ok(allText(locale).includes(JSON.stringify(claim).slice(1, -1)), `${locale}: ${claim} is in the content`);
    assert.match(noScore, locale === "de" ? /^Nein\./ : /^No\./);
    assert.match(findNote, locale === "de" ? /keine Rangfolge .* keinen Score/ : /no ranking .* no score/);
    // "Im Moment kostenlos" ist eine Angabe von Maria, bewusst befristet formuliert.
    assert.match(price, locale === "de" ? /^Im Moment ist .* kostenlos\.$/ : /^Right now, .* is free\.$/);
  }
  // Der Preis kommt auf /fuer-gruendende aus FREE_NOW, nicht als eigener Satz.
  assert.match(founders, /FREE_NOW\[/);
});

test("the public pages make no unproven promises or numbers", () => {
  for (const locale of LOCALES) {
    assert.doesNotMatch(textWithoutAllowedClaims(locale), /kostenlos|free of charge|gratis|\d+\s*%|garantiert|guarantee|bleibt kostenlos|always free/i, locale);
  }
});

test("every example is labelled as an example, and the screen-reader labels say the data is made up", () => {
  for (const locale of LOCALES) {
    const c = getHomepageContent(locale);
    const madeUp = locale === "de" ? /erfundenen/ : /made-up/;
    const example = locale === "de" ? /^Beispiel/ : /^Example/;
    assert.match(c.overview.find.windowLabel, madeUp);
    assert.match(c.home.tool.windowLabel, madeUp);
    for (const label of [c.home.tool.note, c.founders.findExample, c.founders.alignExample, c.founders.connectExample]) {
      assert.match(label, example, label);
      assert.match(label, madeUp, label);
    }
  }
  assert.match(page, /\{h\.tool\.note\}/);
  for (const key of ["findExample", "alignExample", "connectExample"]) assert.match(founders, new RegExp(`\\{f\\.${key}\\}`));
});

test("no invented voices: Maria's quote is her own sentence from her page, no testimonial block", () => {
  for (const file of [page, founders]) assert.doesNotMatch(file, /Was andere sagen|Platzhalter|testimonial/i);
  assert.match(page, /getAuthorPageContent\(locale\)\.story\.quote/);
  assert.ok(existsSync("public/brand/maria.jpg"));
  assert.match(page, /src="\/brand\/maria\.jpg"/);
});

test("every call to action leads into the sign-in, and the closed beta stays visible", () => {
  for (const file of [page, founders]) {
    assert.equal((file.match(/href="\/start"/g) ?? []).length >= 2, true);
    assert.match(file, /href="\/login"/);
    assert.match(file, /getBetaAccessRequestHref\(\)/);
    assert.match(file, /id="zugang"/);
    assert.match(file, /BETA_ACCESS_REQUEST_EMAIL/);
  }
  assert.match(nav, /href="\/start"/);
  assert.match(nav, /href="\/login"/);
});

test("anchors that links point to exist", () => {
  assert.match(page, /href="#so"/);
  assert.match(page, /id="so"/);
  assert.match(founders, /href="#bereiche"/);
  assert.match(founders, /id="bereiche"/);
});

test("homepage sections keep their order: stage, journey, Maria's sentence, tool, doors, Maria, workshops, closing", () => {
  const ids = ["hero-title", "id=\"so\"", "why-title", "band-title", "tool-title", "doors-title", "h.maria.label", "ws-title", "closing-title"];
  const order = ids.map((id) => page.indexOf(id));
  assert.ok(order.every((index) => index > 0), "every section is on the page");
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test("/fuer-gruendende keeps its order and carries the details that left the homepage", () => {
  const ids = ["hero-title", "areas-title", "setup-title", "connect-title", "faq-title", "closing-title"];
  const order = ids.map((id) => founders.indexOf(`"${id}"`));
  assert.ok(order.every((index) => index > 0), "every section id is on the page");
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.match(founders, /c\.setup\.topics/);
  assert.match(founders, /c\.outcomes\.items/);
  assert.match(founders, /c\.faq\.items/);
  // Die Fragen stehen als strukturierte Daten genau dort, wo sie sichtbar sind.
  assert.match(founders, /faqLd\(c\.faq\.items\)/);
  assert.doesNotMatch(page, /faqLd/);
  assert.match(founders, /alternates: \{ canonical: "\/fuer-gruendende" \}/);
});

test("the journey has four chapters, one rail button each, and a two-line headline", () => {
  for (const locale of LOCALES) {
    const c = getHomepageContent(locale);
    assert.equal(c.home.chapters.length, 4);
    assert.deepEqual(c.home.chapters.map((chapter) => chapter.label), ["Find", "Align", "Founder Setup", "Connect"]);
    assert.equal(c.journey.headline.length, 2);
  }
  assert.match(journey, /data-journey/);
  assert.match(sky, /\[data-journey\]/);
});

test("workshops only appear once the team has opened the workshop page", () => {
  assert.match(page, /catalog\.open \? catalog\.offers/);
  assert.match(page, /workshops\.length > 0 &&/);
  assert.match(page, /catalog\.open \|\| !door\.workshops/);
  assert.match(shell, /visibleLinks\(c\.nav, catalog\.open\)/);
  for (const locale of LOCALES) {
    const c = getSiteContent(locale);
    assert.equal(visibleLinks(c.nav, false).some((link) => link.href.startsWith("/psychologie-des-gruendens")), false);
    assert.equal(visibleLinks(c.nav, true).some((link) => link.href.startsWith("/psychologie-des-gruendens")), true);
    assert.equal(c.footer.flatMap((col) => visibleLinks(col.links, false)).some((link) => link.workshops), false);
  }
});

test("less motion: nothing moves in time and the page stays complete", () => {
  for (const file of [sky, effects, journey]) assert.match(file, /prefers-reduced-motion: reduce/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.site \[data-pending\] \{ opacity: 1; transform: none; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.quote \[data-w\] \{ opacity: 1; \}/);
});

test("the sky only draws while a stage is in view and cleans up after itself", () => {
  assert.match(sky, /IntersectionObserver/);
  assert.match(sky, /cancelAnimationFrame/);
  assert.match(sky, /removeEventListener\("scroll"/);
  assert.match(sky, /io\.disconnect\(\)/);
  assert.match(effects, /removeEventListener/);
  assert.match(journey, /removeEventListener\("scroll"/);
});

test("scroll effects never hide what is visible on load", () => {
  assert.match(effects, /getBoundingClientRect\(\)\.top >= vh \* 0\.9/);
  // Versteckt wird nur ueber data-pending, das die Effekte selbst setzen und beim Aufraeumen wieder entfernen.
  assert.match(css, /\.site \[data-pending\] \{ opacity: 0;/);
  assert.doesNotMatch(css, /\.site \[data-r\] \{[^}]*opacity: 0/);
  assert.match(effects, /removeAttribute\("data-pending"\)/);
});

test("the questions use native disclosure elements", () => {
  assert.match(founders, /<details key=\{item\.q\}><summary>\{item\.q\}<\/summary>/);
});

test("fonts are served from the app, no font service at runtime", () => {
  assert.match(fonts, /next\/font\/local/);
  assert.ok(existsSync("src/app/fonts/instrument-serif-latin-400-normal.woff2"));
  assert.ok(existsSync("src/app/fonts/instrument-serif-latin-400-italic.woff2"));
  assert.ok(existsSync("src/app/fonts/instrument-serif-OFL.txt"));
  for (const file of [css, shell, page, founders]) assert.doesNotMatch(file, /fonts\.googleapis|fonts\.gstatic/);
});

test("the first screen: headline, one sentence, two buttons, a short label and the no-grades line (Signature, 27.12.2026)", () => {
  // Am 25.11.2026 hatte Maria Label und Beruhigungszeile als "typisches KI-Design" gestrichen. Im Signature-Entwurf,
  // den sie am 27.12.2026 abgenommen hat ("genau so"), stehen beide wieder, kurz und ruhig gesetzt.
  for (const locale of LOCALES) {
    const h = getHomepageContent(locale).home;
    assert.ok(h.lede.length < 40, `${locale}: the label stays short`);
    assert.match(h.trust, locale === "de" ? /Keine Noten, keine Typen/ : /No grades, no types/);
  }
  assert.doesNotMatch(allText("de"), /Dauert ein paar Minuten\. Deine Antworten/);
  assert.match(allText("de"), /Erst einmal nur du\./, "the privacy statement is still in the questions");
});

test("Maria's sentence is back on the homepage in her wording (24.11.2026, back by her wish 27.12.2026)", () => {
  assert.deepEqual(getHomepageContent("de").bridge.lines, ["Das Gute verstärken.", "Herausforderndes angehen."]);
  assert.equal(getHomepageContent("de").bridge.paragraphs.length, 3);
  assert.equal(getHomepageContent("en").bridge.paragraphs.length, 3);
  assert.match(page, /c\.bridge\.lines\[0\]/);
  assert.match(page, /c\.bridge\.lines\[1\]/);
  assert.match(page, /c\.bridge\.paragraphs\.map/);
});

test("the aurora shows through every dark part of the page, light parts carry a quiet mist", () => {
  assert.match(css, /\.dk \{ background: rgba\(/);
  assert.match(css, /\.dk2 \{[^}]*rgba\(6, 5, 26, \.5\)/);
  assert.match(css, /\.footer \{ background: rgba\(/);
  assert.match(css, /\.lt::before/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.lt::before, \.lt::after[^{]*\{ animation: none; \}/);
  assert.match(sky, /main > section:not\(\[data-light\]\)/);
});

test("the sentences glide in one after another while scrolling, and stand still with less motion", () => {
  const scroller = readFileSync("src/components/site/QuoteScroller.tsx", "utf8");
  assert.deepEqual(getHomepageContent("de").home.band.items, ["„Alle nicken. Eine Person schreibt mir danach.“", "„Ich dachte, du machst das gern.“", "„Der Anruf, den ich seit drei Wochen aufschiebe.“", "„Der Launch ist vorbei. Warum bin ich so leer?“"]);
  assert.equal(getHomepageContent("en").home.band.items.length, 4);
  assert.match(page, /<QuoteScroller id="band-title" label=\{h\.band\.label\} items=\{h\.band\.items\} after=\{h\.band\.after\} \/>/);
  // Vom Scrollen getrieben, nicht von der Uhr: kein Endlosband mehr.
  assert.doesNotMatch(css, /@keyframes marquee/);
  assert.match(scroller, /prefers-reduced-motion: reduce/);
  assert.match(scroller, /removeEventListener\("scroll"/);
  assert.match(css, /\.quotesStill \.quotesStick \{ position: static;/);
});

test("the hero highlights its last sentence in the lilac-turquoise gradient, the setup heading says 'krachen' (Maria, 28.12.2026)", () => {
  assert.equal(getHomepageContent("de").home.subMark, "Redet darüber, solange es noch leicht ist.");
  assert.match(page, /<span className=\{s\.markText\}>\{h\.subMark\}<\/span>/);
  assert.match(css, /\.markText \{[^}]*linear-gradient/);
  assert.equal(getHomepageContent("de").founders.setupAccent, "bevor es krachen geht.");
  assert.doesNotMatch(JSON.stringify(getHomepageContent("de").founders), /teuer/);
});
