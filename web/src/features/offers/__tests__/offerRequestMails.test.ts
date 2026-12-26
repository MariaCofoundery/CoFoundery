import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { offerRequestConfirmCopy, offerRequestTeamNotice } from "@/features/offers/offerRequestMailCopy";

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");
const publicActions = read("features/offers/publicOfferActions.ts");
const memberActions = read("features/offers/offerActions.ts");
const sender = read("lib/email/sendOfferRequestEmails.ts");

test("Team-Mail: nur dass und welcher Workshop, keine Angaben zur Person", () => {
  const notice = offerRequestTeamNotice({ channel: "public", offerTitle: "Streit, aber richtig", adminUrl: "https://x.test/admin/angebote/anfragen#ohne-konto" });
  assert.equal(notice.subject, "Neue Workshop-Anfrage: Streit, aber richtig");
  assert.match(notice.text, /ohne Konto/);
  assert.match(notice.text, /#ohne-konto/);
  assert.equal(offerRequestTeamNotice({ channel: "member", offerTitle: null, adminUrl: "u" }).subject, "Neue Workshop-Anfrage");
  // Der Aufruf gibt nur Kanal und Titel weiter - nie Name, Adresse oder Nachricht
  for (const source of [publicActions, memberActions]) {
    const start = source.indexOf("sendOfferRequestTeamNotice({");
    const call = source.slice(start, source.indexOf("})", start));
    assert.doesNotMatch(call, /name|email|message|recipient/);
  }
});

test("Bestaetigung: nichts aus dem Formular ausser der Adresse, Hinweis fuer Unbeteiligte", () => {
  const call = publicActions.slice(publicActions.indexOf("sendOfferRequestConfirmEmail({"), publicActions.indexOf("sendOfferRequestConfirmEmail({") + 220);
  assert.doesNotMatch(call, /"name"|"message"|"organization"/);
  assert.match(call, /offerTitle/);
  const de = offerRequestConfirmCopy({ channel: "public", offerTitle: null, language: "de", canReply: false });
  assert.match(de.notYou, /ignorieren/);
  assert.match(de.notYou, /zwölf Monaten/);
  assert.equal(de.reply, null);
  assert.equal(de.topic, null);
  assert.match(offerRequestConfirmCopy({ channel: "member", offerTitle: "X", language: "de", canReply: true }).reply ?? "", /Antworte/);
});

test("Bestaetigung de/en gleich gebaut, ohne Preise und Zusagen, die es nicht gibt", () => {
  const de = offerRequestConfirmCopy({ channel: "member", offerTitle: "T", language: "de", canReply: true });
  const en = offerRequestConfirmCopy({ channel: "member", offerTitle: "T", language: "en", canReply: true });
  assert.deepEqual(Object.keys(de), Object.keys(en));
  assert.equal(de.next.length, en.next.length);
  assert.doesNotMatch(JSON.stringify([de, en]), /€|Werktag|business day|24 Stunden|24 hours/);
});

test("Versand: erst nach dem Speichern, mit Zeitgrenze, Fehler halten nichts auf", () => {
  const pub = publicActions.indexOf("sendOfferRequestConfirmEmail({");
  const mem = memberActions.indexOf("sendOfferRequestConfirmEmail({");
  assert.ok(pub > publicActions.indexOf('client.rpc("submit_m2f_public_request"'));
  assert.ok(pub > publicActions.indexOf("if (error) fail("));
  assert.ok(mem > memberActions.indexOf("if (error) redirect("));
  assert.match(publicActions, /Promise\.allSettled/);
  assert.match(memberActions, /Promise\.allSettled/);
  assert.match(sender, /AbortSignal\.timeout\(5000\)/);
  // Honigtopf und Mindestzeit leiten um, bevor irgendetwas verschickt wird
  assert.ok(publicActions.indexOf('text(formData, "website")') < pub);
});
