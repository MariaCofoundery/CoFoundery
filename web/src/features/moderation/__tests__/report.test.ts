import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isReportCategory, parseReportTarget, REPORT_CATEGORIES, reportHref } from "@/features/moderation/reportTarget";
import { isGatedPath } from "@/features/moderation/accessGate";

const ID = "0f0e0d0c-0b0a-4909-8807-060504030201";

test("Meldeziel: deutsche Adresse, englischer Schluessel der Datenbank", () => {
  assert.deepEqual(parseReportTarget("nachricht", ID), { art: "nachricht", kind: "network_message", id: ID });
  assert.equal(parseReportTarget("teamraum", ID)?.kind, "org_chat_message");
  assert.equal(parseReportTarget("profil", ID.toUpperCase())?.id, ID);
  for (const [art, id] of [["toString", ID], ["profil", "x"], [undefined, ID], ["nachricht", `${ID}x`]]) {
    assert.equal(parseReportTarget(art, id), null, String(art));
  }
});

test("Gruende: genau die sechs aus dem Kodex, gleich in Datenbank und Texten", () => {
  assert.deepEqual([...REPORT_CATEGORIES], ["demeaning", "harassment", "threat", "misleading", "spam", "other"]);
  assert.equal(isReportCategory("threat"), true);
  assert.equal(isReportCategory("rude"), false);
  const sql = readFileSync("../supabase/migrations/20270628120000_safety_moderation.sql", "utf8");
  assert.match(sql, /p_category not in \('demeaning', 'harassment', 'threat', 'misleading', 'spam', 'other'\)/);
  for (const locale of ["de", "en"]) {
    const messages = JSON.parse(readFileSync(`messages/${locale}/moderation.json`, "utf8"));
    assert.deepEqual(Object.keys(messages.safety.report.reasons), [...REPORT_CATEGORIES], locale);
  }
});

test("Link Melden fuehrt mit Rueckweg auf /melden, die Seite traegt die Leiste und den Kodex", () => {
  assert.equal(reportHref("nachricht", ID, "/messages/abc"), `/melden?art=nachricht&id=${ID}&zurueck=%2Fmessages%2Fabc`);
  assert.equal(isGatedPath("/melden"), true);
});

test("Seite Melden: Notrufnummern, kein Notdienst, gemeldeter Inhalt wird nicht noch einmal gezeigt", () => {
  const page = readFileSync("src/app/(product)/melden/page.tsx", "utf8");
  for (const tel of ["tel:110", "tel:116016", "tel:08001110111"]) assert.ok(page.includes(tel), tel);
  assert.match(page, /emergencyText/);
  assert.doesNotMatch(page, /\.rpc\(|\.from\(/);
  const de = JSON.parse(readFileSync("messages/de/moderation.json", "utf8")).safety.report;
  assert.match(de.emergencyText, /kein Notdienst/);
  assert.match(de.intro, /erfährt nicht, wer gemeldet hat/);
});

test("Melden steht an fremden Nachrichten, Teamraum-Nachrichten und Profilen, nie am Eigenen", () => {
  const messages = readFileSync("src/app/(product)/messages/[conversationId]/page.tsx", "utf8");
  assert.match(messages, /!own && !retracted && !hidden \? <Link href=\{reportHref\("nachricht"/);
  const chat = readFileSync("src/features/advisor/OrgChatThread.tsx", "utf8");
  assert.match(chat, /\{!mine \? \(\s*<a href=\{reportHref\("teamraum"/);
  const person = readFileSync("src/app/(product)/connect/people/[userId]/page.tsx", "utf8");
  assert.match(person, /\{!isOwn \? \(\s*<p className="mt-10 text-right">\s*<Link href=\{reportHref\("profil"/);
});
