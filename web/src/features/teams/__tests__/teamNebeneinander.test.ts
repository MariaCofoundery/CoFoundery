import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * "Nebeneinander" auf der Teamseite (07.12.2026): dieselben Angaben wie die Karten, eine Spalte je Person (2 bis 4), in Wörtern.
 * Nur was die Person selbst fürs Team geteilt hat; keine Zahl, keine Wertung, nichts neu gerechnet.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Umschalter Karten | Nebeneinander: beide Ansichten sind da, die Karten bleiben die Voreinstellung", () => {
  const glance = code("src/features/teams/TeamGlance.tsx");
  assert.match(glance, /<GlanceViewSwitch/);
  assert.match(glance, /<TeamSideBySide data=\{data\.sideBySide\} locale=\{locale\} \/>/);
  for (const card of ["blick-zusammenspiel", "blick-faehigkeiten", "blick-vorhaben", "blick-werte", "blick-staerken", "blick-vereinbarungen"]) assert.match(glance, new RegExp(card));
  const sw = code("src/features/teams/GlanceViewSwitch.tsx");
  assert.match(sw, /useState<"cards" \| "side">\("cards"\)/);
  assert.match(sw, /role="tablist"/);
  assert.match(sw, /hidden=\{view !== "cards"\}/);
  assert.match(sw, /hidden=\{view !== "side"\}/);
});

test("Nebeneinander: eine Spalte je Person bis vier, Zustandswörter wie in den Karten, nichts Gerechnetes", () => {
  const sbs = code("src/features/teams/TeamSideBySide.tsx");
  assert.match(sbs, /pc-sbs-c\$\{index % 4\}/, "vier Personenfarben");
  assert.match(sbs, /noch nicht geteilt/);
  assert.match(sbs, /ähnlich/);
  assert.match(sbs, /etwas verschieden/);
  assert.match(sbs, /entgegengesetzt/);
  assert.doesNotMatch(sbs, /\d\s?%|score|Punkte|Rang|kompatibel|passt zusammen|Gesamtwert/i, "keine Wertung");
  assert.doesNotMatch(sbs, /Math\.|reduce\(|sort\(/, "nichts wird gerechnet oder sortiert");
  assert.match(sbs, /Das ist kein Vergleich nach besser oder schlechter/);
});

test("Daten: Mitglieder aus der Freigabeliste, Arbeitsstil nur wenn alle geteilt haben, jede Person nur mit dem Eigenen", () => {
  const data = code("src/features/teams/teamGlanceData.ts");
  assert.match(data, /values\.sharing\.slice\(0, 4\)/);
  assert.match(data, /roster\.every\(\(person\) => productPeople\.some\(\(p\) => p\.person_id === person\.id\)\)/);
  assert.match(data, /return entry\?\.shared \? entry\.values\.slice\(0, 5\) : null;/);
  assert.match(data, /tableWord\(area\.key, overviewMark\(/);
  const words = code("src/features/reporting/workstyle/areaWords.ts");
  assert.match(words, /export function tableWord/);
  assert.match(code("src/features/reporting/workstyle/WorkstyleGlance.tsx"), /import \{ describeMark as describe \} from "\.\/areaWords";/, "Spuren und Tabelle benutzen dieselben Wörter");
});

test("Handy: Tabelle wird zu Zeilen je Thema, ohne seitliches Scrollen", () => {
  const css = readFileSync("src/features/profile/profile-cards.css", "utf8");
  assert.match(css, /@media \(max-width: 700px\) \{[\s\S]*\.pc-sbs-p::before \{ content: attr\(data-l\)/);
  assert.match(code("src/features/teams/TeamSideBySide.tsx"), /data-l=\{person\.label\}/);
});
