import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { programTeamHref } from "@/features/advisor/programTeamNav";

/**
 * Team-Arbeitsplatz der Begleitung (02.12.2026, Konzept https://claude.ai/artifact/KbtFdMsfXgKiEvvTMCskP6): eine Seite je Team, ein Kopf,
 * feste Reiter; der Teamvergleich bleibt im Rahmen der Begleitung; nur lesen.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Alle Reiter fuehren in den Arbeitsplatz, keiner mehr in die Founder-Ansicht", () => {
  assert.equal(programTeamHref("p", "team_compare"), "/advisor/teams/p/auswertung", "die Auswertung oeffnet mit „Auf einen Blick“ (09.12.2026)");
  assert.equal(programTeamHref("p", "durchgang"), "/advisor/teams/p/durchgang");
  assert.equal(programTeamHref("p", "setup"), "/advisor/teams/p/setup");
  assert.equal(programTeamHref("p", "people"), "/advisor/teams/p/personen");
  for (const tab of ["overview", "durchgang", "team_compare", "venture_compare", "people", "setup", "tools", "work", "notes"] as const) {
    assert.match(programTeamHref("p", tab), /^\/advisor\//, tab);
  }
  const overview = code("src/app/(product)/advisor/teams/[programId]/page.tsx");
  assert.doesNotMatch(overview, /\/teams\/\$\{meta\.teamId\}\/workstyle/);
  assert.doesNotMatch(overview, /\/advisor\/programm\/\$\{programId\}\?tab=setup/);
});

test("Ein Kopf auf allen Teamseiten; die fruehere zweite Seite leitet weiter und traegt denselben Kopf", () => {
  for (const page of ["page.tsx", "teamvergleich/page.tsx", "personen/page.tsx", "setup/page.tsx", "werkzeuge/page.tsx", "vorhaben/page.tsx", "person/[userId]/page.tsx"]) {
    assert.match(code(`src/app/(product)/advisor/teams/[programId]/${page}`), /<ProgramTeamHeader /, page);
  }
  const old = code("src/app/(product)/advisor/programm/[programId]/page.tsx");
  // Seit 04.12.2026 gibt es „Stand im Programm“ nicht mehr: ohne Reiter und mit ?tab=overview geht es in die Uebersicht, Freigaben und
  // Rueckmeldungen zum Verlaengern in deren Verwaltung.
  assert.match(old, /if \(!tabParam \|\| tabParam === "overview"\) redirect\(programTeamHref\(programId, "overview"\)\)/);
  assert.match(old, /if \(tabParam === "freigaben"\) redirect\(`\$\{programTeamHref\(programId, "overview"\)\}\?verwaltung=1#verwaltung`\)/);
  assert.match(old, /if \(query\.extension\) redirect\(`\$\{programTeamHref\(programId, "overview"\)\}\?extension=/);
  assert.match(old, /if \(tabParam === "setup"\) redirect\(programTeamHref\(programId, "setup"\)\)/);
  assert.match(old, /<ProgramTeamHeader/);
});

test("Teamvergleich im Arbeitsplatz: nur lesen, nur mit Bereich, keine Knoepfe des Teams", () => {
  const page = code("src/app/(product)/advisor/teams/[programId]/teamvergleich/page.tsx");
  assert.match(page, /!meta\.views\.includes\("team_compare"\)\) notFound\(\)/);
  assert.match(page, /canDiscuss=\{false\}/);
  assert.doesNotMatch(page, /saveProductSnapshot|langbericht|FeedbackMoment/);
  // Die Stufen-Leiste fuehrt nur in den Arbeitsplatz (seit 09.12.2026), nie auf eine Teamseite.
  assert.doesNotMatch(page, /`\/teams\//);
  // Auf der Founder-Seite haelt nur das Team einen Stand fest.
  assert.match(code("src/app/(product)/teams/[teamId]/workstyle/page.tsx"), /const snapshotForm = !snapshot && membership \?/);
});
