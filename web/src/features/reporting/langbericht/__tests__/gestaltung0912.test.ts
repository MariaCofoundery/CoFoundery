import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { hoursGaps } from "@/features/reporting/langbericht/hoursGridModel";
import { exampleVenture } from "@/features/examples/exampleReport";

/**
 * Gestaltung des ausfuehrlichen Berichts (09.12.2026, Skizze https://claude.ai/artifact/SsBHMBCNXygtDxjfBVkyok): Kapitel 2 mit Aussage-Karten und
 * Kacheln, je Bereich Aussage und Frage neben den Linien, im Vorhaben ein Stundenbild und Karten. Gilt fuer Team und Begleitung (ein Bauteil).
 */
const read = (path: string) => readFileSync(path, "utf8");
const view = read("src/features/reporting/langbericht/TeamLangbericht.tsx");

test("Stundenbild: ein Gespraechsanlass nur, wo jemand mehr erwartet, als andere einbringen koennen - keine Rechnung, keine Summe", () => {
  const bands = ["bis 5", "6–10", "11–20", "21–30", "31–40", "41–50", "mehr als 50"];
  const gaps = hoursGaps({ bands, people: [
    { id: "n", name: "Nora", own: 3, expected: 3 },
    { id: "b", name: "Ben", own: 4, expected: 4 },
    { id: "c", name: "Carla", own: 2, expected: 3 },
  ] });
  assert.deepEqual(gaps, [
    { id: "n", name: "Nora", expected: 3, below: [{ name: "Carla", own: 2 }] },
    { id: "b", name: "Ben", expected: 4, below: [{ name: "Nora", own: 3 }, { name: "Carla", own: 2 }] },
  ]);
  // Gleicher Name, zwei Personen (Pruefung 09.12.2026): beide bleiben getrennt.
  assert.deepEqual(hoursGaps({ bands, people: [{ id: "x", name: "Founder", own: 1, expected: 4 }, { id: "y", name: "Founder", own: 2, expected: 2 }] }), [
    { id: "x", name: "Founder", expected: 4, below: [{ name: "Founder", own: 2 }] },
    { id: "y", name: "Founder", expected: 2, below: [{ name: "Founder", own: 1 }] },
  ]);
  // Wer nichts gewaehlt hat, wird nicht geraten.
  assert.deepEqual(hoursGaps({ bands, people: [{ id: "a", name: "A", own: null, expected: 6 }, { id: "b", name: "B", own: null, expected: null }] }), []);
  assert.deepEqual(hoursGaps({ bands, people: [{ id: "a", name: "A", own: 4, expected: 2 }, { id: "b", name: "B", own: 2, expected: 2 }] }), []);
});

test("Die Stufen kommen aus derselben Rechnung wie das Klärblatt - fuer das Beispielteam stehen sie da, in den sieben Stufen von C07", () => {
  const venture = exampleVenture("de");
  assert.ok(venture.hoursGrid, "Stundenbild im Beispiel");
  assert.equal(venture.hoursGrid!.bands.length, 7);
  assert.equal(venture.hoursGrid!.bands[0], "bis 5");
  for (const person of venture.hoursGrid!.people) {
    for (const value of [person.own, person.expected]) assert.ok(value === null || (Number.isInteger(value) && value >= 0 && value < 7), person.name);
  }
  assert.ok(exampleVenture("en").hoursGrid!.bands[0]!.length > 0);
});

test("Kapitel 2: Aussage-Karten in den Kapitelfarben, die sechs Kacheln, die Saetze zum Aufklappen", () => {
  const s2 = view.slice(view.indexOf('id="s2"'), view.indexOf("{/* 3 SECHS BEREICHE */}"));
  assert.match(s2, /<div className="lb-claims">/);
  for (const tone of ["lb-claim-v", "lb-claim-e", "lb-claim-r", "lb-claim-a", "lb-claim-i", "lb-claim-s"]) assert.ok(s2.includes(tone), tone);
  assert.match(s2, /<WorkstyleGlance[\s\S]*?columns=\{3\}/);
  assert.match(s2, /<details className="lb-more lb-glance-box" data-lbt-glance>/);
  assert.ok(s2.indexOf("<WorkstyleGlance") < s2.indexOf("data-lbt-glance"), "erst das Bild, dann die Saetze");
});

test("Kapitel 3: Aussage und Frage neben den Linien, Im Alltag und Vorschlag nebeneinander, Situationen zum Aufklappen", () => {
  const s3 = view.slice(view.indexOf("{/* 3 SECHS BEREICHE */}"), view.indexOf('id="s4"'));
  assert.ok(s3.indexOf('className="lbt-top"') < s3.indexOf('className="lb-scale"'));
  assert.ok(s3.indexOf('className="lbt-q"') < s3.indexOf('className="lb-scale"'), "die Frage steht oben, neben den Linien");
  assert.match(s3, /r\("Im Alltag", "In everyday work"\)/);
  assert.match(s3, /<details className="lb-more">/);
});

test("Vorhaben: Stundenbild vor den Karten, Karten mit zu klaeren/zum Besprechen; im Druck stehen zugeklappte Abschnitte offen", () => {
  const s5 = view.slice(view.indexOf('id="s5"'), view.indexOf("{/* 6 VEREINBARUNGEN */}"));
  assert.ok(s5.indexOf("<HoursGrid") > 0 && s5.indexOf("<HoursGrid") < s5.indexOf('className="lbq"'));
  assert.match(s5, /item\.kind === "clarify" \? r\("zu klären", "to clarify"\) : r\("zum Besprechen", "to talk about"\)/);
  assert.match(view, /<PrintOpenDetails selector="#team-langbericht" \/>/);
  assert.match(read("src/features/reporting/PrintOpenDetails.tsx"), /addEventListener\("beforeprint", before\)/);
  // Das Stundenbild bekommt beide Berichte: Team (Teamseite) und Begleitung (Programm).
  assert.match(read("src/app/(product)/teams/[teamId]/langbericht/page.tsx"), /hoursGrid: clarify\.hoursGrid/);
  assert.match(read("src/features/advisor/programLongReportData.ts"), /hoursGrid: clarify\.hoursGrid/);
});

test("Stundenbild „später“: Haupttaetigkeit aus C08, wer schon hauptberuflich dabei ist, hat dieselbe Stufe wie jetzt", () => {
  const grid = exampleVenture("de").hoursGrid!;
  for (const person of grid.people) {
    assert.ok(person.future === null || (Number.isInteger(person.future) && person.future >= 0 && person.future < 7), person.name);
    if (person.futureIsNow) assert.equal(person.future, person.own, person.name);
  }
});

test("Stundenbild „später“ mit Erwartung (C12): eigener Gespraechsanlass fuer spaeter, nur wo jemand mehr erwartet als andere spaeter einbringen", () => {
  const bands = ["bis 5", "6–10", "11–20", "21–30", "31–40", "41–50", "mehr als 50"];
  const grid = { bands, people: [
    { id: "n", name: "Nora", own: 3, expected: 3, future: 4, futureIsNow: false, futureExpected: 4 },
    { id: "b", name: "Ben", own: 4, expected: 4, future: 4, futureIsNow: true, futureExpected: 5 },
    { id: "c", name: "Carla", own: 2, expected: 3, future: 3, futureIsNow: false, futureExpected: null },
  ] };
  assert.deepEqual(hoursGaps(grid, "later"), [
    { id: "n", name: "Nora", expected: 4, below: [{ name: "Carla", own: 3 }] },
    { id: "b", name: "Ben", expected: 5, below: [{ name: "Nora", own: 4 }, { name: "Carla", own: 3 }] },
  ]);
  assert.equal(hoursGaps(grid).length, 2, "jetzt bleibt unveraendert");
  const view = read("src/features/reporting/langbericht/HoursGrid.tsx");
  assert.match(view, /row\(index, "fexp", r\("erwartet", "expects"\), person\.futureExpected \?\? null/);
  assert.match(read("src/features/modules/ventureBeta/clarifyModel.ts"), /"C12_"/);
});
