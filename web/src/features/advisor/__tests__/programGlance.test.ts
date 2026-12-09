import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * „Auf einen Blick“ fuer die Begleitung (09.12.2026): dieselbe Uebersicht wie bei den Foundern, aus den Lesern des Programms.
 * Die Begleitung bekommt nie einen Weg auf eine Teamseite und nie eine Karte, die das Programm nicht sehen darf.
 */
const read = (path: string) => readFileSync(path, "utf8");

test("Der Lader liest nur ueber die Leser des Programms - nie ueber die Teamfreigaben der Mitglieder", () => {
  const loader = read("src/features/advisor/programGlanceData.ts") + read("src/features/advisor/programEvaluationData.ts");
  for (const forbidden of ["getTeamValues", "getTeamStrengthsOverview", "loadBetaClarifyItems", "getTeamCapabilityForTeam", "get_team_values", "get_team_strengths_overview", "get_workstyle_team_share_readiness"]) {
    assert.ok(!loader.includes(forbidden), forbidden);
  }
  assert.match(loader, /getProgramLongReportData/);
  assert.match(loader, /getProductTeam/);
  // Welche Karten es gibt, bestimmt die Liste des Programms.
  assert.match(read("src/features/advisor/programGlanceData.ts"), /visible: \{ capability: chapters\.components, venture: chapters\.venture, values: chapters\.values, strengths: chapters\.strengths, setup: chapters\.setup \}/);
});

test("Die Karten: ohne Freigabe des Programms keine Karte, in der Begleitung nur ausdrueckliche Wege, nichts ueber „mich“", () => {
  const glance = read("src/features/teams/TeamGlance.tsx");
  assert.match(glance, /const shows = \(key: "capability" \| "venture" \| "values" \| "strengths" \| "setup"\) => data\.visible\?\.\[key\] !== false;/);
  assert.match(glance, /const to = \(founder: string, key: keyof TeamGlanceStaffLinks\) => \(staff \? \(staffLinks\?\.\[key\] \?\? null\) : founder\);/);
  for (const card of ["capability", "venture", "values", "strengths", "setup"]) assert.match(glance, new RegExp(`\\{shows\\("${card}"\\) \\? \\(`), card);
  // Kein Fuss mit einem festen Teamweg ausser ueber `to(...)` (Team-Ansicht) - und das Beispiel nur fuer Teams.
  assert.match(glance, /\{staff \? null : \(\s*<p className="pc-muted">\s*<Link href="\/align\/beispiel\/team">/);
  assert.match(glance, /\{!staff \? \(<li className="pc-chip pc-line">/);
  // Die zwei einzigen festen Teamwege (Staerken teilen / ansehen) stehen im Zweig fuer das Team, nach dem Zweig der Begleitung.
  assert.equal((glance.match(/href=\{`\$\{base\}\//g) ?? []).length, 2);
  assert.ok(glance.indexOf('to("", "strengths")') < glance.indexOf("href={`${base}/staerken#freigabe`}"));
});

test("Seiten: Auswertung oeffnet „Auf einen Blick“, Stufen-Leiste fuehrt in den Arbeitsplatz, Klaerblatt ohne Teamwege und ohne Setup-Teil", () => {
  const page = read("src/app/(product)/advisor/teams/[programId]/auswertung/page.tsx");
  assert.match(page, /<TeamGlance[\s\S]*?staff\b[\s\S]*?staffLinks=\{\{/);
  assert.doesNotMatch(page, /`\/teams\//);
  assert.match(page, /meta\.views\.includes\("venture_compare"\) \? `\$\{base\}\/vorhaben` : null/);
  assert.match(page, /meta\.views\.includes\("setup"\) \? `\$\{base\}\/setup` : null/);
  const clarify = read("src/app/(product)/advisor/teams/[programId]/klaeren/page.tsx");
  assert.match(clarify, /<KlaerBlatt\s+staff\b/);
  assert.match(clarify, /setup=\{null\}/);
  const sheet = read("src/features/teams/KlaerBlatt.tsx");
  assert.match(sheet, /staff \? null : workstyleSetupHref/);
  assert.match(sheet, /\.filter\(\(g\) => !\(staff && g\.id === "setup"\)\)/);
  assert.match(sheet, /\(!staff && setup\?\.started \? setup\.items : \[\]\)/);
  assert.match(read("src/features/advisor/programTeamNav.ts"), /case "team_compare": return `\/advisor\/teams\/\$\{id\}\/auswertung`;/);
  // Alle vier Stufen haben ihre Adresse im Arbeitsplatz.
  const nav = read("src/features/teams/TeamDepthNav.tsx");
  assert.match(nav, /hrefs\?: Partial<Record<TeamDepth, string>>/);
});

test("Pruefung 09.12.2026: Klaerblatt ohne Faehigkeiten auf der Liste ohne Verantwortung; Nebeneinander ohne Zeilen fuer nicht freigegebene Bereiche; Live-Notiz nicht auf „Notizen“", () => {
  assert.match(read("src/app/(product)/advisor/teams/[programId]/klaeren/page.tsx"), /showDuties=\{chapters\.components\}/);
  assert.match(read("src/features/teams/KlaerBlatt.tsx"), /const dutySource = !showDuties \? null :/);
  assert.match(read("src/features/advisor/programGlanceData.ts"), /hide: \{ values: !chapters\.values, strengths: !chapters\.strengths, venture: !chapters\.venture \}/);
  const sbs = read("src/features/teams/TeamSideBySide.tsx");
  for (const key of ["values", "strengths", "venture"]) assert.ok(sbs.includes(`{data.hide?.${key} ? null : (<>`), key);
  assert.match(read("src/features/advisor/ProgramTeamHeader.tsx"), /active=\{meta\.isActive && active !== "durchgang" && active !== "notes"\}/);
  for (const file of ["src/features/advisor/LiveSessionPanel.tsx", "src/features/advisor/DurchgangTools.tsx"]) assert.match(read(file), /router\.refresh\(\);/, file);
});
