import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * "Vor dem Gründen klären" (30.11.2026): Gesprächsanlässe, keine Wertung, kein Fortschritt; dieselbe Freigabe wie der Teambericht.
 */
const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const VIEW = "src/features/teams/KlaerBlatt.tsx";
const PAGE = "src/app/(product)/teams/[teamId]/klaeren/page.tsx";

test("die Seite liest nur ueber die Teamfreigabe, nur fuer Mitglieder, und faellt ohne Bericht auf das Setup zurueck", () => {
  const page = codeOnly(PAGE);
  assert.match(page, /getProductTeam\(client, teamId\)/);
  assert.match(page, /<TeamUnavailable teamId=\{teamId\} \/>/);
  assert.match(page, /redirect\(buildLoginRedirectPath/);
  assert.match(page, /if \(!home\) return/);
  assert.match(page, /team && team !== "not_ready" \? team : null/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
});

test("kein Fortschritt, keine Zahl ueber das Team, nur Anlaesse - und eine Absprache gilt erst mit Bestaetigung", () => {
  const view = codeOnly(VIEW);
  assert.doesNotMatch(view, /%|percent|prozent|progress|fortschritt|\bscore\b|punktzahl|radar|kompatibel/i);
  assert.match(view, /Kein Test und keine Bewertung/);
  assert.match(view, /bestätigt es danach im Founder Setup/);
  // Nur Themen, die noch nicht abgeschlossen sind.
  assert.match(view, /"open" \|\| item\.displayStatus === "discussing" \|\| item\.displayStatus === "confirmation_pending"/);
  // Je Punkt ein Kaestchen und Platz zum Ausfuellen; die Verweise stehen nicht im Druck.
  assert.match(view, /klb-box/);
  assert.match(view, /klb-line/);
  assert.match(view, /className="no-print klb-link"/);
});

test("der Weg zum Blatt steht im Teambericht und im Team-Langbericht, in beiden Sprachen", () => {
  assert.match(codeOnly("src/app/(product)/teams/[teamId]/workstyle/page.tsx"), /\/teams\/\$\{teamId\}\/klaeren/);
  assert.match(codeOnly("src/features/reporting/langbericht/TeamLangbericht.tsx"), /\/klaeren/);
  for (const locale of ["de", "en"]) {
    assert.ok(JSON.parse(source(`messages/${locale}/report.json`)).workstyle.clarifySheet, locale);
  }
});

test("'Meinen Bericht öffnen' führt zum eigenen Bericht, nicht in den Fragebogen", () => {
  const panel = codeOnly("src/features/reporting/workstyle/TeamReadinessPanel.tsx");
  const own = panel.slice(panel.indexOf("team-your-part-title"), panel.indexOf("team-readiness-title"));
  assert.match(own, /href=\{CURRENT_WORKSTYLE_REPORT_HREF\}/);
  assert.doesNotMatch(own, /CURRENT_WORKSTYLE_HREF\b/);
  // Wer noch kein Arbeitsprofil hat, geht weiterhin in den Fragebogen.
  assert.match(panel, /completeWorkstyle[\s\S]*|CURRENT_WORKSTYLE_HREF/);
});
