import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Live im Team-Arbeitsplatz (09.12.2026): Notiz und Hinweis ans Founder Setup waehrend des Durchgangs mit dem Team, ohne die Seite zu verlassen.
 * Kein neuer Zugang: dieselben Pruefungen und Datenbankfunktionen wie im Reiter „Notizen“ und auf der Setup-Seite.
 */
const read = (path: string) => readFileSync(path, "utf8");
const actions = read("src/features/advisor/liveSessionActions.ts");

test("Notiz: seit 09.12.2026 ein Zettel im Notizblock - Datenbank prueft und benachrichtigt, Standard „nur ich“", () => {
  assert.match(actions, /rpc\("save_program_note", \{ p_note_id: null, p_program_id: programId, p_body: body, p_topic: label, p_visibility: visibility \}\)/);
  assert.match(actions, /visibility: "me" \| "org" \| "team" = "me"/);
  assert.doesNotMatch(actions, /advisor_private_notes/, "das alte Textfeld wird nicht mehr beschrieben");
  for (const file of ["src/features/advisor/LiveSessionPanel.tsx", "src/features/advisor/DurchgangTools.tsx"]) {
    const panel = read(file);
    assert.match(panel, /useState<PickedVisibility>\("me"\)/, file);
    assert.match(panel, /<NoteVisibilityPicker /, file);
  }
});

test("Hinweis: nur ueber die Datenbankfunktion der Setup-Seite, nur bekannte Setup-Themen, aendert das Setup nicht", () => {
  assert.match(actions, /rpc\("add_program_setup_hint", \{ p_program_id: programId, p_item_key: itemKey, p_body: body \}\)/);
  assert.match(actions, /FOUNDER_SETUP_ITEM_KEYS as readonly string\[\]\)\.includes\(itemKey\)/);
  assert.doesNotMatch(actions, /founder_setup_items|setup_confirmations|\.from\("founder_setup/);
  assert.doesNotMatch(actions, /redirect\(/, "beide antworten, statt weiterzuleiten");
});

test("Der Knopf steht auf jeder Teamseite der Begleitung, nur bei aktivem Programm, nicht im Druck; Hinweise nur mit Setup auf der Liste", () => {
  const header = read("src/features/advisor/ProgramTeamHeader.tsx");
  assert.match(header, /<LiveSession programId=\{meta\.programId\} views=\{meta\.views\} active=\{meta\.isActive && active !== "durchgang" && active !== "notes"\} \/>/);
  const bar = read("src/features/advisor/LiveSession.tsx");
  assert.match(bar, /if \(!active\) return null;/);
  assert.match(bar, /views\.includes\("setup"\) \? FOUNDER_SETUP_ITEM_KEYS\.map/);
  assert.match(read("src/features/advisor/LiveSessionPanel.tsx"), /ws-no-print no-print fixed/);
});

test("Der Hinweis sagt vorher, dass das Team sofort eine Nachricht bekommt und das Setup unveraendert bleibt - in beiden Sprachen", () => {
  for (const locale of ["de", "en"]) {
    const live = JSON.parse(read(`messages/${locale}/advisor.json`)).programTeams.live;
    for (const key of ["open", "title", "tabNote", "tabHint", "noteSave", "notePrivate", "hintInfo", "hintSend", "hintSent", "hintUnavailable"]) assert.ok(live[key], `${locale} ${key}`);
    for (const key of ["invalid", "not_authenticated", "forbidden", "too_long", "failed"]) assert.ok(live.errors[key], `${locale} errors.${key}`);
  }
});

test("Team-Uebersicht der Begleitung: ausfuehrlicher Bericht (mit den Kapiteln des Programms) und Personen, neben Vergleich, Setup und Werkzeugen", () => {
  const page = read("src/app/(product)/advisor/teams/[programId]/page.tsx");
  assert.match(page, /programLongReportChapters\(meta\.views\)/);
  assert.match(page, /key: "tc", title: t\("overview\.toolLongTitle"\)[\s\S]*?programTeamHref\(programId, "team_compare"\)/);
  assert.match(page, /key: "pe"[\s\S]*?programTeamHref\(programId, "people"\)/);
  for (const locale of ["de", "en"]) {
    const overview = JSON.parse(read(`messages/${locale}/advisor.json`)).programTeams.overview;
    for (const key of ["toolLongTitle", "toolLongText", "toolPeopleTitle", "toolPeopleText"]) assert.ok(overview[key], `${locale} ${key}`);
    for (const key of ["together", "components", "strengths", "values", "venture", "setup"]) assert.ok(overview.chapters[key], `${locale} chapters.${key}`);
  }
});
