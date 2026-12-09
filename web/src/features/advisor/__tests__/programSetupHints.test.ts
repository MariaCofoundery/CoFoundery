import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSetupHints } from "@/features/teams/programSetupHintsData";

/**
 * Founder Setup im Team-Arbeitsplatz (02.12.2026, Etappe 2): Stand je Thema nur mit aktueller Zustimmung aller, nie Entwuerfe;
 * Hinweise der Begleitung am Thema, das Team antwortet und erledigt; laufende Teams werden auf der Programmseite gefragt.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const sql = readFileSync("../supabase/migrations/20270608120000_program_setup_hints.sql", "utf8").replace(/^\s*--.*$/gm, "");

test("Datenbank: Stand nur mit aktueller Fassung aller, nie Notiz oder Entwurf, Hinweise nur von der Begleitung", () => {
  const board = sql.slice(sql.indexOf("function public.get_program_setup_board("), sql.indexOf("function public.get_team_setup_hints("));
  assert.match(board, /public\.program_consent_at_least\(p_program_id, 'program-views-2026-12-03'\)/);
  assert.match(board, /'status', case when not v_status_ok then null/);
  // Die Notiz wird nur auf "nicht leer" geprueft, nie ausgegeben; Gespraeche nur auf "gibt es".
  assert.doesNotMatch(board, /'working_note'|'body'|d\.body|i\.working_note[^,)]*\)\s*,\s*'/);
  assert.match(sql, /new\.text_version := 'program-views-2026-12-03'/);
  const add = sql.slice(sql.indexOf("function public.add_program_setup_hint("), sql.indexOf("function public.program_setup_hint_party("));
  assert.match(add, /public\.program_setup_staff\(p_program_id\)/);
  assert.match(sql, /function public\.program_setup_staff[\s\S]*?can_manage_team_program\(p_program_id\)[\s\S]*?'setup' = any \(p\.views\)/);
  for (const fn of ["program_consent_at_least(uuid, text)", "program_setup_staff(uuid)", "program_display_name(uuid)", "program_setup_hint_party(uuid)", "program_setup_hints_json(uuid[], text)"]) {
    assert.ok(sql.includes(`revoke all on function public.${fn} from public, anon, authenticated;`), fn);
  }
});

test("Oberflaeche: Begleitung am Thema, Team am Thema und in der Uebersicht, Nachfrage auf der Programmseite", () => {
  const staff = code("src/app/(product)/advisor/teams/[programId]/setup/page.tsx");
  assert.match(staff, /getProgramSetupBoard\(client, programId\)/);
  // Seit 09.12.2026 ein Bauteil (auch im Durchgang, Schritt „Founder Setup“).
  assert.match(staff, /<ProgramSetupBoard programId=\{programId\} board=\{board\}/);
  const board = code("src/features/advisor/ProgramSetupBoard.tsx");
  assert.match(board, /addProgramSetupHintAction/);
  assert.match(board, /!board\.statusAllowed \?/);
  assert.match(code("src/app/(product)/teams/[teamId]/setup/[itemKey]/page.tsx"), /getTeamSetupHints\(supabase, teamId, itemKey\)/);
  assert.match(code("src/app/(product)/teams/[teamId]/setup/page.tsx"), /data-setup-open-hints/);
  assert.match(code("src/app/(product)/programm/page.tsx"), /reconsentProgramAction/);
  const thread = code("src/features/teams/SetupHintThread.tsx");
  assert.doesNotMatch(thread, /score|percent|falsch|wrong/i);
  // Rueckwege nur in den eigenen Bereich.
  assert.match(code("src/features/teams/programSetupHintsActions.ts"), /advisor\\\/teams\\\/\[0-9a-f-\]\{36\}\\\/setup\|advisor\\\/teams\\\/\[0-9a-f-\]\{36\}\\\/durchgang\\\?schritt=setup\|teams\\\/\[0-9a-f-\]\{36\}\\\/setup/);
});

test("Modell und Texte", () => {
  const hints = parseSetupHints([{ hint_id: "h", program_id: "p", item_key: "equity", body: "B", created_at: "2026-12-02", author: "Pia", org_name: "Org", resolved: false, replies: [{ reply_id: "r", body: "A", author: "Ben", from_team: true }] }, { nope: true }]);
  assert.equal(hints.length, 1);
  assert.equal(hints[0].replies[0].fromTeam, true);
  for (const loc of ["de", "en"]) {
    const a = JSON.parse(readFileSync(`messages/${loc}/advisor.json`, "utf8"));
    for (const k of ["open", "discussing", "pending", "confirmed"]) assert.equal(typeof a.programSetup.status[k], "string", `${loc} ${k}`);
    assert.match(a.teamProgram.reconsent.text, loc === "de" ? /nie/ : /never/);
    assert.match(a.teamProgram.views.items.setup.hint, loc === "de" ? /ohne Entwürfe/ : /without drafts/);
  }
});
