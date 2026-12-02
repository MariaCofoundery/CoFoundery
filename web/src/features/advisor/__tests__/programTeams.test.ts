import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseChecklist, openFor, stepsOf, teamState, consentMissing } from "@/features/advisor/programChecklistModel";
import { PROGRAM_VIEWS, viewsFromDb, viewsFromForm, legacyViews } from "@/features/advisor/programViews";

/**
 * Accelerator-Bereich "Teams" (01.12.2026): Checkliste ohne Zahlen, nur Lesen, die Seiten entscheiden nichts.
 */
const read = (path: string) => readFileSync(path, "utf8");
const strip = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const raw = {
  active: true,
  views: ["work", "values", "team_compare", "setup"],
  members: [
    { person_id: "a", name: "Anna", consented: true, steps: { work: true, values: true } },
    { person_id: "b", name: "Ben", consented: true, steps: { work: true, values: false } },
  ],
  team: { team_compare: true, setup: false },
};

test("Checkliste: je Schritt erledigt oder offen, in der Reihenfolge der Liste, Zustand in Worten", () => {
  const c = parseChecklist(raw)!;
  assert.deepEqual(stepsOf(c), ["work", "values"]);
  assert.deepEqual(openFor(c, "values"), ["Ben"]);
  assert.deepEqual(openFor(c, "work"), []);
  assert.equal(teamState(c), "open_steps");
  assert.equal(teamState({ ...c, members: c.members.map((m) => ({ ...m, steps: { work: true, values: true } })) }), "ready_for_setup");
  assert.equal(teamState({ ...c, active: false }), "waiting_consent");
});

test("vor der Zustimmung aller zählt nur, wer zugestimmt hat - die anderen bleiben ohne Namen", () => {
  const c = parseChecklist({ active: false, views: ["work"], members: [{ person_id: "a", name: "Anna", consented: true }, { person_id: null, name: null, consented: false }], team: {} })!;
  assert.equal(consentMissing(c), 1);
  assert.equal(c.members[1]!.personId, null);
  assert.equal(c.members[1]!.name, "");
  assert.deepEqual(openFor(c, "work"), [], "wer nicht zugestimmt hat, taucht bei offenen Schritten nie auf");
});

test("Liste: bekannte Bereiche, Altprogramme behalten, was die zwei Schalter öffneten", () => {
  // 14 seit 02.12.2026: Emotionale Kompetenzen (nur optional, Beta). Dieselbe Liste wie program_view_keys() in der Datenbank.
  assert.equal(PROGRAM_VIEWS.length, 14);
  const keysSql = readFileSync("../supabase/migrations/20270605120000_program_emotional.sql", "utf8");
  const dbKeys = [...(keysSql.slice(keysSql.indexOf("function public.program_view_keys()"), keysSql.indexOf("$$;", keysSql.indexOf("function public.program_view_keys()"))).matchAll(/'([a-z_]+)'/g))].map((m) => m[1]);
  assert.deepEqual([...dbKeys].sort(), [...PROGRAM_VIEWS].sort());
  assert.deepEqual(viewsFromDb(["setup", "unbekannt", "work"]), ["work", "setup"]);
  assert.deepEqual(legacyViews(true, true), ["team_compare", "setup"]);
  assert.deepEqual(legacyViews(false, true), ["setup"]);
  const fd = new FormData();
  fd.append("views", "values");
  fd.append("views", "kaputt");
  fd.append("views", "work");
  assert.deepEqual(viewsFromForm(fd), ["work", "values"]);
});

test("keine Prozent, kein „x von y“, keine Wertung in den Seiten und Texten des Bereichs", () => {
  for (const file of [
    "src/app/(product)/advisor/teams/page.tsx",
    "src/app/(product)/advisor/teams/[programId]/page.tsx",
    "src/app/(product)/advisor/teams/[programId]/person/[userId]/page.tsx",
    "src/app/(product)/advisor/teams/[programId]/werkzeuge/page.tsx",
    "src/features/advisor/ProgramTeamChips.tsx",
    "src/features/advisor/programChecklistModel.ts",
  ]) {
    assert.doesNotMatch(strip(read(file)), /%|percent|\bscore\b|ranking/i, file);
  }
  for (const loc of ["de", "en"]) {
    const t = JSON.parse(read(`messages/${loc}/advisor.json`)).programTeams;
    const text = JSON.stringify({ ...t, filters: t.filters, chips: t.chips });
    assert.doesNotMatch(text, /\d+ von \d+|\d+ of \d+|\bscore\b|Punkte|Rang\b/i, loc);
    assert.ok(t.chips.consentMissing && t.overview.waitingTitle && t.person.banner, loc);
  }
});

test("nur Lesen: keine schreibenden Aufrufe, jede Seite holt ihre Daten aus den prüfenden Funktionen", () => {
  for (const file of [
    "src/app/(product)/advisor/teams/page.tsx",
    "src/app/(product)/advisor/teams/[programId]/page.tsx",
    "src/app/(product)/advisor/teams/[programId]/person/[userId]/page.tsx",
    "src/app/(product)/advisor/teams/[programId]/vorhaben/page.tsx",
    "src/app/(product)/advisor/teams/[programId]/werkzeuge/page.tsx",
    "src/features/advisor/programTeamsData.ts",
  ]) {
    assert.doesNotMatch(strip(read(file)), /\.(insert|update|upsert|delete)\(|"use server"/, file);
  }
  const data = strip(read("src/features/advisor/programTeamsData.ts"));
  for (const fn of ["get_program_team_checklist", "get_program_staff_meta", "get_program_team_financing", "get_program_team_check_ins", "get_program_team_test_projects", "get_program_person_values", "get_program_person_venture"]) {
    assert.ok(data.includes(`"${fn}"`), fn);
  }
  // Die Personenseite entscheidet nichts: ohne aktives Programm und ohne Person im Team gibt es sie nicht.
  const person = strip(read("src/app/(product)/advisor/teams/[programId]/person/[userId]/page.tsx"));
  assert.match(person, /!checklist\.active \|\| !person\) notFound\(\)/);
  // Der Vorhaben-Vergleich ohne Wege ins Founder Setup des Teams.
  assert.match(strip(read("src/app/(product)/advisor/teams/[programId]/vorhaben/page.tsx")), /<BetaTeamReport[^>]*\breadOnly\b/);
});

test("Menü: „Teams“ steht für alle in einer Organisation; welche Teams, entscheidet die Datenbank", () => {
  const shell = read("src/features/navigation/ProductShell.tsx");
  assert.match(shell, /href: "\/advisor\/teams"/);
  const sql = readFileSync("../supabase/migrations/20270524120000_team_share_backfill.sql", "utf8");
  assert.ok(sql.length > 0);
  for (const loc of ["de", "en"]) assert.ok(JSON.parse(read(`messages/${loc}/navigation.json`)).advisorTeams, loc);
});

test("Sicherheitsdurchsicht 01.12.2026: die Funde der Seiten bleiben behoben", () => {
  // Neues-Team-Weg: auch dort steht die Liste vor der Zustimmung.
  const code = strip(read("src/app/(product)/programm/code/[code]/page.tsx"));
  assert.match(code, /getTeamProgramCodeSummary\(supabase, code\)/);
  // Seit 02.12.2026 eine Liste fuer beide Wege (neues Team und bestehendes Team), und sie steht vor beiden Zustimmungen.
  assert.equal((code.match(/<ProgramViewsNotice /g) ?? []).length, 1, "eine Liste fuer beide Wege");
  assert.ok(code.indexOf("<ProgramViewsNotice ") < code.indexOf("createTeamForProgramCodeAction}"), "Liste vor dem Neues-Team-Weg");
  assert.ok(code.indexOf("<ProgramViewsNotice ") < code.indexOf("startTeamProgramByCodeAction}"), "Liste vor dem Bestehendes-Team-Weg");
  // Hintergrund und Stärken nur über die engen Leser (keine Kurzbeschreibung, keine Fremdeinschätzung).
  const person = strip(read("src/app/(product)/advisor/teams/[programId]/person/[userId]/page.tsx"));
  assert.match(person, /getProgramPersonBackground\(client, userId\)/);
  assert.match(person, /getProgramPersonStrengths\(client, userId\)/);
  assert.doesNotMatch(person, /view\.base|view\.strengths|bio|headline|reflected/);
  // Ein geschlossenes Team zeigt den Grund, nie "Alle haben zugestimmt" neben "noch zu".
  const chips = strip(read("src/features/advisor/ProgramTeamChips.tsx"));
  assert.ok(chips.indexOf("if (!checklist.active)") < chips.indexOf("consentAll"));
  const c = parseChecklist({ active: false, reason: "solo_unconfirmed", views: [], members: [{ person_id: "a", name: "A", consented: true }], team: {} })!;
  assert.equal(c.reason, "solo_unconfirmed");
  // Fehler beim Einrichten (Liste leer, Ende ungültig) kommen an.
  const org = read("src/app/(product)/advisor/organisation/page.tsx");
  assert.match(org, /\["limit", "end", "views"\]\.includes\(query\.programCodeError/);
  assert.match(org, /\["limit", "end", "views"\]\.includes\(query\.programInviteError/);
  assert.match(read("src/features/advisor/ProgramViewsNotice.tsx"), /aria-label=\{t\("title", \{ org: orgName \}\)\}/);
  // Texte: keine Gleichsetzung "Das bist du" für eine andere Person, keine Geschlechtsform.
  for (const loc of ["de", "en"]) {
    const p = JSON.parse(read(`messages/${loc}/advisor.json`)).programTeams.person;
    assert.doesNotMatch(`${p.eyebrow} ${p.direction} ${p.venture}`, /Das bist du|This is you|\bsie\b|\bthey\b/, loc);
  }
});
