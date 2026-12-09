import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Rueckmeldung 09.12.2026: Der Reiter „Vorhaben“ im Arbeitsweise-Bericht zeigte nur einen Satz und (fuer die Begleitung) keinen Weg zur
 * ganzen Auswertung. Jetzt stehen dort die Wege zu allem, was es zum Vorhaben gibt - fuer das Team und fuer die Begleitung.
 */
const report = readFileSync("src/features/reporting/workstyle/TeamWorkstyleReport.tsx", "utf8");

test("Team: Vergleich, ausfuehrlicher Bericht und Klaerblatt sind aus dem Reiter erreichbar", () => {
  assert.match(report, /href: `\$\{teamBase\}\/vorhaben-beta`/);
  assert.match(report, /href: `\$\{teamBase\}\/langbericht`/);
  assert.match(report, /href: `\$\{teamBase\}\/klaeren`/);
  assert.match(report, /data-venture-entries/);
});

test("Begleitung: der Weg zum Vorhaben-Vergleich des Programms, nur wenn das Programm ihn sehen darf", () => {
  assert.match(report, /staff\s*\?\s*ventureHref/);
  const page = readFileSync("src/app/(product)/advisor/teams/[programId]/teamvergleich/page.tsx", "utf8");
  assert.match(page, /ventureHref=\{checklist\.active && meta\.views\.includes\("venture_compare"\) \? `\/advisor\/teams\/\$\{encodeURIComponent\(programId\)\}\/vorhaben` : null\}/);
});

test("alle Ziele gibt es als Seite", () => {
  for (const dir of ["vorhaben-beta", "langbericht", "klaeren"]) assert.ok(readFileSync(`src/app/(product)/teams/[teamId]/${dir}/page.tsx`, "utf8").length > 0, dir);
  assert.ok(readFileSync("src/app/(product)/advisor/teams/[programId]/vorhaben/page.tsx", "utf8").length > 0);
});
