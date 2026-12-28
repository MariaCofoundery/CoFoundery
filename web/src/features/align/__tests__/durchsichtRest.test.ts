import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/** Durchsicht 30.11.2026, letzte offene Punkte: offene Verantwortung aus einer Regel, ein Bauteil für "wartet noch". */
const read = (path: string) => readFileSync(path, "utf8");

test("offene Verantwortung: Startseite, Klärblatt und Langbericht nutzen dieselbe Regel und dieselbe Anzahl", () => {
  assert.match(read("src/features/reporting/workstyle/ComponentMatrix.tsx"), /(?:export )?const OPEN_RESPONSIBILITY_LIMIT = 6;/);
  for (const file of ["src/features/teams/teamGlanceData.ts", "src/features/teams/KlaerBlatt.tsx", "src/features/reporting/langbericht/TeamLangbericht.tsx"]) {
    const code = read(file);
    assert.match(code, /openResponsibilityList\(/, file);
    assert.doesNotMatch(code, /openResponsibilityRows\(|\.slice\(0, [56]\)\.map\(\(id\)/, file);
  }
  // Ohne gemeinsamen Teambericht nimmt das Klärblatt dieselbe Quelle wie die Startseite und sagt, wie viele bisher geteilt haben.
  assert.match(read("src/app/(product)/teams/[teamId]/klaeren/page.tsx"), /getTeamCapabilityForTeam\(client, teamId, user\.id/);
  assert.match(read("src/features/teams/KlaerBlatt.tsx"), /bisher von \$\{capability\.contributing\} von \$\{capability\.memberCount\} geteilt/);
});

test("wartet noch: ein Bauteil, ein Hauptknopf, kein Fehlerton", () => {
  const notice = read("src/features/ui/WaitingNotice.tsx");
  assert.equal((notice.match(/<Link/g) ?? []).length, 1, "genau ein Knopf");
  for (const file of ["src/app/(product)/teams/[teamId]/vorhaben-beta/page.tsx", "src/app/(product)/teams/[teamId]/workstyle/page.tsx"]) {
    assert.match(read(file), /<WaitingNotice/, file);
  }
  for (const loc of ["de", "en"]) {
    const title = JSON.parse(read(`messages/${loc}/ventureBeta.json`)).report.notReadyTitle as string;
    assert.doesNotMatch(title, /nicht verfügbar|not available/i, loc);
  }
});
