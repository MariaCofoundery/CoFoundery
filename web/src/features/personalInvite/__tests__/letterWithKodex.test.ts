import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
const json = (path: string) => JSON.parse(source(path));

// Brief und Kodex auf einer Seite (25.12.2026 mit Maria): seit der Kartenreise (14.11.2026) sahen neue Konten Marias
// Brief nicht mehr, und der Brief hatte eigene Umgangsregeln neben dem Kodex.

test("der Kodex-Schritt beginnt mit Marias Briefanfang, darunter der Kodex, dann ein Knopf", () => {
  const step = source("src/features/personalInvite/KodexStep.tsx");
  const letter = step.indexOf("<WelcomeLetterOpening />");
  const kodex = step.indexOf("<KodexList compact />");
  const button = step.indexOf('type="submit"');
  assert.ok(letter > 0 && kodex > letter && button > kodex, "Brief, Kodex, Knopf");
  assert.equal((step.match(/type="submit"/g) ?? []).length, 1, "ein Klick, kein zweiter Schritt fuer den Brief");
  assert.equal((step.match(/<h1/g) ?? []).length, 0, "die Seitenueberschrift ist der Gruss im Brief");
});

test("der Briefanfang zeigt zwei Absaetze, der Rest samt Gruss klappt auf - der Text bleibt Wort fuer Wort", () => {
  const letter = source("src/features/profile/WelcomeLetter.tsx");
  const opening = letter.slice(letter.indexOf("export async function WelcomeLetterOpening"), letter.indexOf("export async function WelcomeLetter("));
  assert.match(letter, /const OPENING_VISIBLE = 2;/);
  assert.match(opening, /STORY\.slice\(0, OPENING_VISIBLE\)/);
  assert.match(opening, /<details[\s\S]*STORY\.slice\(OPENING_VISIBLE\)[\s\S]*t\("signoff"\)[\s\S]*<\/details>/);
  assert.match(opening, /<h1/);
  assert.match(letter, /const STORY = \["story1", "story2", "story3", "story4", "story5", "story6", "story7"\] as const;/);
});

test("im ganzen Brief (Postfach, einmalige Einblendung) steht der Kodex statt eigener Regeln", () => {
  const letter = source("src/features/profile/WelcomeLetter.tsx");
  const full = letter.slice(letter.indexOf("export async function WelcomeLetter("));
  assert.match(full, /<KodexList compact \/>/);
  assert.match(full, /href="\/kodex"/);
  assert.doesNotMatch(letter, /VALUES|values\./);
  for (const locale of ["de", "en"]) {
    const copy = json(`messages/${locale}/profile.json`).welcomeLetter;
    assert.equal(copy.values, undefined, locale);
    for (const key of ["readMore", "readLess", "kodexIntro", "kodexLink", "valuesTitle"]) assert.ok(copy[key], `${locale}.${key}`);
  }
});
