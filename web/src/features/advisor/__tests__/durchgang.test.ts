import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { capabilityStep, neighbours, orderSteps, setupStep, strengthsStep, valuesStep, ventureSteps, workstyleSteps } from "@/features/advisor/durchgangModel";

/**
 * Der gefuehrte Durchgang (09.12.2026): ein Thema nach dem anderen, live im Gespraech. Die Schritte entstehen aus dem, was das Programm ohnehin sehen darf.
 */
const read = (path: string) => readFileSync(path, "utf8");

test("Arbeitsweise: ein Schritt je Bereich, mit einem Wort je Person, der Frage fuers Gespraech und dem Setup-Thema als Vorschlag", () => {
  const steps = workstyleSteps([
    { key: "VOICE", name: "Reden und Zuhören", finding: { kind: "opposite", summary: "Ihr liegt weit auseinander.", question: "Wie wollt ihr Kritik äußern?", hint: "Achtet darauf …", proposal: "Probiert eine Woche." }, words: [{ name: "Anna", word: "direkt" }, { name: "Ben", word: "vorsichtig" }] },
    { key: "ORG", name: "Organisieren", finding: { kind: "similar", summary: "Ähnlich.", question: null, hint: null, proposal: null }, words: [{ name: "Anna", word: "plant" }, { name: "Ben", word: "plant" }] },
  ], "de");
  assert.deepEqual(steps.map((step) => step.key), ["work-voice", "work-org"]);
  assert.equal(steps[0]!.tone, "opposite");
  assert.deepEqual(steps[0]!.rows, [{ label: "Anna", text: "direkt" }, { label: "Ben", text: "vorsichtig" }]);
  assert.deepEqual(steps[0]!.questions, ["Wie wollt ihr Kritik äußern?"]);
  assert.equal(steps[0]!.note, "Achtet darauf … Probiert eine Woche.");
  assert.equal(steps[0]!.setupTopic, "communication");
  assert.equal(steps[1]!.setupTopic, "roles_responsibilities");
  assert.deepEqual(steps[1]!.questions, []);
});

test("Vorhaben: ein Schritt je Block mit Aussage, die Zuordnung zum Setup-Thema kommt aus den Vorhaben-Fragen - nie ein Eintrag", () => {
  const steps = ventureSteps([
    { key: "time", title: "Zeit und Commitment", items: [{ itemId: "C05", kind: "clarify", prompt: "Ab wann hauptberuflich?", answers: [{ name: "Tim", text: "Sobald eine bestimmte Auszahlung gesichert ist" }, { name: "Lea", text: "Nebenher ist auch auf Dauer in Ordnung" }] }] },
    { key: "money", title: "Geld und Risiko", items: [{ itemId: "M01", kind: "talk", prompt: "Ab wann Geld?", answers: [{ name: "Tim", text: "Ab sofort" }] }] },
  ], "de");
  assert.equal(steps[0]!.tone, "clarify");
  assert.equal(steps[1]!.tone, "talk");
  assert.equal(steps[0]!.setupTopic, "time_commitment");
  assert.equal(steps[1]!.setupTopic, "compensation");
  assert.deepEqual(steps[0]!.rows[0], { label: "Ab wann hauptberuflich?", text: "" }, "die Frage steht als Zeile vor den Antworten");
  assert.equal(steps[0]!.rows[1]!.text, "Sobald eine bestimmte Auszahlung gesichert ist");
});

test("Werte, Staerken, Faehigkeiten, Setup: Schritte ohne Wertung - kein Prozent, keine Punktzahl", () => {
  const values = valuesStep({ people: [{ name: "Anna", values: [{ name: "Vertrauen", meaning: null }] }, { name: "Ben", values: [{ name: "Freiheit", meaning: null }] }], shared: [], questions: ["a", "b", "c", "d"] }, "de");
  assert.equal(values.questions.length, 3);
  assert.match(values.lead ?? "", /kein Gegensatz/);
  assert.equal(values.setupTopic, null);
  const strengths = strengthsStep([{ name: "Anna", strengths: ["Zuhören"], drive: "Wirkung" }, { name: "Ben", strengths: [], drive: null }], "de");
  assert.deepEqual(strengths.rows, [{ label: "Anna", text: "Zuhören · Antrieb: Wirkung" }], "als Chips: eine Stärke und der Antrieb");
  const capability = capabilityStep([{ name: "Vertrieb", several: false }, { name: "Technik", several: true }], "de");
  assert.deepEqual(capability.rows.map((row) => row.text), ["noch niemand im Team", "mehrere wollen es übernehmen"]);
  assert.equal(capability.tone, "talk");
  assert.equal(setupStep("/advisor/teams/p/setup", "de").link?.href, "/advisor/teams/p/setup");
  for (const step of [values, strengths, capability]) assert.doesNotMatch(JSON.stringify(step), /\d+\s?%|Punkte|Score/);
});

test("Reihenfolge und Nachbarn: Bloecke in fester Reihenfolge, ein unbekannter Schritt faellt auf den ersten zurueck", () => {
  const all = orderSteps([setupStep("/x", "de"), valuesStep({ people: [], shared: [], questions: [] }, "de"), capabilityStep([], "de")]);
  assert.deepEqual(all.map((step) => step.key), ["capability", "values", "setup"]);
  assert.equal(neighbours(all, "values").previous?.key, "capability");
  assert.equal(neighbours(all, "values").next?.key, "setup");
  assert.equal(neighbours(all, "gibt-es-nicht").current?.key, "capability");
  assert.equal(neighbours(all, undefined).previous, null);
  assert.equal(neighbours(all, "setup").next, null);
  assert.equal(neighbours([], "x").current, null);
});

test("Einbau: Reiter Durchgang nur mit Teamvergleich oder Vorhaben-Vergleich, Auswertung oeffnet „Auf einen Blick“, kein zweiter Kurzfassungs-Knopf", () => {
  assert.match(read("src/features/advisor/ProgramTeamHeader.tsx"), /has\("team_compare"\) \|\| has\("venture_compare"\) \? \(\["durchgang"\] as const\)/);
  assert.match(read("src/features/advisor/programTeamNav.ts"), /case "team_compare": return `\/advisor\/teams\/\$\{id\}\/auswertung`;/);
  const page = read("src/app/(product)/advisor/teams/[programId]/durchgang/page.tsx");
  assert.match(page, /getProgramLongReportData/);
  assert.match(page, /meta\.views\.includes\("team_compare"\) \|\| meta\.views\.includes\("venture_compare"\)/);
  assert.match(page, /if \(!checklist\.active\) return waiting;/);
  assert.match(page, /<DurchgangTools key=\{current\.key\}/);
  assert.doesNotMatch(page, /\/teams\/\$\{[^}]*teamId[^}]*\}/, "kein Weg in Teamseiten, an denen die Begleitung scheitern wuerde");
  assert.match(read("src/features/reporting/langbericht/TeamLangbericht.tsx"), /\{staff \? <span \/> : \(/);
  for (const locale of ["de", "en"]) {
    const advisor = JSON.parse(read(`messages/${locale}/advisor.json`)).programTeams;
    assert.ok(advisor.tabs.durchgang && advisor.tabs.team_compare, locale);
  }
});

test("Grafiken im Durchgang (09.12.2026): Linien je Person bei der Arbeitsweise, Stundenbild vorn im Vorhaben, Chips bei Werten, Staerken, Faehigkeiten", async () => {
  const { hoursStep, orderSteps: order, ventureSteps: venture, workstyleSteps: work, valuesStep: values, capabilityStep: capability } = await import("@/features/advisor/durchgangModel");
  const steps = work([{ key: "ORG", name: "Organisieren", finding: { kind: "similar", summary: "", question: null, hint: null, proposal: null }, words: [] }], "de");
  assert.deepEqual(steps[0]!.visual, { kind: "workstyle", area: "ORG" });
  assert.deepEqual(hoursStep("de").visual, { kind: "hours" });
  assert.equal(hoursStep("de").setupTopic, "time_commitment");
  assert.equal(values({ people: [], shared: [], questions: [] }, "de").visual?.kind, "chips");
  assert.equal(capability([], "de").visual?.kind, "chips");
  const ordered = order([...venture([{ key: "money", title: "Geld", items: [{ itemId: "M01", kind: "talk", prompt: "?", answers: [] }] }], "de"), hoursStep("de")]);
  assert.deepEqual(ordered.map((step) => step.key), ["venture-hours", "venture-money"], "das Stundenbild steht vorn im Vorhaben");
  const page = read("src/app/(product)/advisor/teams/[programId]/durchgang/page.tsx");
  assert.match(page, /<WorkstyleScale/);
  assert.match(page, /<HoursGrid grid=\{hoursGrid\} locale=\{appLocale\} staff \/>/);
  assert.match(page, /if \(hoursGrid\) steps\.push\(hoursStep\(appLocale\)\);/);
  assert.match(page, /current\.rows\.length > 0 && current\.visual\?\.kind !== "workstyle"/);
});

test("Runde 2 (09.12.2026): Schritte einklappbar, Founder Setup im Schritt, Legende zum Streifen, Stundenbild mit „später“", () => {
  const page = read("src/app/(product)/advisor/teams/[programId]/durchgang/page.tsx");
  assert.match(page, /<DurchgangLayout/);
  assert.match(read("src/features/advisor/DurchgangLayout.tsx"), /aria-expanded=\{!collapsed\}/);
  assert.match(page, /<ProgramSetupBoard programId=\{programId\} board=\{setupBoard\} locale=\{locale\} back=\{`\$\{base\}\?schritt=setup`\} \/>/);
  assert.match(page, /current\.group === "setup" && meta\.views\.includes\("setup"\)/);
  assert.match(page, /showHint=\{!setupBoard/);
  assert.match(page, /Ein farbiger Streifen heißt/);
  assert.match(read("src/features/teams/programSetupHintsActions.ts"), /durchgang\\\?schritt=setup/);
  const grid = read("src/features/reporting/langbericht/HoursGrid.tsx");
  assert.match(grid, /r\("bringt jetzt ein", "puts in now"\)/);
  assert.match(grid, /r\("später", "later"\)/);
  assert.match(read("src/features/modules/ventureBeta/clarifyModel.ts"), /"A02_o1"/);
});

test("Was fehlt, steht als Schritt da (09.12.2026): nicht freigegeben oder noch nicht von allen ausgefuellt; bei Inhalt, wer noch fehlt", async () => {
  const { missingSteps, withOpenNames, valuesStep: values, orderSteps: order, setupStep: setup } = await import("@/features/advisor/durchgangModel");
  const members: { name: string; consented: boolean; steps: Record<string, boolean> }[] = [
    { name: "Tim", consented: true, steps: { values: true, strengths: true, venture: false } },
    { name: "Lea", consented: true, steps: { values: false, strengths: true, venture: true } },
    { name: "Ohne Zustimmung", consented: false, steps: { values: false } },
  ];
  const missing = missingSteps({ present: new Set(["work", "values"] as const), views: ["team_compare", "values", "venture_compare", "strengths"], members }, "de");
  const byKey = new Map(missing.map((step) => [step.key, step]));
  assert.equal(byKey.get("missing-capability")?.missing, "program", "Faehigkeiten sind nicht freigegeben");
  assert.equal(byKey.get("missing-venture")?.missing, "team");
  assert.deepEqual(byKey.get("missing-venture")?.rows, [{ label: "Tim", text: "noch offen" }]);
  assert.match(byKey.get("missing-venture")!.lead!, /Tim hat das noch nicht ausgefüllt/);
  assert.equal(byKey.get("missing-strengths")?.missing, "team");
  assert.equal(byKey.get("missing-strengths")?.rows.length, 0, "alle haben Staerken, aber noch nicht freigegeben/geteilt");
  assert.ok(!byKey.has("missing-work") && !byKey.has("missing-values"), "vorhandene Bereiche bekommen keinen Platzhalter");
  // Bei Inhalt: wer noch fehlt, nie wer nicht zugestimmt hat.
  const withNames = withOpenNames(values({ people: [], shared: [], questions: [] }, "de"), members, "de");
  assert.equal(withNames.note, "Noch nicht dabei: Lea.");
  // Platzhalter stehen an der Stelle ihres Bereichs, vor dem Setup.
  assert.deepEqual(order([setup("/s", "de"), ...missing]).map((step) => step.group).at(-1), "setup");
  const page = (await import("node:fs")).readFileSync("src/app/(product)/advisor/teams/[programId]/durchgang/page.tsx", "utf8");
  assert.match(page, /missingSteps\(\{ present: presentGroups, views: meta\.views, members: checklist\.members \}, appLocale\)/);
  assert.match(page, /data-step-missing=/);
  assert.match(page, /showHint=\{!setupBoard && !current\.missing\}/);
});
