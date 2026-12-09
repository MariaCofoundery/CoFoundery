import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Stufen-Leiste Kurz · Je Thema · Ausführlich · Klären (07.12.2026, Variante A): zeigt, wie ausführlich man liest, und führt zu dem, was es
 * schon gibt. Auf Übersicht, ausführlichem Bericht und Klärblatt, jeweils mit "Du bist hier". Am Handy zwei Spalten, nichts abgeschnitten.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("vier Stufen mit festen Zielen, die aktuelle ist markiert", () => {
  const nav = code("src/features/teams/TeamDepthNav.tsx");
  for (const target of ["hrefs?.short ?? base,", "hrefs?.topic ?? `${base}/workstyle`", "hrefs?.full ?? `${base}/langbericht`", "hrefs?.clarify ?? `${base}/klaeren`"]) assert.ok(nav.includes(target), target);
  assert.match(nav, /aria-current=\{step\.key === current \? "page" : undefined\}/);
  assert.match(nav, /Du bist hier/);
  assert.match(nav, /Was ihr vor dem Gründen festlegt/);
});

test("steht auf Übersicht, ausführlichem Bericht und Klärblatt", () => {
  assert.match(code("src/app/(product)/teams/[teamId]/page.tsx"), /<TeamDepthNav teamId=\{team\.id\} current="short"/);
  assert.match(code("src/app/(product)/teams/[teamId]/langbericht/page.tsx"), /<TeamDepthNav teamId=\{teamId\} current="full"/);
  assert.match(code("src/app/(product)/teams/[teamId]/klaeren/page.tsx"), /<TeamDepthNav teamId=\{teamId\} current="clarify"/);
  const page = code("src/app/(product)/teams/[teamId]/page.tsx");
  assert.ok(page.indexOf("<TeamDepthNav") < page.indexOf("<TeamGlance"), "die Leiste steht über den Karten");
});

test("die versteckten Links unter den Karten sind weg, das Beispiel bleibt", () => {
  const glance = code("src/features/teams/TeamGlance.tsx");
  assert.doesNotMatch(glance, /\$\{base\}\/klaeren|\$\{base\}\/langbericht/);
  assert.match(glance, /\/align\/beispiel\/team/);
});

test("Handy: zwei Spalten, Text bricht nur notfalls, keine Silbentrennung, nicht im Druck", () => {
  const css = readFileSync("src/features/teams/teamDepthNav.css", "utf8");
  assert.match(css, /@media \(max-width: 760px\) \{ \.tdn \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \} \}/);
  assert.match(css, /overflow-wrap: break-word/);
  assert.doesNotMatch(css, /hyphens/);
  assert.doesNotMatch(css, /overflow-x|nowrap/, "kein Wischen, nichts abgeschnitten");
  assert.match(css, /@media print \{ \.tdn \{ display: none; \} \}/);
});
