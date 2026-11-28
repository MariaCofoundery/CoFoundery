import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * "Dein Profil auf einen Blick" als Karten (Entwurf 28.11.2026, von Maria abgenommen).
 * Die Karten laden und rechnen nichts: sie zeigen, was die Profilseite schon hat. Keine Zahl, kein Gesamtwert, keine Ampel.
 */
const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const CARDS = "src/features/profile/ProfileCards.tsx";

test("Karten: jede Karte hat ihre Farbe und eine Überschrift, Aufklappen ist ein echtes details-Element", () => {
  const cards = codeOnly(CARDS);
  for (const id of ["karte-arbeit", "karte-staerken", "karte-faehigkeiten", "karte-vorhaben", "karte-antrieb", "karte-werte", "karte-hintergrund", "karte-kurzprofil"]) {
    assert.match(cards, new RegExp(`id="${id}" aria-labelledby="${id}-titel"`));
  }
  assert.match(cards, /<details className="pc-more">/);
  // Farbe nur am Rahmen, nie als Bewertung: kein Prozent, keine Punktzahl, keine Ampel, keine Rangfolge.
  assert.doesNotMatch(cards, /score|percent|%\s*[)}"']|rank|traffic|ampel/i);
});

test("Arbeitsweise-Karte: sechs beschriftete Linien mit Polen und Richtung als Wort, dieselbe Auswertung wie der Bericht", () => {
  const cards = codeOnly(CARDS);
  assert.match(cards, /<WorkstyleScale/);
  assert.match(cards, /individualNarratives\(workOk, locale\)/);
  const scale = codeOnly("src/features/profile/WorkstyleScale.tsx");
  assert.match(scale, /overviewMark\(profile, areaKey, locale\)/);
  assert.match(scale, /situationDots\(profile, areaKey, locale\)/);
  assert.match(scale, /pc-poles/);
  // Keine Lesehilfe-Zeile in der Karte: Pole und Richtung stehen an jeder Linie (Maria, 28.11.2026).
  assert.doesNotMatch(cards, /pc-legend|work\.legend/);
  assert.match(cards, /t\("work\.depends"\)/);
});

test("Die Karten sind in die Profilseite eingehängt, der ausführliche Bericht bleibt darunter", () => {
  const page = codeOnly("src/app/me/profile/page.tsx");
  assert.match(page, /cards=\{\s*<ProfileCards/);
  assert.ok(page.indexOf("<ProfileCards") < page.indexOf('id="bericht"') || page.indexOf("<ProfileCards") < page.search(/\{teil\(\s*"arbeitsweise"/));
  const overview = codeOnly("src/features/reporting/ProfileOverview.tsx");
  assert.match(overview, /props\.cards \? \(\s*props\.cards/);
  // Werte und Kurzprofil werden dafür geladen: nur die eigenen Zeilen.
  assert.match(page, /getOwnValues\(supabase\)/);
  assert.match(page, /getShortProfile\(supabase, user\.id\)/);
});

test("Texte: Deutsch und Englisch haben dieselben Schlüssel", () => {
  const keys = (value: unknown, prefix = ""): string[] =>
    value && typeof value === "object" ? Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) => keys(inner, `${prefix}${key}.`)) : [prefix];
  const de = JSON.parse(source("messages/de/profile.json")).cards;
  const en = JSON.parse(source("messages/en/profile.json")).cards;
  assert.deepEqual(keys(de).sort(), keys(en).sort());
});
