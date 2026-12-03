import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Pflicht und optional VOR dem Beitritt (03.12.2026, Entscheidung Maria): Code- und Linkseite zeigen je Bereich Pflicht/optional mit Frist,
 * aus der eigenen Lesefunktion `get_program_entry_steps` (Migration 20270610120000, pgTAP program_entry_steps.sql).
 */
const code = (path: string) =>
  readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("beide Beitrittsseiten lesen die Schritte und geben sie der Liste mit", () => {
  const codePage = code("src/app/(product)/programm/code/[code]/page.tsx");
  assert.match(codePage, /getProgramEntrySteps\(supabase, \{ code \}\)/);
  assert.match(codePage, /<ProgramViewsNotice [^>]*steps=\{steps\}/);
  const invitePage = code("src/app/(product)/programm/einladung/[token]/page.tsx");
  assert.match(invitePage, /getProgramEntrySteps\(client, \{ tokenHash: hash \}\)/);
  assert.match(invitePage, /<ProgramViewsNotice [^>]*steps=\{steps\}/);
  assert.match(code("src/features/advisor/teamProgramData.ts"), /client\.rpc\("get_program_entry_steps"/);
});

test("die Liste sagt Pflicht oder optional und ehrlich, dass auch Optionales sichtbar wird", () => {
  const notice = code("src/features/advisor/ProgramViewsNotice.tsx");
  assert.match(notice, /step\.required \? t\("required"\) : t\("optional"\)/);
  assert.match(notice, /steps\.length > 0 \? <p [^>]*data-program-views-steps>\{t\("stepsNote"/);
  for (const locale of ["de", "en"]) {
    const n = JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8")).teamProgram.viewsNotice;
    assert.ok(n.required && n.optional && n.due && n.stepsNote, locale);
  }
  const de = JSON.parse(readFileSync("messages/de/advisor.json", "utf8")).teamProgram.viewsNotice.stepsNote;
  assert.match(de, /gesperrt wird nichts/);
  assert.match(de, /Auch optionale Bereiche sieht \{org\}, sobald du sie ausfüllst/);
});

test("die Migration ist eng: nur offene Codes/Links, nur ihre Bereiche, Helfer intern", () => {
  const sql = readFileSync("../supabase/migrations/20270610120000_program_entry_steps.sql", "utf8");
  assert.match(sql, /c\.status = 'active' and c\.expires_at > pg_catalog\.now\(\) and c\.uses < c\.max_uses/);
  assert.match(sql, /i\.status = 'open' and i\.expires_at > pg_catalog\.now\(\)/);
  assert.match(sql, /team_program_code_may_try\(\)/);
  assert.match(sql, /s\.view_key = any \(coalesce\(p_views/);
  assert.match(sql, /revoke all on function public\.program_entry_steps_of\(uuid, text\[\]\) from public, anon, authenticated;/);
  assert.match(sql, /revoke all on function public\.get_program_entry_steps\(text, text\) from public, anon;/);
});
