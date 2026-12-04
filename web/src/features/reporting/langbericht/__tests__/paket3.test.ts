import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { componentRows, type CapabilityPerson } from "@/features/reporting/workstyle/componentsModel";
import type { CapabilityArea } from "@/features/capability/capabilityTypes";
import { componentSituation, ownershipLines, someMissing, sourcingKinds } from "@/features/reporting/langbericht/componentCopy";

/**
 * Paket 3 der ausfuehrlichen Berichte (04.12.2026): „Wer was übernimmt (Komponenten)“. Die Wege stehen einmal oben statt in
 * jeder Zeile, jede Zeile sagt die Lage mit Namen, oben steht, wer was verantworten möchte. Die Regeln dahinter bleiben.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
type Wish = "own" | "contribute" | "grow_into" | "prefer_other" | "prefer_external" | "unclear" | null;

function team(sourcing: "internal_only" | "component" | "depends", wishes: (Wish | undefined)[]) {
  const area: CapabilityArea = { area_id: "a1", family_id: "f1", sort_order: 1, sourcing };
  const people = wishes.map((wish, i) => ({
    person_id: `p${i}`,
    name: ["Ben", "Nora", "Carla", "Dana"][i],
    capabilities: wish === undefined ? [] : [{ id: `e${i}`, area_id: "a1", application_level: 3, ownership_wish: wish, evidence: [] }],
  })) as unknown as CapabilityPerson[];
  return componentRows(people, [area])[0];
}

test("Lage je Zeile: abgenommene Sätze mit Namen, mit „das“", () => {
  assert.equal(componentSituation(team("depends", ["own", "contribute"]), "de"), "Ben möchte das verantworten.");
  assert.equal(componentSituation(team("depends", ["own", "own"]), "de"), "Ben und Nora möchten das beide verantworten. Sprecht ab, wer was übernimmt.");
  assert.equal(componentSituation(team("depends", ["own", "own", "own"]), "de"), "Ben, Nora und Carla möchten das alle drei verantworten. Sprecht ab, wer was übernimmt.");
  assert.equal(componentSituation(team("internal_only", ["own", "contribute"]), "de"), "Nur Ben möchte das verantworten. Klärt, wer einspringt, wenn Ben mal ausfällt.");
  assert.equal(componentSituation(team("internal_only", ["contribute", "prefer_other"]), "de"), "Bisher möchte das niemand verantworten.");
  // Seit 04.12.2026 steht „nicht alle haben … angegeben“ einmal unter der Tabelle, nicht in jeder Zeile.
  assert.equal(componentSituation(team("internal_only", ["contribute", undefined]), "de"), "Bisher möchte das niemand verantworten.");
  assert.equal(someMissing([team("internal_only", ["contribute", undefined])]), true);
  assert.equal(someMissing([team("internal_only", ["contribute", "unclear"])]), false, "„noch offen“ ist eine Angabe");
  assert.equal(componentSituation(team("component", ["contribute", "prefer_external"]), "de"), "Bisher möchte das niemand verantworten. Nora würde den Bereich lieber extern vergeben.");
  assert.equal(componentSituation(team("depends", ["own", "grow_into"]), "de"), "Ben möchte das verantworten. Nora möchte hineinwachsen.");
});

test("Begleitung: dritte Person, Rat an das Team", () => {
  assert.equal(componentSituation(team("depends", ["own", "own"]), "de", "staff"), "Ben und Nora möchten das beide verantworten. Das Team sollte absprechen, wer was übernimmt.");
  assert.equal(componentSituation(team("internal_only", ["own", "contribute"]), "de", "staff"), "Nur Ben möchte das verantworten. Das Team sollte klären, wer einspringt, wenn Ben mal ausfällt.");
  for (const kind of sourcingKinds("de", "staff")) assert.doesNotMatch(kind.meaning, /\b(ihr|euch|euer)\b/i);
});

test("Englisch: jeder Fall hat einen Satz ohne deutsche Wörter", () => {
  const cases: [Parameters<typeof team>[0], (Wish | undefined)[]][] = [
    ["depends", ["own", "contribute"]], ["depends", ["own", "own"]], ["internal_only", ["own", "contribute"]],
    ["internal_only", ["contribute", "prefer_other"]], ["internal_only", ["contribute", undefined]], ["component", ["contribute", "prefer_external"]], ["depends", ["own", "grow_into"]],
  ];
  for (const [sourcing, wishes] of cases) {
    for (const audience of ["team", "staff"] as const) {
      const line = componentSituation(team(sourcing, wishes), "en", audience);
      assert.ok(line.length > 10);
      assert.doesNotMatch(line, /möchte|niemand|Bisher|verantworten|ä|ö|ü/, line);
    }
  }
  for (const kind of sourcingKinds("en")) assert.doesNotMatch(kind.meaning + kind.ways.join(" "), /ä|ö|ü|ß/);
});

test("Wer was verantworten möchte: eine Zeile je Person, doppelte Bereiche einmal extra, ab fünf Bereichen gekürzt", () => {
  const areas: CapabilityArea[] = Array.from({ length: 6 }, (_, i) => ({ area_id: `a${i}`, family_id: "f", sort_order: i, sourcing: "depends" }));
  const people = [
    { person_id: "p0", name: "Ben", capabilities: areas.map((a) => ({ id: `b${a.area_id}`, area_id: a.area_id, application_level: 3, ownership_wish: "own", evidence: [] })) },
    { person_id: "p1", name: "Nora", capabilities: [{ id: "n0", area_id: "a0", application_level: 2, ownership_wish: "own", evidence: [] }] },
    { person_id: "p2", name: "Carla", capabilities: [{ id: "c0", area_id: "a1", application_level: 2, ownership_wish: "contribute", evidence: [] }] },
  ] as unknown as CapabilityPerson[];
  const rows = componentRows(people, areas);
  const own = ownershipLines(rows, (id) => id.toUpperCase(), "de");
  assert.deepEqual(own.people.map((p) => p.name), ["Ben", "Nora"], "wer nichts verantworten möchte, wird nicht genannt");
  assert.equal(own.people[0].areas, "A0, A1, A2, A3 und zwei weitere");
  assert.deepEqual(own.shared, ["Für A0 möchten Ben und Nora beide Verantwortung übernehmen. Das lohnt ein Gespräch."]);
  assert.equal(own.none, null);
  const nobody = ownershipLines(componentRows([people[2]], areas), (id) => id, "de");
  assert.equal(nobody.none, "Bisher hat niemand angegeben, einen Bereich verantworten zu wollen.");
});

test("Einbau: Wege einmal oben, nicht mehr je Zeile; keine Absicherungen; Hintergrund am Schluss; neuer Titel", () => {
  const table = code("src/features/reporting/langbericht/ComponentTable.tsx");
  assert.doesNotMatch(table, /waysFor|lbc-ways|Vorschläge zum Besprechen, keine Empfehlung/);
  assert.doesNotMatch(table, /redaktionelle Einschätzung|kein Messwert|ohne Gesamtnote|Erfolgsrezept|das heißt nicht, dass etwas fehlt|Das heißt nicht, dass etwas fehlt/);
  assert.doesNotMatch(table, /\d+\s*%|Score|Note\b|Ampel/);
  assert.match(table, /componentSituation\(row, locale, audience\)/);
  assert.match(table, /Nicht alle haben zu jedem Bereich etwas angegeben\./);
  assert.ok(table.indexOf("data-lbc-own") < table.indexOf("data-lbc-kinds"), "erst wer was möchte, dann die drei Arten");
  assert.ok(table.indexOf("data-lbc-kinds") < table.indexOf('className="lbc-matrix"'), "die Wege stehen vor der Tabelle");
  assert.ok(table.indexOf('className="lbc-matrix"') < table.indexOf("data-lbc-background"), "der Hintergrund steht am Schluss");
  const team = code("src/features/reporting/langbericht/TeamLangbericht.tsx");
  assert.match(team, /\["s4", r\("Wer was übernimmt", "Who takes on what"\)/);
  assert.match(team, /\(\{r\("Komponenten", "Components"\)\}\)/);
  assert.doesNotMatch(code("src/features/reporting/langbericht/Langbericht.tsx"), /Euer Team als Komponenten/, "Begriffstreue im Ich-Bericht");
});
