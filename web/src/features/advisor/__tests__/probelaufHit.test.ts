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
  assert.match(code("src/features/advisor/ProgramTeamHeader.tsx"), /!meta\.isActive \? \["overview", "notes"\]/);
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
