import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getAuthorPageContent } from "@/data/authorPage";
import { buildLlmsTxt } from "@/features/seo/llmsTxt";
import { AUTHOR_PATH, founderLd } from "@/features/seo/structuredData";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const page = read("../../../app/(marketing)/maria-schulz/page.tsx");
const letter = JSON.parse(read("../../../../messages/de/profile.json")).welcomeLetter as Record<string, string>;

test("Die Geschichte ist Marias Brief, nicht umgeschrieben", () => {
  const de = getAuthorPageContent("de");
  assert.equal(de.story.paragraphs[0], letter.story1);
  assert.equal(de.story.paragraphs[1], letter.story2.replace(/<\/?em>/g, ""));
  assert.equal(de.story.paragraphs[2], letter.story4);
  assert.ok(letter.story3.includes(de.story.quote));
});

test("Beide Sprachen gleich gebaut, Kodex-Grenze steht drin", () => {
  const de = getAuthorPageContent("de");
  const en = getAuthorPageContent("en");
  for (const key of ["story", "work", "skills", "personal"] as const) {
    const a = de[key] as { paragraphs?: string[]; items?: string[] };
    const b = en[key] as { paragraphs?: string[]; items?: string[] };
    assert.equal((a.paragraphs ?? a.items)?.length, (b.paragraphs ?? b.items)?.length, key);
  }
  assert.match(de.work.boundary, /Coaching, keine Therapie/);
  assert.match(en.work.boundary, /Coaching, not therapy/);
  // Keine Punkte, keine Typen - auch nicht als Versprechen ueber Maria.
  assert.doesNotMatch(JSON.stringify([de, en]), /\d+\s?%|Score\b(?! )/);
});

test("Seite, Person und Verweise passen zusammen", () => {
  assert.equal(founderLd("https://made2found.de").url, `https://made2found.de${AUTHOR_PATH}`);
  assert.match(page, /"@type": "ProfilePage"/);
  assert.match(page, /mainEntity: \{ "@id": founderId\(origin\) \}/);
  assert.match(page, /alternates: \{ canonical: AUTHOR_PATH \}/);
  assert.match(read("../../../app/sitemap.ts"), /"\/maria-schulz"/);
  assert.match(buildLlmsTxt({ origin: "https://made2found.de", posts: [] }), /\(https:\/\/made2found\.de\/maria-schulz\)/);
  assert.match(read("../../../features/blog/BlogArticleView.tsx"), /founder \? <Link href=\{AUTHOR_PATH\}/);
  assert.match(read("../../../app/(marketing)/page.tsx"), /<Link href="\/maria-schulz" className=\{s\.link\}/);
});

test("Erscheinungsbild (28.12.2026): gemeinsamer Rahmen, Marias Saetze unveraendert, kursiv nur das Satzende", () => {
  assert.match(page, /<SiteShell /);
  assert.doesNotMatch(page, /HomepageNav|landing\.module|author\.module/);
  const de = getAuthorPageContent("de");
  // Die Ueberschriften sind dieselben wie vorher; "accent" markiert nur, was kursiv steht.
  assert.equal(de.hero.title, "Hi, ich bin Maria.");
  assert.equal(de.work.title, "Ernst nehmen, ohne bierernst zu werden.");
  for (const c of [de, getAuthorPageContent("en")]) {
    for (const block of [c.hero, c.story, c.work, c.skills, c.personal, c.podcast, c.closing]) {
      assert.ok(block.title.endsWith(block.accent), `${block.title} / ${block.accent}`);
    }
  }
  // Kodex-Grenze steht sichtbar auf der Seite, das Zitat wird Wort fuer Wort eingeblendet.
  assert.match(page, /boundaryParts\(c\.work\.boundary\)/);
  assert.match(page, /<blockquote className=\{s\.quote\} data-words><Words text=\{c\.story\.quote\} \/><\/blockquote>/);
});
