import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAIL_NOTE_MAX, cleanMailNote } from "@/features/advisor/programMailNote";

/**
 * Persoenliche Zeile in der Einladungsmail (03.12.2026): nur Text, begrenzt, nicht gespeichert, nie anstelle der Pflichthinweise.
 */
const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("cleanMailNote: trimmt, kuerzt auf 500, entfernt Steuerzeichen, begrenzt Leerzeilen", () => {
  assert.equal(cleanMailNote("  Hallo \r\n\r\n\r\n\r\nSchön, dass ihr da seid  "), "Hallo \n\nSchön, dass ihr da seid");
  assert.equal(cleanMailNote("a\u0000b\u001fc"), "abc");
  assert.equal(cleanMailNote("x".repeat(900)).length, MAIL_NOTE_MAX);
  assert.equal(cleanMailNote(null), "");
  assert.equal(cleanMailNote(undefined), "");
  assert.equal(cleanMailNote("   "), "");
});

test("beide Mails: die Zeile steht escaped oben, die Pflichthinweise bleiben, ohne Zeile aendert sich nichts", () => {
  for (const file of ["src/lib/email/sendTeamProgramCodeEmail.ts", "src/lib/email/sendTeamProgramInviteEmail.ts"]) {
    const mail = strip(readFileSync(file, "utf8"));
    assert.match(mail, /escapeHtml\(params\.note\)/, file);
    assert.match(mail, /params\.note \? /, file);
    // Die Pflichthinweise stehen weiter in der Mail: Absender, dass erst alle zustimmen, Loeschregel (Art. 14).
    assert.match(mail, /erst dabei, wenn alle im Team zugestimmt haben/, file);
    assert.match(mail, /Gelöscht wird sie, sobald/, file);
  }
});

test("Aktionen: die Zeile kommt nur durch cleanMailNote in die Mail und wird nirgends gespeichert", () => {
  const actions = strip(readFileSync("src/features/advisor/teamProgramActions.ts", "utf8"));
  assert.equal((actions.match(/cleanMailNote\(formData\.get\("note"\)\)/g) ?? []).length, 3);
  // Keine Datenbankabfrage bekommt die Zeile: sie geht nur an die Mail.
  for (const line of actions.split("\n").filter((entry) => entry.includes(".rpc("))) assert.doesNotMatch(line, /cleanMailNote|\bnote\b/, line.trim());
  const ui = readFileSync("src/features/advisor/OrgTeamProgramsSection.tsx", "utf8");
  assert.equal((ui.match(/name="note"/g) ?? []).length, 3);
  assert.equal((ui.match(/maxLength=\{MAIL_NOTE_MAX\}/g) ?? []).length, 3);
  for (const locale of ["de", "en"]) {
    const m = JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8")).teamProgram;
    for (const key of ["mailNoteLabel", "mailNotePlaceholder", "mailNoteHint"]) assert.ok(m[key], `${locale} ${key}`);
    assert.match(m.mailNoteHint, /\{max\}/);
  }
});
