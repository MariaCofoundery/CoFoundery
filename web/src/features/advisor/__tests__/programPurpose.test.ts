import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Zweck der Programmsicht (01.12.2026, Deep-Research-Report 4): Programme sehen Profile, um mit Teams im Programm zu
 * arbeiten, nicht, um über Aufnahme oder Förderung zu entscheiden. Beide Seiten lesen das: das Programm beim Ankreuzen,
 * die Teams vor der Zustimmung.
 */
const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Programmsicht: Zweck steht beim Ankreuzen (Programm) und vor der Zustimmung (Team)", () => {
  assert.match(codeOnly("src/features/advisor/ProgramViewsPicker.tsx"), /\{t\("purpose"\)\}/);
  assert.match(codeOnly("src/features/advisor/ProgramViewsNotice.tsx"), /t\("purposeLabel"\)[\s\S]*t\("purpose", \{ org: orgName \}\)/);
});

test("Programmsicht: der Zweck schließt die Auswahl aus (Aufnahme ins Programm, Geld wie Stipendium oder Investment), in beiden Sprachen", () => {
  const pattern = { de: /nicht ge(dacht|macht)[\s\S]*ins Programm kommt oder Geld bekommt/, en: /not (meant|made) for selection[\s\S]*into the program or receives? money/ } as const;
  for (const locale of ["de", "en"] as const) {
    const t = JSON.parse(source(`messages/${locale}/advisor.json`)).teamProgram;
    assert.match(t.viewsNotice.purpose, pattern[locale], `${locale} viewsNotice.purpose`);
    assert.match(t.viewsNotice.purpose, /\{org\}/, `${locale} viewsNotice.purpose nennt das Programm`);
    assert.ok(t.viewsNotice.purposeLabel, `${locale} viewsNotice.purposeLabel`);
    assert.match(t.views.purpose, pattern[locale], `${locale} views.purpose`);
  }
});
