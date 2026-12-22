import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/** Die Datenschutzerklärung besteht aus Teil A (Bausteine von eRecht24, angepasst) und Teil B (eigener Text). */
const page = readFileSync(new URL("../../../app/datenschutz/page.tsx", import.meta.url), "utf8");
const body = page.slice(page.indexOf("export default async function DatenschutzPage"));

test("Teil A nennt die Herkunft und behält die Quellenzeile von eRecht24", () => {
  assert.match(body, /Teil A · Allgemeine Hinweise und Pflichtangaben/);
  assert.match(body, /Teil B · So funktioniert Made2Found/);
  assert.match(body, /href="https:\/\/www\.e-recht24\.de"/);
  assert.match(body, /Datenschutz-Generator von eRecht24/);
});

test("der Generator-Text sagt nichts, was bei Made2Found nicht stimmt", () => {
  assert.doesNotMatch(body, /Kontaktformular/);
  assert.doesNotMatch(body, /Telefax/);
  assert.doesNotMatch(body, /Öffnungszeitpunkt/);
  assert.doesNotMatch(body, /Newsletterdiensteanbieter/);
});

test("Impressum und Datenschutz nennen dieselbe Telefonnummer", () => {
  const impressum = readFileSync(new URL("../../../app/impressum/page.tsx", import.meta.url), "utf8");
  assert.match(impressum, /Telefon: \+49176 76 467099/);
  assert.match(body, /Telefon: \+49176 76 467099/);
});

test("Zoom steht in Teil B mit echten Links und ohne Telefon-Einwahl", () => {
  assert.match(body, /number="20b" title="Zoom/);
  assert.match(body, /href="https:\/\/www\.zoom\.com\/de\/trust\/privacy\/privacy-statement\/"/);
  assert.match(body, /href="https:\/\/www\.zoom\.com\/de\/trust\/gdpr\/"/);
  assert.doesNotMatch(body, /Einwahl mit dem Telefon/);
});

test("Registrierung, Mindestalter, Betriebsart und LinkedIn stehen in Teil B", () => {
  assert.match(body, /ohne sie können wir kein Konto bereitstellen/);
  assert.match(body, /Made2Found richtet sich an Menschen ab 18 Jahren/);
  assert.match(body, /wird als Einzelunternehmen betrieben und ist derzeit nicht kommerziell/);
  assert.match(body, /number="20c" title="LinkedIn-Unternehmensseite"/);
  assert.match(body, /Art\. 6 Abs\. 1 lit\. b DSGVO\)\.\s*<\/p>/);
});

test("das Impressum nennt die Umsatzsteuer-ID", () => {
  const impressum = readFileSync(new URL("../../../app/impressum/page.tsx", import.meta.url), "utf8");
  assert.match(impressum, /§ 27a Umsatzsteuergesetz: DE340583737/);
});
