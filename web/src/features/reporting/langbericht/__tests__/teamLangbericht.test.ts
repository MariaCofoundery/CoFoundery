import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Der Team-Langbericht (30.11.2026): dieselbe Freigabe wie der Teambericht, nur fuer Mitglieder, keine Zahl, kein Gesamtwert.
 */
const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const VIEW = "src/features/reporting/langbericht/TeamLangbericht.tsx";
const PAGE = "src/app/(product)/teams/[teamId]/langbericht/page.tsx";

test("die Seite liest nur ueber die Teamfreigabe und nur fuer Mitglieder", () => {
  const page = codeOnly(PAGE);
  // Dieselbe Quelle wie der Teambericht: liefert nur, was alle Mitglieder geteilt haben.
  assert.match(page, /getProductTeam\(client, teamId\)/);
  assert.match(page, /<TeamUnavailable teamId=\{teamId\} \/>/);
  assert.match(page, /redirect\(buildLoginRedirectPath/);
  // Nicht-Mitglieder und nicht auswertbare Teams gehen in den Teambericht, nicht in eine Teilansicht.
  assert.match(page, /!membership \|\| current === "not_ready"\) redirect\(`\$\{base\}\/workstyle`\)/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  // Kein eigener Zugriff an der Freigabe vorbei.
  assert.doesNotMatch(page, /workstyle_responses|alignment_answers|founder_team_members"\)\.select\("\*"\)/);
});

test("keine Zahl, kein Gesamtwert, keine Typen - und die Zustaende sind nur Woerter", () => {
  // Die Abgrenzungssaetze ("Keine Punktzahl, kein Typ", "wie gut ihr zusammenpasst") duerfen stehen - sonst nichts dieser Art.
  const view = codeOnly(VIEW)
    .replace(/Keine Punktzahl, kein Typ, keine Rangfolge/g, "")
    .replace(/No score, no type, no ranking/g, "")
    .replace(/wie gut ihr zusammenpasst/g, "")
    .replace(/how well you fit together/g, "");
  assert.doesNotMatch(view, /\bscore\b|punktzahl|percent|prozent|%|radar|typologie|kompatibel|passt (gut|nicht)|fit score/i);
  // Die Zustandswoerter beschreiben Naehe, sie bewerten nicht.
  assert.match(view, /similar: "Ähnlich"/);
  assert.match(view, /opposite: "Entgegengesetzt"/);
  // Eine Vereinbarung gilt erst mit Bestaetigung aller.
  assert.match(view, /alle aktuellen Mitglieder bestätigt haben/);
  // Je Bereich eine Seite, je Person eine Linie.
  // Seit Paket 5 (04.12.2026) mit Index: die Pole stehen nur unter der letzten Person.
  assert.match(view, /team\.people\.map\(\(person, personIndex\) =>[\s\S]*<WorkstyleScale/);
  assert.match(view, /showPoles=\{personIndex === team\.people\.length - 1\}/);
  assert.match(view, /findings\.map\(\(\{ area, finding \}, index\)/);
});

test("der Weg dorthin und zurueck existiert, und der Druck steht in der Kopfzeile", () => {
  const report = codeOnly("src/app/(product)/teams/[teamId]/workstyle/page.tsx");
  assert.match(report, /href=\{`\/teams\/\$\{teamId\}\/langbericht`\}/);
  assert.match(report, /!snapshot && membership/);
  const view = codeOnly(VIEW);
  assert.match(view, /<PrintReportButton/);
  assert.match(view, /Zurück zum Teambericht/);
  for (const locale of ["de", "en"]) {
    const bundle = JSON.parse(source(`messages/${locale}/report.json`));
    assert.ok(bundle.workstyle.longReport, `${locale}: longReport`);
  }
});
