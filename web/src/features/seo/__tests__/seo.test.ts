import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getAdvisorPageContent } from "@/data/advisorPage";
import { getHomepageContent } from "@/data/homepage";
import { buildLlmsTxt } from "@/features/seo/llmsTxt";
import { faqLd, FOUNDER_NAME, pageGraph, serializeJsonLd } from "@/features/seo/structuredData";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const O = "https://made2found.de";

test("Graph: Organisation, Gruenderin, Website - verbunden ueber feste @id", () => {
  const graph = pageGraph(O, "de") as { "@graph": Array<Record<string, unknown>> };
  assert.deepEqual(graph["@graph"].map((n) => n["@type"]), ["Organization", "Person", "WebSite"]);
  const [org, person] = graph["@graph"];
  assert.deepEqual(org.founder, { "@id": `${O}/#maria-schulz` });
  assert.equal(person.name, FOUNDER_NAME);
  assert.deepEqual(person.worksFor, { "@id": `${O}/#organization` });
});

test("FAQ-Daten sind genau die sichtbaren Fragen, leere fallen weg", () => {
  const items = getHomepageContent("de").faq.items;
  const ld = faqLd(items) as { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
  assert.equal(ld.mainEntity.length, items.length);
  assert.equal(ld.mainEntity[0].name, items[0].q);
  assert.equal(ld.mainEntity[0].acceptedAnswer.text, items[0].a);
  assert.equal(faqLd([{ q: " ", a: "x" }]), null);
  assert.ok(faqLd(getAdvisorPageContent("en").faq.items));
});

test("Nichts kann das Script-Element schliessen", () => {
  assert.ok(!serializeJsonLd({ a: "</script><script>alert(1)</script>" }).includes("</script"));
});

test("Kein Score und keine Erfolgsversprechen in den Daten", () => {
  const all = JSON.stringify(pageGraph(O, "de")) + JSON.stringify(pageGraph(O, "en")) + buildLlmsTxt({ origin: O, posts: [] });
  assert.doesNotMatch(all, /Kompatibilitätsscore|compatibility score|Erfolgswahrscheinlichkeit|success probability|founder.?fit/i);
  assert.doesNotMatch(all, /\d+\s?%/);
});

test("llms.txt: Kern, Seiten, Blog nur mit oeffentlichen Beitraegen", () => {
  const txt = buildLlmsTxt({ origin: O, posts: [{ slug: "erst-reden", title: "Erst reden", excerpt: "Warum  das Gespräch\nzuerst kommt.", language: "de" }] });
  assert.match(txt, /^# Made2Found\n\n> /);
  assert.match(txt, /Ohne Score, ohne Typen/);
  assert.match(txt, /\[Erst reden\]\(https:\/\/made2found\.de\/blog\/erst-reden\): Warum das Gespräch zuerst kommt\./);
  assert.match(txt, /\(https:\/\/made2found\.de\/kodex\)/);
  // Geschlossene Bereiche und noch nicht Veroeffentlichtes nicht.
  assert.doesNotMatch(txt, /\/connect\/|\/admin|\/advisor\/|\/unterstuetzung|\/fachleute|Workshop/);
  assert.doesNotMatch(buildLlmsTxt({ origin: O, posts: [] }), /## Blog/);
});

test("Seiten binden die Daten ein, Blog nennt Herausgeber und Autorin", () => {
  // Seit 27.12.2026 stehen die Fragen auf /fuer-gruendende; die Startseite bindet nur noch Organisation und Website ein.
  assert.match(read("../../../app/(marketing)/page.tsx"), /<JsonLd data=\{pageGraph\(getPublicAppOrigin\(\), locale\)\} \/>/);
  for (const page of ["../../../app/(marketing)/fuer-gruendende/page.tsx", "../../../app/(marketing)/fuer-programme/page.tsx", "../../../app/(marketing)/netzwerk/page.tsx"]) {
    assert.match(read(page), /<JsonLd data=\{pageGraph\(getPublicAppOrigin\(\), locale, \[faqLd\(c\.faq\.items\)\]\)\} \/>/, page);
  }
  const blog = read("../../../app/blog/[slug]/page.tsx");
  assert.match(blog, /publisher: \{ "@id": orgId\(origin\)/);
  assert.match(blog, /founderId\(origin\)/);
  assert.match(read("../../../app/sitemap.ts"), /"\/kodex"/);
  assert.match(read("../../../app/sitemap.ts"), /"\/fuer-gruendende"/);
  // Seit 28.12.2026 heisst die Seite fuer Programme /fuer-programme; die alte Adresse leitet dauerhaft weiter.
  assert.match(read("../../../app/sitemap.ts"), /"\/fuer-programme"/);
  assert.doesNotMatch(read("../../../app/sitemap.ts"), /fuer-advisor/);
  assert.match(read("../../../../next.config.mjs"), /\{ source: "\/fuer-advisor", destination: "\/fuer-programme", permanent: true \}/);
  assert.match(read("../../../app/llms.txt/route.ts"), /listPublishedBlogPosts\(null\)/);
});
