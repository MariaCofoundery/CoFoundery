import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { programLongReportChapters } from "@/features/advisor/programLongReportModel";

/**
 * Der ausfuehrliche Bericht fuer die Begleitung (02.12.2026): nur lesen, nur Kapitel auf der Liste des Programms, nur ueber die Leser
 * des Programms - nie ueber die Teamfreigaben der Mitglieder, nie mit Wegen ins Team.
 */
const code = (path: string) =>
  readFileSync(path, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const PAGE = "src/app/(product)/advisor/teams/[programId]/teamvergleich/ausfuehrlich/page.tsx";
const DATA = "src/features/advisor/programLongReportData.ts";
const VIEW = "src/features/reporting/langbericht/TeamLangbericht.tsx";

test("Kapitel nur fuer Bereiche auf der Liste", () => {
  assert.deepEqual(programLongReportChapters(["team_compare"]), { components: false, strengths: false, values: false, venture: false, setup: false });
  assert.deepEqual(programLongReportChapters(["team_compare", "capability", "direction", "values", "venture_compare", "setup"]), { components: true, strengths: true, values: true, venture: true, setup: true });
  // Das eigene Vorhaben einer Person ("venture") ist nicht der Vorhaben-Vergleich des Teams.
  assert.equal(programLongReportChapters(["team_compare", "venture"]).venture, false);
  assert.equal(programLongReportChapters(["team_compare", "strengths"]).strengths, true);
});

test("die Seite gibt es nur mit Teamvergleich, sie liest ueber das Programm und zeigt nur, was freigegeben ist", () => {
  const page = code(PAGE);
  assert.match(page, /!meta\.views\.includes\("team_compare"\)\) notFound\(\)/);
  assert.match(page, /checklist\.active \? await getProductTeam\(client, meta\.teamId\) : null/);
  assert.match(page, /audience="staff"/);
  assert.match(page, /show=\{data\.chapters\}/);
  // Vereinbarungen nur ueber das Programm.
  assert.match(page, /setup: data\.chapters\.setup \? data\.confirmedSetup : \[\]/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  // Nie die Teamleser der Mitglieder.
  for (const reader of [/getTeamValues/, /getTeamStrengthsOverview/, /loadBetaClarifyItems/, /founder_team_members/, /saveProductSnapshot/])
    assert.doesNotMatch(`${page}\n${code(DATA)}`, reader);
});

test("die Leser fragen nur, was auf der Liste steht", () => {
  const data = code(DATA);
  assert.match(data, /has\("strengths"\) \? Promise\.all\(input\.members\.map\(\(m\) => getProgramPersonStrengths/);
  assert.match(data, /has\("direction"\)\s*\?[\s\S]*get_advisor_person_direction/);
  assert.match(data, /has\("values"\) \? Promise\.all\(input\.members\.map\(\(m\) => getProgramPersonValues/);
  assert.match(data, /has\("venture_compare"\) \? loadBetaComparison/);
  assert.match(data, /has\("setup"\) \? getProgramConfirmedSetup/);
});

test("fuer die Begleitung: keine Wege ins Team, ein Hinweis zur Ansprache, keine Bewertung", () => {
  const view = code(VIEW);
  assert.match(view, /const noLinks = example \|\| staff;/);
  assert.match(view, /finding\.kind !== "insufficient" && !noLinks/);
  assert.doesNotMatch(view, /className=\{example \? "hidden" : "no-print"\}/, "jede Link-Zeile beachtet noLinks");
  assert.match(view, /data-staff-frame/);
  assert.match(view, /keine Grundlage, um ein Team zu bewerten oder auszuwählen/);
  for (const chapter of ["components", "strengths", "values", "venture", "setup"]) assert.match(view, new RegExp(`sees\\("${chapter}"\\) \\? \\(`), chapter);
});

test("Stufen-Leiste (Kurz, Je Thema, Ausfuehrlich, Klaeren) auf allen Auswertungsseiten der Begleitung (seit 09.12.2026 statt Kurzfassung | Ausfuehrlich)", () => {
  assert.match(code("src/app/(product)/advisor/teams/[programId]/teamvergleich/page.tsx"), /<TeamDepthNav teamId=\{meta\.teamId\} current="topic"/);
  assert.match(code(PAGE), /<TeamDepthNav teamId=\{meta\.teamId\} current="full"/);
  assert.match(code("src/app/(product)/advisor/teams/[programId]/auswertung/page.tsx"), /<TeamDepthNav teamId=\{meta\.teamId\} current="short"/);
  assert.match(code("src/app/(product)/advisor/teams/[programId]/klaeren/page.tsx"), /<TeamDepthNav teamId=\{meta\.teamId\} current="clarify"/);
});

test("Kurzfassung und ausfuehrlicher Bericht der Begleitung in der dritten Person, das Team bleibt bei der Ihr-Form", () => {
  const short = code("src/app/(product)/advisor/teams/[programId]/teamvergleich/page.tsx");
  assert.match(short, /audience="staff"/);
  // Vereinbarungen auch in der Kurzfassung nur ueber das Programm, kein Weg ins Founder Setup des Teams.
  assert.match(short, /meta\.views\.includes\("setup"\) \? await getProgramConfirmedSetup\(client, programId\) : \[\]/);
  assert.match(short, /setup_available: false/);
  assert.doesNotMatch(code("src/app/(product)/teams/[teamId]/workstyle/page.tsx"), /audience="staff"/);
  assert.doesNotMatch(code("src/app/(product)/teams/[teamId]/langbericht/page.tsx"), /audience="staff"/);
  const report = code("src/features/reporting/workstyle/TeamWorkstyleReport.tsx");
  assert.match(report, /teamAreaFinding\(members, area\.key, locale, audience\)/);
  assert.match(report, /<TeamWorkstyleSummary [^>]*audience=\{audience\}/);
  assert.match(report, /<ComponentTable [^>]*audience=\{audience\}/);
  assert.match(report, /team\.setup_available && !staff &&/);
  const view = code(VIEW);
  assert.match(view, /teamAreaFinding\(members, area\.key, locale, audience\)/);
  assert.match(view, /Frage ans Team/);
  for (const locale of ["de", "en"]) {
    const frame = JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8")).programTeams.workspace.compareFrame;
    assert.doesNotMatch(frame, /Ihr-Form|addresses the team directly/, locale);
  }
});
