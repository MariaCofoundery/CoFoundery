import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/** Meine Antworten (03.12.2026): eigene Seite, nur das eigene aktuelle Profil, gut sichtbar verlinkt. */
const code = (path: string) =>
  readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("die Seite zeigt nur das eigene Profil, ohne Zahl, und ist nicht indexiert", () => {
  const page = code("src/app/me/profile/workstyle/antworten/page.tsx");
  assert.match(page, /getProductWorkstyle\(client, user\.id\)/);
  assert.match(page, /if \(!profile\) redirect\("\/me\/profile\/workstyle"\)/);
  assert.match(page, /<WorkstyleSignature [^>]*people=\{\[\{ id: user\.id/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.doesNotMatch(page, /percent|Prozent|score/i);
});

test("verlinkt von „Wie du arbeitest“ und von der Profilkarte", () => {
  assert.match(code("src/app/me/profile/workstyle/page.tsx"), /href="\/me\/profile\/workstyle\/antworten" data-my-answers/);
  assert.match(code("src/features/profile/ProfileCards.tsx"), /<Link href="\/me\/profile\/workstyle\/antworten" data-my-answers>/);
  for (const locale of ["de", "en"]) {
    const report = JSON.parse(readFileSync(`messages/${locale}/report.json`, "utf8")).workstyle;
    assert.ok(report.answersTitle && report.answersIntro && report.answersLink && report.answersBack && report.answersYou, locale);
    assert.ok(JSON.parse(readFileSync(`messages/${locale}/profile.json`, "utf8")).cards.work.answers, locale);
  }
});
