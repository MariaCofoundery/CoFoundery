import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getKnowledgePageContent } from "@/data/knowledgePage";
import { getSiteContent } from "@/data/site";

const page = readFileSync("src/app/(marketing)/wissen/page.tsx", "utf8");
const sitemap = readFileSync("src/app/sitemap.ts", "utf8");
const action = readFileSync("src/features/newsletter/publicNewsletterActions.ts", "utf8");

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  return typeof value;
}

test("the knowledge page carries the same structure in de and en", () => {
  assert.deepEqual(shape(getKnowledgePageContent("de")), shape(getKnowledgePageContent("en")));
});

test("the blog part shows real published posts in the page language, never made-up examples", () => {
  assert.match(page, /listPublishedBlogPosts\(language\)\)\.slice\(0, 3\)/);
  assert.match(page, /posts\.length \?/);
  assert.match(page, /\{c\.blog\.empty\}/);
  assert.doesNotMatch(page, /Beispielbeitr|Warum sich 50\/50/);
  // Der Podcast ist noch nicht da: die Seite verspricht keine Folgen.
  for (const locale of ["de", "en"]) assert.match(getKnowledgePageContent(locale).podcast.soon, /im Entstehen|in the making/);
  assert.doesNotMatch(JSON.stringify(getKnowledgePageContent("de").newsletter), /Podcast-Folge/);
});

test("the newsletter signup is the blog's: no account, hidden field, confirmation mail, back to /wissen only", () => {
  assert.match(page, /<form action=\{subscribePublicNewsletterAction\}/);
  assert.match(page, /name="return_to" value="\/wissen"/);
  assert.match(page, /name="website" tabIndex=\{-1\}/);
  assert.match(page, /type="email" name="email" required/);
  assert.match(page, /copy\.newsletterNote/);
  assert.match(action, /returnTo === "\/wissen"/);
  assert.match(action, /\^\\\/blog/);
});

test("the page uses the shared look, is in the sitemap, the header and the footer", () => {
  assert.match(page, /<SiteShell /);
  assert.match(page, /alternates: \{ canonical: "\/wissen" \}/);
  assert.match(sitemap, /"\/wissen"/);
  for (const locale of ["de", "en"]) {
    assert.ok(getSiteContent(locale).nav.some((link) => link.href === "/wissen"), locale);
    assert.ok(getSiteContent(locale).footer.some((col) => col.links.some((link) => link.href === "/wissen#newsletter")), locale);
    const c = getKnowledgePageContent(locale);
    for (const [title, accent] of [[c.blog.title, c.blog.accent], [c.podcast.title, c.podcast.accent], [c.newsletter.title, c.newsletter.accent]]) {
      assert.ok(title.endsWith(accent), `${locale}: ${title} / ${accent}`);
    }
  }
});
