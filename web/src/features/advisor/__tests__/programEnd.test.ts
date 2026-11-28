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
  const page = codeOnly("src/app/(product)/programm/page.tsx");
  assert.match(page, /program\.accessEndsAt/);
  assert.match(page, /t\("accessEndsOn"/);
  assert.match(page, /timeZone: "Europe\/Berlin"/);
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

test("Teambericht als Teil der Teilnahme: das Programm wählt, kein vorangekreuztes Kästchen für Gründer, beide Wege gleich", () => {
  const form = codeOnly("src/features/advisor/OrgTeamProgramsSection.tsx");
  // Beide Formulare (Code und Link/Mail) haben Programmende und die Wahl des Programms.
  assert.equal([...form.matchAll(/name="includesTeamReport"/g)].length, 2);
  assert.equal([...form.matchAll(/name="programEnd" required/g)].length, 2);
  const actions = codeOnly("src/features/advisor/teamProgramActions.ts");
  assert.equal([...actions.matchAll(/p_includes_team_report: formData\.get\("includesTeamReport"\) === "on"/g)].length, 2);
  // Gründer: kein Schalter, der Zustimmungstext nennt den Teambericht ausdrücklich.
  const page = codeOnly("src/app/(product)/programm/page.tsx");
  assert.match(page, /program\.includesTeamReport \? \(program\.includesSetup \? t\("meaningWithReport"\) : t\("meaningReportOnly"\)\)/);
  assert.doesNotMatch(page, /name="includesTeamReport"|defaultChecked/);
  for (const locale of ["de", "en"]) {
    const t = JSON.parse(source(`messages/${locale}/advisor.json`)).teamProgram;
    assert.match(t.meaningWithReport, locale === "de" ? /Teambericht/ : /team report/);
    assert.doesNotMatch(t.meaningWithReport, locale === "de" ? /Team-Review bleiben getrennte Freigaben/ : /team review stay separate/);
  }
  // Datenbank: ein zweiter Weg durch dasselbe Tor, nur mit Flag und nur über can_manage_team_program (aktiv, Ende, Zustimmung aller).
  const sql = source("../supabase/migrations/20270516120000_program_includes_team_report.sql").replace(/^\s*--.*$/gm, "");
  assert.match(sql, /pr\.includes_team_report and public\.can_manage_team_program\(pr\.id\)/);
  assert.match(sql, /includes_team_report boolean not null default false/);
});
