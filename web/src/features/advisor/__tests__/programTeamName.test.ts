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

test("Namensaenderung: die Datenbank merkt die letzte Aenderung, nur Mitglieder sehen die Zeile auf der Teamseite", () => {
  const sql = readFileSync("../supabase/migrations/20270614120000_team_name_change_note.sql", "utf8").replace(/^\s*--.*$/gm, "");
  // Nur eine echte Aenderung eines gesetzten Namens durch eine angemeldete Person wird gemerkt; das Konto darf wegfallen.
  assert.match(sql, /old\.name is not null and auth\.uid\(\) is not null/);
  assert.match(sql, /name_changed_by uuid references auth\.users \(id\) on delete set null/);
  assert.doesNotMatch(sql, /security definer/);
  // Gelesen wird nur auf der Teamseite der Mitglieder (dort stehen die Namen ohnehin), nicht in Listen und nicht im Programm.
  const data = readFileSync("src/features/teams/founderTeamHomebaseData.ts", "utf8");
  assert.equal((data.match(/name_previous/g) ?? []).length, 1);
  assert.doesNotMatch(readFileSync("src/features/advisor/programTeamsData.ts", "utf8"), /name_previous|name_changed/);
  const overview = readFileSync("src/features/teams/TeamOverview.tsx", "utf8");
  assert.match(overview, /30 \* 86_400_000/);
  for (const locale of ["de", "en"]) {
    const m = JSON.parse(readFileSync(`messages/${locale}/teams.json`, "utf8")).homebase;
    for (const key of ["nameChanged", "nameRemoved", "nameChangedSomeone"]) assert.ok(m[key], `${locale} ${key}`);
    assert.match(m.nameChanged, /\{who\}.*\{from\}.*\{to\}/);
  }
});
