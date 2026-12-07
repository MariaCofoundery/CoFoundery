import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildTeamValuesReport, type TeamValueRow } from "@/features/values/valuesModel";

/**
 * Durchsicht des Align-Bereichs vom 30.11.2026, Paket 3 (docs/align-durchsicht-2026-11-30.md): Inhalte ergänzt, Darstellung angeglichen.
 */
const read = (path: string) => readFileSync(path, "utf8");

test("B2: Stärken-Karte zeigt auch den Antrieb, lässt Leere weg und sagt nie fälschlich „noch nichts geteilt“", () => {
  const data = read("src/features/teams/teamGlanceData.ts");
  assert.match(data, /drive: person\.direction\[0\]\?\.statement \?\? null/);
  assert.match(data, /\.filter\(\(person\) => person\.strengths\.length > 0 \|\| person\.drive !== null\)/);
  const glance = read("src/features/teams/TeamGlance.tsx");
  assert.doesNotMatch(glance, /noch nichts geteilt/);
  assert.match(glance, /staerken#freigabe/);
});

test("B3: der Team-Langbericht hat ein Werte-Kapitel - nur Geteiltes, Fragen nach festen Regeln, keine Plätze im Vergleich", () => {
  const report = read("src/features/reporting/langbericht/TeamLangbericht.tsx");
  assert.match(report, /id="s4v"/);
  assert.ok(report.indexOf('id="s4s"') < report.indexOf('id="s4v"') && report.indexOf('id="s4v"') < report.indexOf('id="s5"'), "Werte stehen zwischen Stärken und Vorhaben");
  // Kapitelnummern laufen ohne Sprung oder Doppel durch: seit 02.12.2026 aus der Liste der sichtbaren Kapitel (die Begleitung sieht nicht alle).
  const numbers = [...report.matchAll(/r\(["`]Kapitel (\d+)/g)].map((m) => Number(m[1]));
  assert.deepEqual(numbers, [1, 2, 3], "nur Kapitel 1 bis 3 (immer sichtbar) tragen eine feste Zahl im Text");
  const order = [...report.slice(report.indexOf("const allChapters"), report.indexOf("const chapters:")).matchAll(/\["(s[0-9a-z]+)",/g)].map((m) => m[1]);
  // Seit Paket 2 (04.12.2026) steht „Im Miteinander“ (s4e) zwischen Werten und Vorhaben.
  assert.deepEqual(order, ["s1", "s2", "s3", "s4", "s4s", "s4v", "s4e", "s5", "s6", "s7"]);
  assert.match(report, /const num = \(id: string\) => chapters\.findIndex\(\(\[chapter\]\) => chapter === id\) \+ 1;/);
  assert.doesNotMatch(report.slice(report.indexOf('id="s4v"'), report.indexOf('id="s5"')), /slot|Platz \{|score|%/);

  const rows: TeamValueRow[] = [
    { userId: "a", slot: 1, key: "ehrlichkeit", label: null, meaning: "früh sagen" },
    { userId: "b", slot: 3, key: "ehrlichkeit", label: null, meaning: null },
    { userId: "b", slot: 1, key: "tempo", label: null, meaning: null },
  ];
  const report2 = buildTeamValuesReport(
    { rows, sharing: [{ userId: "a", name: "Anna", shared: true, isSelf: true }, { userId: "b", name: "Ben", shared: true, isSelf: false }] },
    (key) => ({ ehrlichkeit: "Ehrlichkeit", tempo: "Tempo" } as Record<string, string>)[key] ?? key,
    { someone: "Jemand", questionShared: (v) => `S:${v}`, questionSingle: (v) => `E:${v}`, questionGeneral: "G" },
  );
  assert.deepEqual(report2.shared, ["Ehrlichkeit"]);
  assert.deepEqual(report2.questions, ["S:Ehrlichkeit", "E:Tempo", "G"]);
  assert.equal(report2.people.find((p) => p.name === "Ben")?.values[0]?.name, "Tempo", "eigene Reihenfolge der Person");
  assert.equal(report2.people.find((p) => p.isViewer)?.name, "Anna");
});

test("B4: die Beispielberichte haben keine leeren Kapitel bei Vorhaben und Vereinbarungen, und Anna ist in beiden dieselbe", async () => {
  const { exampleTeam, exampleOwn, exampleTeamStrengths, exampleOwnVentureRows, exampleTeamValues } = await import("@/features/examples/exampleReport");
  assert.ok(exampleTeam("de").setup.length >= 2);
  assert.ok(exampleOwnVentureRows().length > 0);
  assert.ok(exampleTeamValues("de").rows.length > 0);
  const anna = exampleTeamStrengths("de").find((p) => p.name === "Anna")!;
  assert.deepEqual(anna.strengths.map((s) => s.label), exampleOwn("de").strengths.map((s) => s.label));
  assert.ok(anna.direction.length > 0, "Annas Antrieb steht auch im Team-Beispiel");
  assert.match(read("src/app/(product)/align/beispiel/ich/page.tsx"), /ventureBeta=\{ventureBeta\}/);
  assert.match(read("src/app/(product)/align/beispiel/team/page.tsx"), /values=\{values\}/);
});

test("B1: Align kennt den eigenen Stand bei den Vorhaben-Fragen, das Profil zählt das Vorhaben erst nach dem Abgeben", () => {
  assert.match(read("src/features/align/alignOverviewData.ts"), /loadBetaReadiness\(client, selected\.id\)/);
  const view = read("src/features/align/AlignOverview.tsx");
  assert.match(view, /nextText\(t, "ventureAnswer"/);
  assert.match(view, /nextText\(t, "ventureShare"/);
  for (const loc of ["de", "en"]) {
    const a = JSON.parse(read(`messages/${loc}/align.json`)).overview;
    for (const key of ["ventureReady", "ventureNotShared", "ventureWaiting"]) assert.ok(a.status[key], `${loc} status.${key}`);
    for (const key of ["ventureAnswer", "ventureShare"]) assert.ok(a.nextStep[key]?.start, `${loc} nextStep.${key}`);
  }
  assert.match(read("src/app/me/profile/page.tsx"), /venture: ventureBeta\?\.state === "submitted"/);
});

test("B5/B6: /align ohne feste Mindestbreite am Handy; im Vorhaben-Raum führt „Übersicht“ zurück", () => {
  const view = read("src/features/align/AlignOverview.tsx");
  assert.match(view, /minmax\(min\(320px,100%\),1fr\)/);
  assert.doesNotMatch(view, /minmax\(320px,1fr\)/);
  assert.match(read("src/features/teams/FounderTeamNavigation.tsx"), /VORHABEN_TABS = \["overview"/);
});

test("Komponenten: eine Darstellung (die Tabelle) im Teambericht und im Langbericht; Arbeitsweise im Profil nicht ein viertes Mal", () => {
  const team = read("src/features/reporting/workstyle/TeamWorkstyleReport.tsx");
  assert.match(team, /<ComponentTable /);
  assert.doesNotMatch(team, /<ComponentMatrix /);
  assert.match(read("src/features/reporting/langbericht/TeamLangbericht.tsx"), /<ComponentTable /);
  assert.doesNotMatch(read("src/app/me/profile/page.tsx"), /<IndividualWorkstyle/);
});

test("B9/B11: die Stundenleiste kommt aus dem vollen Vergleich; leere Profilkarten haben nur einen Weg", () => {
  // Die Rechnung liegt seit 30.11.2026 in clarifyModel.ts (echter Bericht und Beispiel nutzen dieselbe).
  assert.match(read("src/features/modules/ventureBeta/clarifyModel.ts"), /hoursResult = results\.find\(\(result\) => result\.itemId === "C07"\)/);
  assert.match(read("src/features/modules/ventureBeta/clarify.ts"), /clarifyFromPeople\(comparison\.people, locale\)/);
  assert.match(read("src/features/examples/exampleReport.ts"), /clarifyFromPeople\(exampleVenturePeople\(\), locale\)/);
  const cards = read("src/features/profile/ProfileCards.tsx");
  for (const cond of ["strengths.length > 0 ? (", "rows.length > 0 ? (", "values.length > 0 ? ("]) assert.ok(cards.split(cond).length >= 3, `${cond} steuert auch den Fuß`);
});
