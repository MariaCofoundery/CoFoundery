import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Teamname im Programm (03.12.2026, Entscheidung Maria): Der Name gehoert dem Team. Der Link-Name der Organisation ist nur ein
 * Vorschlag, die erste Person bestaetigt oder aendert ihn; die Organisation benennt nie um, sieht aber, ueber welchen Code oder
 * Link ein Team kam.
 */
const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const sql = readFileSync("../supabase/migrations/20270612120000_team_name_suggestion.sql", "utf8").replace(/^\s*--.*$/gm, "");
const msgs = (loc: string) => JSON.parse(readFileSync(`messages/${loc}/advisor.json`, "utf8"));

test("Datenbank: die Eingabe der ersten Person gilt vor dem Vorschlag aus dem Link", () => {
  assert.match(sql, /coalesce\(nullif\(btrim\(p_team_name\), ''\), nullif\(btrim\(v_invite\.label\), ''\)\)/);
  assert.doesNotMatch(sql, /coalesce\(nullif\(btrim\(v_invite\.label\), ''\), p_team_name\)/);
});

test("Datenbank: Herkunft je Team nur fuer die eigene Organisation, nie anonym", () => {
  const fn = sql.slice(sql.indexOf("function public.list_program_origins"));
  assert.match(fn, /org_has_right\(p_org_id, 'teams'\)/);
  assert.match(fn, /revoke all on function public\.list_program_origins\(uuid\) from public, anon/);
  // Nur die Bezeichnung der Organisation, keine Adressen oder Personen.
  assert.doesNotMatch(fn, /email|user_id/);
});

test("Beitrittsseite: Name vorausgefuellt und aenderbar, Hinweis auf spaeter umbenennen", () => {
  const page = strip(readFileSync("src/app/(product)/programm/einladung/[token]/page.tsx", "utf8"));
  assert.match(page, /name="teamName"[^>]*defaultValue=\{invite\.teamName \?\? ""\}/);
  assert.match(page, /required=\{!invite\.teamName\}/);
  assert.match(page, /newTeamNameLater/);
});

test("Organisation benennt nicht um: es gibt keine Umbenennung ueber die Programmseiten", () => {
  const actions = strip(readFileSync("src/features/advisor/teamProgramActions.ts", "utf8"));
  assert.doesNotMatch(actions, /rename_founder_team/);
});

test("Texte: Vorschlag statt Teamname, beide Sprachen, Herkunft", () => {
  for (const loc of ["de", "en"]) {
    const m = msgs(loc);
    for (const key of ["newTeamNameSuggested", "newTeamNameLater", "linkNewTeam", "inviteLabel", "inviteLabelHint"]) assert.ok(m.teamProgram[key], `${loc}: ${key}`);
    for (const key of ["originCode", "originLink", "originCodeNoLabel", "originLinkNoLabel"]) assert.ok(m.programTeams[key], `${loc}: ${key}`);
    assert.match(m.teamProgram.linkNewTeam, /\{org\}/);
    assert.match(m.teamProgram.linkNewTeam, /\{team\}/);
  }
  assert.match(msgs("de").teamProgram.inviteLabel, /vorgeschlagen/);
});
