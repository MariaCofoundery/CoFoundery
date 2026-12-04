import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { REFLECTION } from "@/features/reporting/langbericht/copy";
import { AREAS } from "@/features/reporting/workstyle/model";

/**
 * Der Langbericht (Entwurf 28.11.2026): ein Buch aus Seiten, nur eigene Angaben, ohne Typ, Punktzahl oder Rangfolge.
 */
const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const REPORT = "src/features/reporting/langbericht/Langbericht.tsx";

test("Fragen zum Nachdenken: zwei je Bereich in beiden Sprachen, ohne Richtung vorauszusetzen und ohne Wertung", () => {
  for (const locale of ["de", "en"] as const) {
    for (const area of AREAS) {
      const questions = REFLECTION[locale][area.key];
      assert.equal(questions.length, 2, `${locale} ${area.key}`);
      for (const question of questions) {
        assert.ok(question.trim().endsWith("?"), `${locale} ${area.key}: ${question}`);
        assert.doesNotMatch(question, /solltest du unbedingt|du musst|richtig|falsch|schwäche|weakness|should always/i);
      }
    }
  }
  // Englisch ohne deutsche Wörter.
  const english = Object.values(REFLECTION.en).flat().join(" ");
  assert.doesNotMatch(english, /[äöüß]|\b(?:oder|noch|wird|nicht|und|du|dein)\b/);
});

test("Kapitel: Deckblatt, Kapitel mit Sprungmarken, Anhang, eine Seite je Arbeitsweise-Bereich", () => {
  const report = codeOnly(REPORT);
  // Seit Paket 4 (04.12.2026) ist „Für dein Team“ (s9) in „Nächste Schritte“ (s10) aufgegangen.
  for (const id of ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s10"]) assert.match(report, new RegExp(`id="${id}"`));
  assert.doesNotMatch(report, /id="s9"/);
  assert.match(report, /lb-cover/);
  // KI im Startup: nach Stufe sortiert, ausdrücklich als ungeprüfte Einschätzung.
  assert.match(report, /AI_LEVEL\[row\.areaId\]/);
  assert.match(report, /noch ohne Prüfung durch Fachleute/);
  assert.match(report, /narratives\.map\(\(\{ area, narrative \}, index\)/);
  assert.match(report, /REFLECTION\[locale === "en" \? "en" : "de"\]/);
  assert.match(report, /<WorkstyleScale/);
  // Keine Typologie, keine Zahl, keine Rangfolge: die Texte sagen es, und der Code rechnet nichts.
  // ("no ranking" im Text ist die Zusage selbst; verboten ist alles, was etwas bewertet oder zählt.)
  assert.doesNotMatch(report, /\bscore\b|percent|persönlichkeitstyp|personality type|traffic|\.sort\(/i);
  // Seit Paket 1 (04.12.2026) steht die Zusage genau einmal, im Kasten "Was er nicht ist".
  assert.match(report, /Kein Test mit richtig oder falsch, kein Typ, keine Note/);
  // Erfahrung ist kein Verantwortungswunsch - seit Paket 4 in Alltagssprache.
  assert.match(report, /Man kann etwas gut können und es trotzdem lieber abgeben/);
});

test("Seite: nur angemeldet, noindex, nur die eigenen Daten über das Lesemodell, Druck als Blatt je Seite", () => {
  const page = codeOnly("src/app/me/profile/langbericht/page.tsx");
  assert.match(page, /redirect\("\/login\?next=\/me\/profile\/langbericht"\)/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.match(page, /getProfileReadModel\(supabase, user\.id, locale\)/);
  assert.match(page, /getOwnValues\(supabase\)/);
  assert.match(page, /report-print-root/);
  const css = source("src/features/reporting/langbericht/langbericht.css");
  assert.match(css, /@page \{ size: A4/);
  assert.match(css, /break-after: page/);
  // Verlinkt von der Profilseite, Texte in beiden Sprachen.
  assert.match(codeOnly("src/app/me/profile/page.tsx"), /href="\/me\/profile\/langbericht"/);
  for (const locale of ["de", "en"]) assert.ok(JSON.parse(source(`messages/${locale}/profile.json`)).founderProfile.report.long);
});
