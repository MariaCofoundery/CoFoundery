import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Probelauf HIT Campus (05.12.2026): Lea kam ueber eine normale Team-Einladung in ein Team, das schon im Programm war, und hat nie
 * zugestimmt - das Team wartete, ohne dass es jemand merkte. Dazu Tims Rueckmeldungen: Wartezustaende, Code-Kreislauf, Einladen.
 * Zugestimmt wird nie still: Der Hinweis fuehrt nur zur Seite mit der genauen Liste.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

test("Fehlende Zustimmung: Hinweis auf Start und Teamseite, führt nur zur Liste, stimmt nie selbst zu", () => {
  const card = code("src/features/advisor/ProgramConsentPending.tsx");
  assert.match(card, /programs\.filter\(\(program\) => !program\.iApproved && \(!teamId \|\| program\.teamId === teamId\)\)/);
  assert.match(card, /href=\{`\/programm#programm-\$\{program\.programId\}`\}/);
  assert.doesNotMatch(card, /consent_team_program|consentTeamProgramAction|<form/, "keine Zustimmung im Hinweis");
  const dashboard = code("src/app/(product)/dashboard/page.tsx");
  assert.match(dashboard, /<ProgramConsentPending programs=\{allMyPrograms\} \/>/);
  assert.doesNotMatch(dashboard, /ProgramConsentPending programs=\{myPrograms\}/, "auch wartende Programme, nicht nur laufende");
  assert.match(code("src/app/(product)/teams/[teamId]/page.tsx"), /<ProgramConsentPending programs=\{myTeamPrograms\} teamId=\{teamId\} \/>/);
  assert.match(code("src/app/(product)/programm/page.tsx"), /id=\{`programm-\$\{program\.programId\}`\}/);
  for (const locale of ["de", "en"]) {
    const t = json(`messages/${locale}/advisor.json`).teamProgram.consentPending;
    assert.ok(t.title && t.text.includes("{org}") && t.button, locale);
  }
});

test("Organisation: wer schon zugestimmt hat, steht mit Namen da; wartende Teams lassen sich öffnen; nur passende Reiter", () => {
  const chips = code("src/features/advisor/ProgramTeamChips.tsx");
  assert.match(chips, /checklist\.members\.filter\(\(m\) => m\.consented && m\.name\)/);
  assert.match(chips, /t\("consentDone", \{ names: agreed\.join\(", "\) \}\)/);
  const list = code("src/app/(product)/advisor/teams/page.tsx");
  assert.doesNotMatch(list, /\{closed \? \(\s*<span>\{program\.teamName/, "auch wartende Teams sind verlinkt");
  // Seit 17.12.2026 steht die Regel in programTeamTabKeys (Kopf der Teamseite und Leiste nutzen sie gemeinsam).
  assert.match(code("src/features/advisor/ProgramTeamHeader.tsx"), /programTeamTabKeys\(meta\.views, meta\.isActive\)/);
  assert.match(code("src/features/advisor/programTeamNav.ts"), /if \(!isActive\) return \["overview", "notes"\];/);
  assert.equal(json("messages/de/advisor.json").programTeams.chips.consentDone, "Zugestimmt: {names}");
  // Die Datenbank liefert Namen nur von denen, die zugestimmt haben - das bleibt so.
  assert.match(readFileSync("../supabase/migrations/20270525120000_program_views.sql", "utf8"), /'name', case when c\.founder_user_id is not null then/);
});

test("Tims Rückmeldungen: Wartezustände, Code-Kreislauf, Einladen", () => {
  const codePage = code("src/app/(product)/programm/code/[code]/page.tsx");
  assert.match(codePage, /pendingLabel=\{t\("newTeamCreating"\)\}/);
  assert.match(codePage, /pendingLabel=\{t\("joinPending"\)\}/);
  assert.match(codePage, /const alreadyIn = notice \? \(await getMyTeamPrograms\(supabase\)/);
  assert.match(codePage, /<details className="group mt-5" open=\{!alreadyIn\}>/);
  assert.match(code("src/app/(product)/programm/page.tsx"), /<details className="mt-6" open=\{programs\.length === 0 \|\| query\.code === "invalid"\} data-program-code-entry>/);
  const values = code("src/features/values/ValuesEditor.tsx");
  assert.match(values, /<SubmitButton label=\{copy\.save\} pendingLabel=\{copy\.saving\}/);
  assert.doesNotMatch(values, /<button type="submit"/);
  const chipsField = code("src/features/advisor/EmailChipsField.tsx");
  assert.match(chipsField, /addedLabel && emails\.length > 0 \?/);
  assert.match(code("src/features/dashboard/CoFounderInviteForm.tsx"), /addedLabel=\{t\("many\.added"\)\}/);
  // Eine getippte, noch nicht hinzugefuegte Adresse geht beim Senden mit - das war schon so und bleibt so.
  assert.match(code("src/features/dashboard/CoFounderInviteForm.tsx"), /form\.get\("emailDraft"\)/);
  for (const locale of ["de", "en"]) {
    const a = json(`messages/${locale}/advisor.json`).teamProgram;
    for (const key of ["newTeamCreating", "joinPending", "codeAlreadyInTitle", "codeAlreadyInText", "codeAlreadyInLink", "codeAlreadyInAnother", "codeEntryAnother"]) assert.ok(a[key], `${locale} ${key}`);
    assert.ok(json(`messages/${locale}/dashboard.json`).coFounderInviteForm.many.added, `${locale} added`);
    assert.ok(json(`messages/${locale}/profile.json`).values.saving, `${locale} saving`);
  }
});

test("EL-01: Lesehilfe in Klammern nur in der Anzeige, eingefrorener Fragetext und Fassung bleiben", () => {
  const display = code("src/features/instruments/workstyle/display.ts");
  assert.match(display, /"EL-01": \{\s*de: \{ A: "Direkt mit etwas Kleinem starten, später gegebenenfalls korrigieren\.", B: "Erst genauer planen, dann loslegen\." \}/);
  assert.match(code("src/features/instruments/workstyle/WorkstyleQuestion.tsx"), /workstyleAlternativeHint\(item, alternative\.option_id, locale\)/);
  const manifest = json("docs/founder-workstyle-pretest-8.5a-v5.json");
  const el01 = manifest.items.find((item: { item_key: string }) => item.item_key === "EL-01");
  assert.equal(el01.alternatives[0].label, "Ich teste erst eine kleine Variante in der Praxis, bevor ich mich festlege.");
  assert.equal(el01.item_version, "v5.0");
});

test("Persönliche Notiz vor dem ersten Fragebogen: hervorgehoben, nichts zum Schließen, nur für Neue", () => {
  const flow = code("src/features/instruments/workstyle/WorkstyleV5Flow.tsx");
  // Die Notiz steht im Startformular, das nur ohne begonnene Sitzung erscheint (seit 28.12.2026 gibt es keine fruehere Fassung mehr).
  assert.match(flow, /<aside [^>]*data-workstyle-welcome-note>/);
  assert.doesNotMatch(flow, /previousVersion/);
  const note = flow.slice(flow.indexOf("data-workstyle-welcome-note"), flow.indexOf("</aside>"));
  assert.doesNotMatch(note, /<button|onClick|dismiss|schließen/i, "keine Schließen-Pflicht");
  assert.ok(flow.indexOf("data-workstyle-welcome-note") < flow.indexOf('t("lets_begin")'));
  for (const locale of ["de", "en"]) {
    const t = json(`messages/${locale}/workstyleFlow.json`);
    for (const key of ["welcome_note_title", "welcome_note_text", "welcome_note_story", "welcome_note_signature", "welcome_note_greeting", "each_response_saved_private"]) assert.ok(t[key], `${locale} ${key}`);
  }
  assert.match(json("messages/de/workstyleFlow.json").welcome_note_story, /gönn dir zwischendurch auch Pausen/);
  assert.doesNotMatch(json("messages/de/workstyleFlow.json").welcome_note_story, /Papa|Miete/, "Marias Wunsch 07.12.2026");
});
