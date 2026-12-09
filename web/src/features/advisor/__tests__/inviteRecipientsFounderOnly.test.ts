import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * 03.12.2026 (Entscheidung Maria): Eingeladene stehen am Code/Link (Variante B, mit Loeschregel und Hinweis in der Mail),
 * beigetretene Teams je Code/Link sichtbar; Konten aus Code/Link bleiben Founder (DB: founder_only_accounts, pgTAP
 * program_invite_recipients_founder_only.sql). Hier: die Oberflaeche und die Dokumentation.
 */
const code = (path: string) =>
  readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("an jedem Code und Link: wer beigetreten ist und an wen eine Mail ging, einzeln entfernbar", () => {
  const section = code("src/features/advisor/OrgTeamProgramsSection.tsx");
  assert.match(section, /\{entryDetails\("code", entry\.codeId\)\}/);
  assert.match(section, /\{entryDetails\("invite", invite\.inviteId\)\}/);
  assert.match(section, /<form action=\{deleteProgramInviteRecipientAction\}>/);
  assert.match(section, /recipient\.delivered \? "" : ` · \$\{t\("recipientNotDelivered"\)\}`/);
  const page = code("src/app/(product)/advisor/organisation/page.tsx");
  assert.match(page, /tab === "enroll" && canTeams \? await Promise\.all\(\[listProgramInviteRecipients\(client, org\.id\), listProgramEntryTeams\(client, org\.id\)\]\)/);
  assert.match(code("src/features/advisor/teamProgramData.ts"), /client\.rpc\("list_program_invite_recipients"/);
});

test("die Loeschregel laeuft taeglich mit", () => {
  const route = code("src/app/api/cron/connect-suggestions/route.ts");
  assert.match(route, /const invitePurge = await runProgramInvitePurge\(\)/);
  assert.match(route, /invitePurge\.ok &&/);
  assert.match(code("src/features/advisor/programInvitePurge.ts"), /client\.rpc\("purge_program_invite_recipients"\)/);
});

test("nur Founder: die Oberflaeche bietet Advisor nicht an, die Fehlermeldung ist verstaendlich", () => {
  const editor = code("src/features/profile/IdentityEditor.tsx");
  assert.match(editor, /PROFILE_ROLE_OPTIONS\.filter\(\(role\) => !founderOnly \|\| role === "founder"\)/);
  assert.match(editor, /founderOnly \? <p [^>]*data-founder-only>/);
  const basics = code("src/features/profile/ProfileBasicsForm.tsx");
  assert.match(basics, /PROFILE_ROLE_OPTIONS\.filter\(\(role\) => !founderOnly \|\| role === "founder"\)/);
  assert.match(basics, /founderOnly \? null : <input type="hidden" name="roles" value="advisor" \/>/);
  assert.match(code("src/app/(product)/profile/page.tsx"), /founderOnly=\{await isFounderOnlyAccount\(supabase, user\.id\)\}/);
  assert.match(code("src/features/advisor/orgErrors.ts"), /\/founder_only_account\/\.test\(text\)\) return "founder_only"/);
  for (const locale of ["de", "en"]) {
    assert.ok(JSON.parse(readFileSync(`messages/${locale}/capability.json`, "utf8")).identity.founderOnlyHint, locale);
    assert.ok(JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8")).org.errors.founder_only, locale);
  }
});

test("dokumentiert: Datenschutzerklaerung und Hinweise beim Eingeben", () => {
  const privacy = readFileSync("src/app/datenschutz/page.tsx", "utf8");
  assert.match(privacy, /speichern die Adresse zusammen mit dem Datum und ob die Mail zugestellt wurde an diesem Link oder Code/);
  assert.match(privacy, /mindestens 30 Tage alt ist, spätestens zum Programmende/);
  assert.match(privacy, /behält einen Founder-Zugang/);
  assert.doesNotMatch(privacy, /nur für den Versand der Einladung über unseren E-Mail-Dienst und speichern sie nicht/);
  const de = JSON.parse(readFileSync("messages/de/advisor.json", "utf8")).teamProgram;
  assert.match(de.codeMailHint, /spätestens zum Programmende/);
  assert.match(de.inviteEmailHint, /spätestens zum Programmende/);
  assert.doesNotMatch(`${de.codeMailHint} ${de.codeMailSent} ${de.inviteMailSent}`, /nicht gespeichert|speichern wir nicht/);
});

test("nur Founder: auch Startseite und Interessen bieten keinen Advisor-Weg an", () => {
  assert.match(code("src/features/dashboard/areasModel.ts"), /INTEREST_AREAS\.filter\(\(key\) => !\(input\.founderOnly && key === "advise"\)\)/);
  assert.match(code("src/features/profile/InterestsCard.tsx"), /INTEREST_AREAS\.filter\(\(area\) => !\(founderOnly && area === "advise"\)\)/);
  assert.match(code("src/features/profile/ProfileBasicsForm.tsx"), /plans\.filter\(\(planOption\) => !founderOnly \|\| \(planOption !== "advisor" && planOption !== "both"\)\)/);
  const dashboard = code("src/app/(product)/dashboard/page.tsx");
  // Seit 07.12.2026 wird einmal gefragt (frueh, neben den ersten Abfragen) und das Ergebnis an beiden Stellen benutzt.
  assert.equal((dashboard.match(/isFounderOnlyAccount\(supabase, user\.id\)/g) ?? []).length, 1);
  assert.equal((dashboard.match(/await founderOnlyPromise/g) ?? []).length, 2);
});

test("Personen: alle Founder der begleiteten Programme mit Team, Namen erst nach eigener Zustimmung", () => {
  const page = code("src/app/(product)/advisor/teams/page.tsx");
  assert.match(page, /const peopleView = ansicht === "personen";/);
  assert.match(page, /<PeopleList programs=\{programs\} t=\{t\} \/>/);
  // Dieselben Daten wie die Teamliste (get_program_team_checklist): kein eigener Lesezugriff an der Zustimmung vorbei.
  assert.doesNotMatch(page, /\.from\("founder_team_members"\)|\.from\("profiles"\)|person_core/);
  assert.match(page, /member\.consented \? member\.name \|\| t\("peopleNoName"\) : <span[^>]*>\{t\("peopleHidden"\)\}/);
  assert.match(page, /const canOpen = Boolean\(program\.checklist\?\.active && member\.consented && member\.personId\)/);
  for (const locale of ["de", "en"]) {
    const teams = JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8")).programTeams;
    assert.ok(teams.views.people && teams.peopleTitle && teams.peopleNote, locale);
  }
});

test("Durchsicht 03.12.2026: Auswertung passt in die Seite, optionale Schritte sind kein 'fehlt noch', Daten deutsch, Mehrzahl stimmt", () => {
  assert.match(code("src/features/advisor/OrgProgramReport.tsx"), /className="grid min-w-0 gap-5 \[&>\*\]:min-w-0"/);
  const chips = code("src/features/advisor/ProgramTeamChips.tsx");
  assert.match(chips, /!optional\.includes\(step\) && openFor\(checklist, step\)\.length > 0/);
  assert.match(code("src/app/(product)/advisor/teams/page.tsx"), /optional=\{\(flowStatus\.get\(program\.programId\)\?\.steps \?\? \[\]\)\.filter\(\(step\) => !step\.required\)/);
  const dashboard = code("src/app/(product)/advisor/dashboard/page.tsx");
  assert.doesNotMatch(dashboard, /date: entry\.due as string|date: entry\.dueOn,/);
  assert.match(dashboard, /tStart\("tiles\.program\.textNoEvent"/);
  const de = JSON.parse(readFileSync("messages/de/advisor.json", "utf8")).area.start.tiles;
  assert.match(de.follow.text, /\{teams, plural, =1 \{1 Team\}/);
});

test("Coach ohne Recht 'Teams aufnehmen': kein 'Hier nimmst du Teams auf', sondern der Weg zu den eigenen Teams; Personenliste scrollt am Handy", () => {
  const section = code("src/features/advisor/OrgTeamProgramsSection.tsx");
  assert.match(section, /part === "enroll" && canTeams \? \(\s*<p[^>]*>\s*\{t\("enrollOtherWay"\)\}/);
  assert.match(section, /part === "enroll" && !canTeams \? \(\s*<p[^>]*data-enroll-coach>/);
  assert.match(code("src/app/(product)/advisor/teams/page.tsx"), /<div className="mt-4 overflow-x-auto">\s*<table/);
});
