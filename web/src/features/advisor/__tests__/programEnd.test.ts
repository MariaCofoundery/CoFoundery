import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Freigaben 11/2026: Das Programmende ist Pflicht. Das Programm gibt es beim Erzeugen des Codes an (vorbelegt 12 Monate),
 * die Gründer sehen es beim Zustimmen, und die Datenbank beendet den Zugriff danach von selbst.
 */
const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Code erzeugen: Programmende ist Pflichtfeld, vorbelegt, und ohne gültiges Datum geht nichts an die Datenbank", () => {
  const form = codeOnly("src/features/advisor/OrgTeamProgramsSection.tsx");
  assert.match(form, /name="programEnd" required/);
  assert.match(form, /type="date"/);
  assert.match(form, /defaultValue=\{endBounds\.default\}/);
  assert.match(form, /berlinDay\(12\)/);
  assert.match(form, /berlinDay\(36, -1\)/);
  const action = codeOnly("src/features/advisor/teamProgramActions.ts");
  const create = action.slice(action.indexOf("export async function createTeamProgramCodeAction"), action.indexOf("export async function revokeTeamProgramCodeAction"));
  assert.ok(create.indexOf("if (!programEnd)") > 0 && create.indexOf("if (!programEnd)") < create.indexOf('rpc("create_team_program_code"'), "Prüfung muss vor dem Aufruf stehen");
  assert.match(create, /p_program_ends_at: programEnd/);
  // Berliner Zeit: der Server läuft in UTC.
  assert.match(action, /Europe\/Berlin/);
});

test("Gründer sehen das Programmende beim Zustimmen, in Berliner Zeit", () => {
  // Seit 01.12.2026 zeigt das Bauteil "Das sieht das Programm" das Ende, auf der Programmseite und beim Beitritt (Code, Einladung).
  const page = codeOnly("src/app/(product)/programm/page.tsx");
  assert.match(page, /endsAt=\{program\.accessEndsAt\}/);
  const notice = codeOnly("src/features/advisor/ProgramViewsNotice.tsx");
  assert.match(notice, /timeZone: "Europe\/Berlin"/);
  assert.match(notice, /t\("until"/);
  const data = codeOnly("src/features/advisor/teamProgramData.ts");
  assert.match(data, /accessEndsAt: \(row\.access_ends_at as string \| null\) \?\? null/);
});

test("Datenbank: Ende kopiert, nach dem Ende nicht mehr aktiv, Zustimmung und Beenden protokolliert", () => {
  const sql = source("../supabase/migrations/20270514120000_program_end_and_consent_log.sql").replace(/^\s*--.*$/gm, "");
  assert.match(sql, /and program\.access_ends_at > pg_catalog\.now\(\)/);
  assert.match(sql, /v_end <= pg_catalog\.now\(\) \+ interval '1 day' or v_end > pg_catalog\.now\(\) \+ interval '36 months'/);
  assert.match(sql, /values \(v_code\.org_id, p_team_id, v_user, v_code\.program_ends_at\)/);
  assert.match(sql, /values \(v_invite\.org_id, p_team_id, v_user, v_invite\.program_ends_at\)/);
  assert.match(sql, /'program_code'[\s\S]*'granted'/);
  assert.match(sql, /'program_code', new\.id, 'revoked'/);
  for (const locale of ["de", "en"]) {
    const t = JSON.parse(source(`messages/${locale}/advisor.json`)).teamProgram;
    for (const key of ["codeProgramEnd", "codeProgramEndHint", "codeEndInvalid", "codeProgramEndsOn", "accessEndsOn"]) assert.ok(t[key], `${locale}.${key}`);
  }
});

test("Was das Programm sieht: das Programm wählt eine Liste, die Gründer sehen genau diese Liste vor der Zustimmung (kein Schalter für sie), beide Wege gleich", () => {
  const form = codeOnly("src/features/advisor/OrgTeamProgramsSection.tsx");
  // Beide Formulare (Code und Link/Mail) haben Programmende und die Ankreuzliste des Programms (seit 01.12.2026 statt des einen Teambericht-Hakens).
  assert.equal([...form.matchAll(/<ProgramViewsPicker /g)].length, 2);
  assert.equal([...form.matchAll(/name="programEnd" required/g)].length, 2);
  assert.doesNotMatch(form, /name="includesTeamReport"/);
  const actions = codeOnly("src/features/advisor/teamProgramActions.ts");
  assert.equal([...actions.matchAll(/p_views: views/g)].length, 2);
  assert.equal([...actions.matchAll(/p_includes_team_report: views\.includes\("team_compare"\)/g)].length, 2);
  // Gründer: kein Schalter; Code, Einladung und Programmseite zeigen dieselbe Liste VOR der Zustimmung - auch die startende Person.
  const page = codeOnly("src/app/(product)/programm/page.tsx");
  assert.match(page, /<ProgramViewsNotice /);
  assert.doesNotMatch(page, /name="includesTeamReport"|defaultChecked/);
  for (const file of ["src/app/(product)/programm/code/[code]/page.tsx", "src/app/(product)/programm/einladung/[token]/page.tsx"]) {
    assert.match(codeOnly(file), /<ProgramViewsNotice /, file);
  }
  for (const locale of ["de", "en"]) {
    const t = JSON.parse(source(`messages/${locale}/advisor.json`)).teamProgram;
    for (const key of ["person", "team", "who", "until", "never", "gate"]) assert.ok(t.viewsNotice[key], `${locale} viewsNotice.${key}`);
    assert.match(t.viewsNotice.never, locale === "de" ? /Entwürfe/ : /Drafts/);
  }
  // Datenbank: ein zweiter Weg durch dasselbe Tor, nur über can_manage_team_program (aktiv, Ende, Zustimmung aller) und nur mit dem Bereich auf der Liste.
  const sql = source("../supabase/migrations/20270525120000_program_views.sql").replace(/^\s*--.*$/gm, "");
  assert.match(sql, /'team_compare' = any\(pr\.views\) and public\.can_manage_team_program\(pr\.id\)/);
  assert.match(sql, /alter table public\.team_programs add column views text\[\] not null default/);
});
