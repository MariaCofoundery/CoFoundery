import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
/** Ohne Kommentare - sonst findet die Pruefung "debug" in ihrer Begruendung. */
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

// Die Advisor-Berichtsseite (/advisor/report) ist seit 28.12.2026 entfernt; es bleibt das Dashboard.
const DASHBOARD_PAGE = "src/app/(product)/advisor/dashboard/page.tsx";
// Der Loader der Berichtsseite (advisorReportPageData.ts) ist mit der Paar-Begleitung (28.12.2026) entfernt.
const LOADER = "src/features/reporting/advisorReportPageData.ts";
const SHELL = "src/features/navigation/ProductShell.tsx";

test("die abgeschaltete Debug-Oberfläche ist weg, nicht nur abgeschaltet", () => {
  // Auf beiden Advisor-Seiten stand `const debug = false;` und dahinter rund
  // hundert Zeilen JSX, die niemand je sah - inklusive eigener
  // Uebersetzungsschluessel. Abgeschalteter Code ist die schlechteste Sorte:
  // Er kostet beim Lesen genauso viel wie lebender, aber niemand merkt, wenn
  // er verrottet.
  for (const page of [DASHBOARD_PAGE]) {
    const code = codeOnly(page);
    assert.doesNotMatch(code, /const debug = false/, `${page}: der Schalter steht noch da`);
    assert.doesNotMatch(code, /\{debug \?/, `${page}: es hängt noch Oberfläche daran`);
    assert.doesNotMatch(code, /debugMeta/, `${page}: die Diagnosedaten werden noch gelesen`);
  }
});

// GEAENDERT am 28.12.2026: Hier standen "die Diagnosedaten werden nicht mehr bei jeder Anfrage gebaut"
// und "das Protokoll für abgelehnte Zugriffe bleibt". Beide prueften den Loader der Advisor-Berichtsseite,
// der mit der Paar-Begleitung entfernt ist; ohne Seite gibt es keinen Zugriff, der abgelehnt werden koennte.
test("der Loader der Advisor-Berichtsseite bleibt entfernt", () => {
  assert.equal(existsSync(LOADER), false);
  assert.equal(existsSync("src/app/(product)/advisor/report/page.tsx"), false);
});

test("die Produkthülle hat keinen Debug-Schalter mehr am Adressparameter", () => {
  // Ein useEffect auf jeder Produktseite, der bei ?debug=1 Navigationslinks in
  // die Browserkonsole schrieb - fuer Seiten, die ihre Debug-Ausgabe nicht
  // mehr haben. Er kostete zusaetzlich die Abhaengigkeit auf useSearchParams.
  const shell = codeOnly(SHELL);
  assert.doesNotMatch(shell, /searchParams\.get\("debug"\)/);
  assert.doesNotMatch(shell, /advisor-report-debug/);
  assert.doesNotMatch(shell, /useSearchParams/);
});

test("die verwaisten Übersetzungen sind mitgegangen", () => {
  // Ungenutzte Uebersetzungen bleiben sonst liegen und tauchen Jahre spaeter
  // woanders wieder auf.
  for (const locale of ["de", "en"]) {
    const report = (
      JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8")) as {
        report: Record<string, string>;
      }
    ).report;
    for (const key of ["debugEyebrow", "debugTitle", "debugText"]) {
      assert.equal(report[key], undefined, `${locale}: report.${key} liegt noch da`);
    }
  }
});
