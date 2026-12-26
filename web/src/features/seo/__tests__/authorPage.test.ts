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
  assert.match(read("../../../app/blog/[slug]/page.tsx"), /isFounder \? <Link href=\{AUTHOR_PATH\}/);
  assert.match(read("../../../app/(marketing)/page.tsx"), /<Link href="\/maria-schulz" className=\{land\.more\}/);
});
