import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parseProgramNotes, parseTeamProgramNotes } from "@/features/advisor/programNotesData";

/**
 * Notizblock der Begleitung (09.12.2026, Skizze https://claude.ai/artifact/BoDTfeYWpEgksNXhCucu7c): Zettel mit drei Sichtbarkeiten, getrennte Vertraege,
 * nichts wird still geteilt. Die Datenbank prueft alles (Migration 20270622120000); hier stehen die Zusagen im Code.
 */
const read = (path: string) => readFileSync(path, "utf8");
const sql = read("../supabase/migrations/20270622120000_program_notes_board.sql").replace(/^\s*--.*$/gm, "");

test("Datenbank: nur Funktionen, eigene Zettel direkt lesbar (Export), Standard „nur ich“, „Team“ nur fuer Mitglieder bei laufendem Programm", () => {
  assert.match(sql, /visibility text not null default 'me' check \(visibility in \('me', 'org', 'team'\)\)/);
  assert.match(sql, /revoke all on public\.program_notes from anon, authenticated;/);
  assert.match(sql, /create policy program_notes_select_own on public\.program_notes for select to authenticated using \(author_user_id = auth\.uid\(\)\);/);
  assert.doesNotMatch(sql, /for (insert|update|delete) to authenticated/, "geschrieben wird nur ueber Funktionen");
  // Begleitung: eigene oder org/team bei Programmen, zu denen man Notizen fuehren darf - nie fremde „nur ich“.
  assert.match(sql, /n\.author_user_id = auth\.uid\(\)\s*or \(n\.visibility in \('org', 'team'\) and public\.can_keep_program_notes\(n\.program_id\)\)/);
  // Team: nur „team“, nur aktuelle Mitglieder, nur laufende Programme.
  assert.match(sql, /where n\.visibility = 'team'/);
  assert.match(sql, /p\.status <> 'ended'/);
  assert.match(sql, /exists \(select 1 from public\.founder_team_members m where m\.team_id = p_team_id and m\.user_id = auth\.uid\(\)\)/);
  // Aendern nur eigene Zettel; „Team“ benachrichtigt das Team.
  assert.match(sql, /where id = p_note_id and author_user_id = auth\.uid\(\) and public\.can_keep_program_notes\(program_id\)/);
  assert.match(sql, /if p_visibility = 'team' and v_was <> 'team' then perform public\.notify_team_program_note\(v_note\); end if;/);
  // Programmende loescht, alte Notizen werden Zettel „Frühere Notizen“ (nur ich) und verschwinden aus der alten Tabelle.
  assert.match(sql, /delete from public\.program_notes where program_id = new\.id;/);
  assert.match(sql, /'me', 'Frühere Notizen', n\.body/);
  assert.match(sql, /delete from public\.advisor_private_notes where program_id is not null;/);
  assert.match(sql, /'program_note_shared'\n\]::text\[\]\)\);/);
});

test("Lesen: Zettel und Team-Zettel werden sauber gelesen, Unbekanntes faellt auf „nur ich“", () => {
  const [note] = parseProgramNotes([{ id: "n1", program_id: "p1", team_id: "t1", team_name: "Süßmäuse", visibility: "laut", topic: "", body: "Text", done: true, created_at: "2026-12-09T10:00:00Z", author: "Maria", is_mine: true }]);
  assert.equal(note!.visibility, "me");
  assert.equal(note!.topic, null);
  assert.equal(note!.done, true);
  assert.deepEqual(parseProgramNotes([{ id: 1 }]), []);
  assert.equal(parseTeamProgramNotes([{ id: "x", topic: "Zeit", body: "B", shared_at: "2026-12-09T10:00:00Z", author: "Maria", org_name: "HIT" }])[0]!.orgName, "HIT");
});

test("Oberflaeche: Notizblock ueber alle Teams und je Team, Teilen mit Rueckfrage, Team-Ansicht auf der Teamseite, Export", () => {
  const board = read("src/features/advisor/NotesBoard.tsx");
  assert.match(board, /data-share-note/);
  assert.match(board, /Alle im Team sehen den Zettel ab jetzt auf ihrer Teamseite und bekommen eine Nachricht/);
  assert.match(board, /\{note\.isMine \? \(/, "aendern kann nur, wer ihn geschrieben hat");
  assert.match(board, /defaultChecked=\{vis === current\}/);
  assert.match(read("src/app/(product)/advisor/teams/page.tsx"), /const notesView = ansicht === "notizen";/);
  assert.match(read("src/app/(product)/advisor/programm/[programId]/page.tsx"), /<NotesBoard[\s\S]*?single/);
  assert.match(read("src/features/advisor/AdvisorNotebook.tsx"), /\{hideNote \? null : \(/);
  const team = read("src/app/(product)/teams/[teamId]/page.tsx");
  assert.match(team, /<TeamConversationNotes notes=\{await conversationNotesPromise\}/);
  assert.match(read("src/features/teams/TeamConversationNotes.tsx"), /id="gespraeche"/);
  assert.match(read("src/features/account/accountExport.ts"), /\{ table: "program_notes", column: "author_user_id" \}/);
  assert.match(read("src/features/advisor/programNotesActions.ts"), /advisor\\\/teams\\\?ansicht=notizen/);
  for (const locale of ["de", "en"]) {
    assert.ok(JSON.parse(read(`messages/${locale}/notices.json`)).kinds.program_note_shared, locale);
    const live = JSON.parse(read(`messages/${locale}/advisor.json`)).programTeams.live;
    for (const key of ["visLabel", "visMe", "visOrg", "visTeam", "visTeamInfo"]) assert.ok(live[key], `${locale} ${key}`);
  }
});

test("Paket 2: Zettel → Aufgabe (Sichtbarkeit aus der Datenbank, nie aus dem Formular) und Team-Zettel → Entwurf im Founder Setup", () => {
  const actions = read("src/features/advisor/programNotesActions.ts");
  assert.match(actions, /export async function noteToTaskAction/);
  assert.match(actions, /client\.rpc\("list_program_notes", \{ p_program_id: programId \}\)/, "der Zettel wird neu gelesen");
  assert.match(actions, /p_visibility: note\.visibility === "team" \? "shared" : "private"/);
  assert.doesNotMatch(actions.slice(actions.indexOf("noteToTaskAction")), /formData\.get\("visibility"\)/, "die Sichtbarkeit kommt nie aus dem Formular");
  assert.match(read("src/features/advisor/NotesBoard.tsx"), /data-note-to-task/);
  // Team: Thema waehlen, die Setup-Uebersicht leitet weiter, das Thema setzt den Zettel als Entwurf ins Gespraechsfeld - nichts wird gespeichert.
  const team = read("src/features/teams/TeamConversationNotes.tsx");
  assert.match(team, /<form method="get" action=\{`\/teams\/\$\{encodeURIComponent\(teamId\)\}\/setup`\}/);
  const overview = read("src/app/(product)/teams/[teamId]/setup/page.tsx");
  assert.match(overview, /isFounderSetupItemKey\(thema\)\) redirect\(`\/teams\/\$\{encodeURIComponent\(teamId\)\}\/setup\/\$\{thema\}\?notiz=\$\{notiz\}#discussion`\)/);
  const item = read("src/app/(product)/teams/[teamId]/setup/[itemKey]/page.tsx");
  assert.match(item, /getTeamProgramNotes\(supabase, teamId\)/, "nur Zettel, die das Team sehen darf");
  assert.match(item, /initialBody=\{handoff\?\.draft \?\? noteDraft \?\? ""\}/);
});
