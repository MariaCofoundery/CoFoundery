import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Umbau „Ziele & Aufgaben“ und „Notizen“ (04.12.2026, Skizze https://claude.ai/artifact/3yEA2JEskWZNJn1XhMFFt9, von Maria abgenommen):
 * kein „Stand im Programm“ mehr, Gespraech zum Stand, Programmprofil und „Zum Team“ in der Uebersicht, Verlaengern, Stammdaten und
 * Freigaben im eingeklappten Bereich „Verwaltung“, Unterreiter als Textreiter, Notizen ohne zweite Reihe, ohne „← Zur Organisation“.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const OLD = "src/app/(product)/advisor/programm/[programId]/page.tsx";
const OVERVIEW = "src/app/(product)/advisor/teams/[programId]/page.tsx";

test("Alte Seite: nur Ziele, Aufgaben, Meilensteine, Updates, Erfolge und Notizen; keine Zurück-Links, keine Marke, kein Stand im Programm", () => {
  const page = code(OLD);
  assert.doesNotMatch(page, /ProgramExtensionForOrg|ProgramOrgDataForm|TeamAccessList|ProgramProfileView|ProgramCheckIn|ProgramOverviewTiles/);
  assert.doesNotMatch(page, /backToOrg|statusActive|contactsLabel|tw\("stand"\)/);
  assert.match(page, /const requestedTab = [^;]*: "ziele"/);
  assert.match(page, /\["ziele", t\("tabGoals"\)\],\s*\["aufgaben", t\("tabTasks"\)\],\s*\["meilensteine", t\("tabMilestones"\)\],\s*\["updates", t\("tabUpdates"\)\]/);
  assert.match(page, /sub=\{onNotes \? undefined :/, "Notizen ohne zweite Reihe");
  assert.match(page, /const opensWhileWaiting = tab === "notizen"/);
  // Die beiden Links unter den Reitern gibt es nur bei der Arbeit, nicht bei den Notizen.
  assert.match(page, /\{onNotes \? null : \(\s*<nav aria-label=\{t\("teamLinks"\)\}/);
  assert.match(readFileSync("src/features/advisor/programTeamNav.ts", "utf8"), /case "work": return `\/advisor\/programm\/\$\{id\}\?tab=ziele`/);
});

test("Übersicht: Gespräch zum Stand, Programmprofil, Zum Team und die eingeklappte Verwaltung; ohne Zugehörigkeit fehlen nur diese Teile", () => {
  const page = code(OVERVIEW);
  assert.match(page, /<ProgramCheckIn programId=\{programId\}/);
  assert.match(page, /<ProgramProfileView profile=\{profile\} \/>/);
  assert.match(page, /data-team-info/);
  assert.match(page, /t\("overview\.teamInfoTitle"\)/);
  assert.match(page, /<ProgramTeamAdmin/);
  assert.match(page, /open=\{Boolean\(query\.extension \|\| query\.verwaltung\)\}/);
  assert.match(page, /findMyProgram\(client, programId\)/);
  assert.match(page, /\{found \? \(/, "ohne Organisation fehlen nur diese Teile");
  const admin = code("src/features/advisor/ProgramTeamAdmin.tsx");
  assert.match(admin, /<details id="verwaltung" open=\{open\}/);
  assert.match(admin, /\{active \? <ProgramExtensionForOrg/);
  assert.match(admin, /\{active && orgData \? <ProgramOrgDataForm/);
  assert.match(admin, /<TeamAccessList/);
  assert.doesNotMatch(admin, /\{active \? <TeamAccessList|\{active && .*TeamAccessList/, "Freigaben gibt es auch vor der Zustimmung");
  // Auch im Wartezustand kommt die Verwaltung (Freigaben).
  assert.match(page, /\{admin\}\s*<\/main>/);
});

test("Rückwege: Speichern springt in die Übersicht, alte Adressen leiten weiter", () => {
  const actions = code("src/features/advisor/teamProgramActions.ts");
  assert.match(actions, /\/\^\\\/advisor\\\/teams\\\/\[0-9a-f-\]\{36\}\(\\\?verwaltung=1\)\?\$\/\.test\(text\)/);
  assert.match(actions, /const back = `\/advisor\/teams\/\$\{encodeURIComponent\(programId\)\}\?verwaltung=1`;/);
  assert.match(actions, /const back = `\/advisor\/teams\/\$\{programId\}\?verwaltung=1`;/);
  assert.equal((actions.match(/const back = `\/advisor\/teams\/\$\{encodeURIComponent\(programId\)\}`;/g) ?? []).length, 2, "Verlängern vorschlagen und zurückziehen");
  const old = code(OLD);
  assert.match(old, /if \(tabParam === "freigaben"\) redirect/);
  assert.match(old, /if \(query\.extension\) redirect/);
});

test("Reiter: Unterreiter als unterstrichene Textreiter, Kopf bleibt Pillen, Beschriftungen in beiden Sprachen", () => {
  const header = code("src/features/advisor/ProgramTeamHeader.tsx");
  assert.match(header, /border-b-2 px-0\.5 text-small font-semibold/);
  assert.doesNotMatch(header, /rounded-full border px-3\.5/);
  assert.match(header, /rounded-full px-4 text-small font-medium/);
  const nav = code("src/features/advisor/ScrollingTabNav.tsx");
  assert.match(nav, /subnav \? "mt-6 gap-6 border-b border-line" : "gap-2"/);
  for (const locale of ["de", "en"]) {
    const t = json(`messages/${locale}/advisor.json`);
    for (const key of ["teamInfoTitle", "adminTitle", "adminText"]) assert.ok(String(t.programTeams.overview[key]).length > 3, `${locale} ${key}`);
  }
  const de = json("messages/de/advisor.json").teamProgram;
  assert.equal(de.teamTasks, "Interne Aufgaben zum Team");
  assert.equal(de.teamDates, "Termine & Teilnahme");
  assert.equal(json("messages/en/advisor.json").teamProgram.teamTasks, "Internal tasks for this team");
});
