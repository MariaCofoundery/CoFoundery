import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { nextOpenSteps, parseProgramTodos, stepHref } from "@/features/advisor/programTodoModel";

/** "Für euer Programm noch zu tun" (01.12.2026): Häkchen statt Zahl, nur die gewählten Schritte, Wege zum offenen Schritt. */
const read = (path: string) => readFileSync(path, "utf8");
const strip = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const raw = [
  {
    program_id: "p1", team_id: "t1", team_name: "Pflegeleicht", org_name: "Beispiel-Accelerator", access_ends_at: "2027-12-01T00:00:00Z",
    views: ["work", "values", "venture", "venture_compare", "setup"], i_approved: true, is_active: true,
    steps: { work: true, values: false, venture: false, venture_share: false }, team: { venture_compare: false, setup: true },
  },
  { program_id: "p2", team_id: "t2", team_name: null, org_name: "Zweiter", views: ["values"], i_approved: false, is_active: false, steps: { values: true }, team: {} },
];

test("nur die gewählten Schritte, in der Reihenfolge der Liste, offen oder erledigt", () => {
  const [first] = parseProgramTodos(raw);
  assert.deepEqual(first!.steps.map((s) => [s.key, s.done]), [["work", true], ["values", false], ["venture", false], ["venture_share", false]]);
  assert.deepEqual(first!.team.map((i) => [i.key, i.done]), [["venture_compare", false], ["setup", true]]);
  assert.equal(first!.hasOpen, true);
});

test("fehlende Zustimmung zählt als offen; ohne Eintrag oder bei Fehlern kommt nichts heraus", () => {
  const todos = parseProgramTodos(raw);
  assert.equal(todos[1]!.hasOpen, true, "ohne Zustimmung gibt es etwas zu tun");
  assert.deepEqual(parseProgramTodos(null), []);
  assert.deepEqual(parseProgramTodos([{ nonsense: 1 }]), []);
});

test("Startseite: nur offene Schritte nach der Zustimmung, höchstens so viele wie verlangt", () => {
  const todos = parseProgramTodos(raw);
  const next = nextOpenSteps(todos, 2);
  assert.equal(next.length, 2);
  assert.ok(next.every(({ step }) => !step.done));
  assert.ok(next.every(({ todo }) => todo.iApproved), "ohne Zustimmung keine Schritte");
});

test("jeder Schritt hat einen Weg, der zum Team passt", () => {
  assert.match(stepHref("venture", "t 1"), /venture=t%201$/);
  assert.match(stepHref("venture_share", "t1"), /#teilen$/);
  assert.match(stepHref("work_share", "t1"), /\/teams\/t1#teamfreigabe$/);
});

test("keine Prozent, kein „x von y“ im Kasten, Kasten nur zum Lesen und Hinführen", () => {
  for (const file of ["src/features/advisor/ProgramTodoCard.tsx", "src/features/advisor/ProgramTodoDashboard.tsx", "src/features/advisor/programTodoModel.ts"]) {
    const code = strip(read(file));
    assert.doesNotMatch(code, /%|percent|\bscore\b/i, file);
    assert.doesNotMatch(code, /\.(insert|update|upsert|delete)\(|"use server"/, file);
  }
  for (const loc of ["de", "en"]) {
    const t = JSON.parse(read(`messages/${loc}/advisor.json`)).programTodo;
    assert.doesNotMatch(JSON.stringify(t), /\d+ von \d+|\d+ of \d+/, loc);
    for (const key of ["work", "work_share", "capability", "strengths", "direction", "values", "background", "venture", "venture_share"]) assert.ok(t.steps[key]?.cta, `${loc} ${key}`);
  }
  // Seit dem Programmablauf (02.12.2026) bekommt der Kasten auch die Ablaeufe; die Haekchenliste bleibt fuer Programme ohne Ablauf.
  assert.match(read("src/app/(product)/dashboard/page.tsx"), /<ProgramTodoDashboard todos=\{programTodos\} flows=\{programFlows\} \/>/);
  assert.match(strip(read("src/app/(product)/programm/page.tsx")), /<ProgramTodoCard /);
  assert.match(strip(read("src/features/advisor/programTodoData.ts")), /"get_my_program_todo"/);
});
