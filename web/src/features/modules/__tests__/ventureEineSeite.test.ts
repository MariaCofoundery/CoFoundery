import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Eine Seite fuers Vorhaben (09.12.2026, Skizze https://claude.ai/artifact/NmtaxBVh7GnhMLuSdac6Fc): der Vorhaben-Vergleich ist die Stufe „Je Thema“,
 * mit demselben Stundenbild wie Bericht und Durchgang; die Kacheln fuehren zu den Themen; die Stufen-Leiste verbindet Kurz, Ausfuehrlich, Klaeren.
 */
const read = (path: string) => readFileSync(path, "utf8");
const report = read("src/features/modules/ui/BetaTeamReport.tsx");

test("Ein Stundenbild ueberall: der Vergleich zeigt HoursGrid statt des alten Diagramms, die Stundenfragen nicht doppelt", () => {
  assert.match(report, /const hoursGrid = hoursGridFromResults\(\[\.\.\.results\], locale\);/);
  assert.match(report, /if \(result\.itemId === "C09" && hoursGrid\) \{[\s\S]*?<HoursGrid grid=\{hoursGrid\} locale=\{locale\} staff=\{readOnly\} \/>/);
  assert.match(report, /new Set\(\["C07", "C08", "C12"\]\)/);
  assert.match(report, /group\.itemIds\.filter\(\(id\) => !IN_HOURS_GRID\.has\(id\)\)/);
  assert.match(report, /!\(result\.itemId === "C09" && hoursGrid\)/, "keine zweite Luecken-Liste unter dem Stundenbild");
});

test("Die Kacheln oben fuehren zu ihrem Thema; Stufen-Leiste auf der Seite des Teams und der Begleitung", () => {
  assert.match(report, /<a href=\{`#report-\$\{tile\.key\}`\}[^>]*data-report-map-link>/);
  const team = read("src/app/(product)/teams/[teamId]/vorhaben-beta/page.tsx");
  assert.match(team, /<TeamDepthNav teamId=\{teamId\} current="topic"[^>]*topic: `\/teams\/\$\{encodeURIComponent\(teamId\)\}\/vorhaben-beta`, full: `\/teams\/\$\{encodeURIComponent\(teamId\)\}\/langbericht#s5`/);
  const staff = read("src/app/(product)/advisor/teams/[programId]/vorhaben/page.tsx");
  assert.match(staff, /meta\.views\.includes\("team_compare"\) \? \(/, "Ausfuehrlich und Klaeren gibt es fuer die Begleitung nur mit Teamvergleich");
  assert.match(staff, /topic: `\/advisor\/teams\/\$\{encodeURIComponent\(programId\)\}\/vorhaben`/);
  assert.doesNotMatch(staff, /`\/teams\//, "die Begleitung bekommt keinen Weg auf Teamseiten");
});
