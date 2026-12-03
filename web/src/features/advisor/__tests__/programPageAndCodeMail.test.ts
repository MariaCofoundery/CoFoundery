import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CODE_MAIL_MAX, codeMailUrl, parseRecipientList } from "@/features/advisor/programCodeMailModel";

/**
 * Durchsicht 03.12.2026 (Maria): Programmseite mit deutlichem Veroeffentlichen statt kleinem Haken, KI-Checkliste erklaert,
 * Programmcode gleich per Mail verschicken (mit Link zur Programmseite).
 */
const code = (path: string) =>
  readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Adressen: getrennt, ohne Doppelte, eine falsche stoppt alles, hoechstens 20", () => {
  assert.deepEqual(parseRecipientList(" A@x.de, b@y.org;\nA@x.de  c@z.com ").emails, ["a@x.de", "b@y.org", "c@z.com"]);
  assert.deepEqual(parseRecipientList("a@x.de, kaputt").invalid, ["kaputt"]);
  assert.equal(parseRecipientList(Array.from({ length: CODE_MAIL_MAX + 1 }, (_, n) => `p${n}@x.de`).join(",")).tooMany, true);
  assert.equal(parseRecipientList(Array.from({ length: CODE_MAIL_MAX }, (_, n) => `p${n}@x.de`).join(",")).tooMany, false);
  assert.deepEqual(parseRecipientList("   ").emails, []);
});

test("Link: veroeffentlichte Programmseite mit Code, sonst direkt zum Beitritt", () => {
  assert.equal(codeMailUrl("https://m.de", "ABCD2345", { slug: "acc", published: true }), "https://m.de/p/acc?code=ABCD2345");
  assert.equal(codeMailUrl("https://m.de", "ABCD2345", { slug: "acc", published: false }), "https://m.de/programm/code/ABCD2345");
  assert.equal(codeMailUrl("https://m.de", "ABCD2345", { slug: null, published: true }), "https://m.de/programm/code/ABCD2345");
});

test("Versand nur ueber die Codes der Organisation, je Adresse eine eigene Mail, nichts gespeichert", () => {
  const actions = code("src/features/advisor/teamProgramActions.ts");
  assert.match(actions, /client\.rpc\("list_team_program_codes", \{ p_org_id: orgId \}\)/);
  assert.match(actions, /entry\.status !== "active"/);
  assert.match(actions, /for \(const email of list\.emails\)/);
  assert.match(actions, /if \(list\.invalid\.length > 0 \|\| list\.emails\.length === 0\) return "&programCodeMail=invalid"/);
  assert.doesNotMatch(actions.slice(actions.indexOf("async function mailProgramCode")), /\.insert\(|\.upsert\(/);
  const mail = code("src/lib/email/sendTeamProgramCodeEmail.ts");
  assert.match(mail, /to: \[params\.recipientEmail\]/);
  assert.match(mail, /erst dabei, wenn alle im Team zugestimmt haben/);
});

test("Programmseite: Status oben, zwei deutliche Knoepfe unten, kein kleiner Haken", () => {
  const editor = code("src/features/advisor/ProgramPageEditor.tsx");
  assert.doesNotMatch(editor, /type="checkbox" name="published"/);
  assert.match(editor, /data-program-page-status/);
  assert.match(editor, /formAction=\{saveProgramPageWithStatusAction\.bind\(null, true\)\}/);
  assert.match(editor, /formAction=\{saveProgramPageWithStatusAction\.bind\(null, false\)\}/);
  // Enter speichert mit dem bisherigen Status, veroeffentlicht nicht aus Versehen.
  assert.match(editor, /action=\{saveProgramPageWithStatusAction\.bind\(null, initialPublished\)\}/);
  for (const locale of ["de", "en"]) {
    const bundle = JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8"));
    for (const key of ["statusDraft", "statusPublished", "publishNow", "saveDraft", "saveChanges", "unpublish"]) assert.ok(bundle.programPage[key], `${locale} ${key}`);
    assert.doesNotMatch(`${bundle.programPage.text} ${bundle.programPage.draftNote}`, /Haken|tick the box/);
    assert.match(bundle.aiTip.text, /Programmseite|program page/);
  }
});

test("Teams aufnehmen: vorhandene Codes und Links zuerst, das Formular eingeklappt, nach dem Erzeugen direkt bei den Codes", () => {
  const section = code("src/features/advisor/OrgTeamProgramsSection.tsx");
  // Codes: Liste vor dem Formular, Formular in einem aufklappbaren Bereich.
  assert.ok(section.indexOf("data-codes-overview") < section.indexOf("data-code-create"), "Codes stehen vor dem Formular");
  assert.ok(section.indexOf("data-codes-overview") < section.indexOf("<form action={createTeamProgramCodeAction}"));
  assert.match(section, /open=\{codes\.length === 0 \|\| Boolean\(codeError\)\} data-code-create/);
  assert.match(section, /data-code-new=\{codeNew === entry\.codeId/);
  // Teamlinks: ebenso.
  assert.ok(section.indexOf("openInvites.length > 0 ? (") < section.indexOf("data-invite-create"), "Links stehen vor dem Formular");
  assert.match(section, /open=\{openInvites\.length === 0 \|\| Boolean\(inviteError\)\} data-invite-create/);
  const actions = code("src/features/advisor/teamProgramActions.ts");
  assert.match(actions, /&programCodeNew=\$\{createdCodeId\}`[\s\S]*#org-codes-title/);
  assert.match(actions, /#org-invite-title`\)\);/);
});
