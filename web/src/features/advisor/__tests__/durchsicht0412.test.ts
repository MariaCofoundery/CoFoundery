import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Durchsicht des Team-Arbeitsplatzes (04.12.2026), erste Runde: Kleinigkeiten und Handy.
 * Stammdaten-Ueberschrift stimmt mit dem Text ueberein, Datum statt JJJJ-MM-TT, Werkzeuge ohne leere Karten,
 * Reiter am Handy eine wischbare Zeile, „Je Person“ am Handy als Karten, Founder Setup als kompakte Zeilen.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

test("Stammdaten: die Überschrift sagt nicht „nur für euch“, denn das Team sieht die Angaben", () => {
  for (const locale of ["de", "en"]) {
    const t = json(`messages/${locale}/advisor.json`);
    const all = JSON.stringify(t);
    const title = all.match(/"orgDataTitle":"([^"]+)"/)?.[1] ?? "";
    assert.ok(title.length > 0);
    assert.doesNotMatch(title, /nur für euch|only/i, locale);
  }
  assert.match(code("src/app/(product)/programm/page.tsx"), /orgData|ProgramOrgData/i, "das Team sieht die Stammdaten wirklich");
});

test("Kachel „nächstes Update“ zeigt ein Datum, kein JJJJ-MM-TT", () => {
  const tiles = code("src/features/advisor/ProgramOverviewTiles.tsx");
  assert.match(tiles, /Intl\.DateTimeFormat\(locale === "en" \? "en-GB" : "de-DE"/);
  assert.match(tiles, /dueLabel \?\? "–"/);
  assert.doesNotMatch(tiles, /due \?\? "–"/);
});

test("Werkzeuge: Finanzierungs-Check und Check-in zeigen einen Satz, wenn noch nichts da ist", () => {
  const page = code("src/app/(product)/advisor/teams/[programId]/werkzeuge/page.tsx");
  assert.match(page, /\) : \(\s*<p className="mt-3 text-sm text-slate-500">\{t\("tools\.financingNone"\)\}<\/p>/);
  assert.match(page, /\) : \(\s*<p className="mt-3 text-sm text-slate-500">\{t\("tools\.checkinNone"\)\}<\/p>/);
});

test("Handy: Reiter als wischbare Zeile, Je Person als Karten, Founder Setup als kompakte Zeilen", () => {
  const header = code("src/features/advisor/ProgramTeamHeader.tsx");
  assert.match(header, /<ScrollingTabNav label=/);
  assert.match(header, /<ScrollingTabNav label=\{sub\.label\} subnav>/);
  assert.match(header, /shrink-0 items-center whitespace-nowrap/);
  const nav = code("src/features/advisor/ScrollingTabNav.tsx");
  assert.match(nav, /^"use client"/);
  assert.match(nav, /overflow-x-auto/);
  assert.match(nav, /sm:flex-wrap sm:overflow-visible/);
  assert.match(nav, /aria-current="page"/);
  assert.match(nav, /data-team-workspace-nav/);
  assert.match(nav, /data-team-workspace-subnav/);
  assert.doesNotMatch(nav, /=>\s*\{[^}]*\}\s*\}\s*:\s*\{[^}]*children/, "keine Funktionen als Eigenschaften");

  const overview = code("src/app/(product)/advisor/teams/[programId]/page.tsx");
  assert.match(overview, /<ul className="mt-4 grid gap-3 sm:hidden" data-people-cards>/);
  assert.match(overview, /<div className="mt-4 hidden overflow-x-auto sm:block">/);

  // Seit 09.12.2026 steht die Liste in einem Bauteil (Setup-Seite und Durchgang).
  const setup = code("src/features/advisor/ProgramSetupBoard.tsx");
  assert.match(setup, /<details className="group" open=\{Boolean\(item\?\.confirmed\) \|\| hints\.length > 0\}>/);
  assert.match(setup, /addProgramSetupHintAction/);
  assert.match(setup, /name="itemKey" value=\{key\}/);
  assert.match(setup, /data-program-setup-board/);
  assert.match(setup, /id=\{`thema-\$\{key\}`\}/, "Rücksprung aus Hinweisen bleibt");
});
