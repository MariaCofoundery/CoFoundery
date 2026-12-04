import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ICH_GLANCE } from "@/features/reporting/langbericht/copy";

/**
 * Ausfuehrliche Berichte, Paket 1 (abgenommen am 04.12.2026, https://claude.ai/artifact/MMcyMo8reQAeJWimvceHiP): Anfang und „Auf einen
 * Blick“. Die Absicherung steht einmal; „Auf einen Blick“ sagt die Richtung statt Bereichsnamen aufzuzaehlen.
 */
const ich = readFileSync("src/features/reporting/langbericht/Langbericht.tsx", "utf8");
const team = readFileSync("src/features/reporting/langbericht/TeamLangbericht.tsx", "utf8");

test("Ich: je Bereich ein Satz fuer jede Richtung, in beiden Sprachen, fetter Anfang ohne Wiederholung", () => {
  for (const locale of ["de", "en"] as const) {
    for (const [area, copy] of Object.entries(ICH_GLANCE[locale])) {
      for (const [side, line] of Object.entries(copy)) {
        assert.ok(line[0].length > 0 && line[1].length > 0, `${locale} ${area}.${side}`);
        assert.ok(!line[1].toLowerCase().startsWith(line[0].replace(/[,.]$/, "").toLowerCase()), `${locale} ${area}.${side}: wiederholt den Anfang`);
      }
    }
    // Mitte nur fuer Erfahrung und Unklarheit.
    assert.ok(ICH_GLANCE[locale].EXP.middle && ICH_GLANCE[locale].AMB.middle);
    for (const area of ["EVI", "EL", "VOICE", "ORG"] as const) assert.equal(ICH_GLANCE[locale][area].middle, undefined);
  }
  // Der Widerspruch "Bevor du dich festlegst ... auch wenn schon entschieden ist" ist weg.
  assert.doesNotMatch(JSON.stringify(ICH_GLANCE.de), /Bevor du dich festlegst/);
  assert.match(ich, /<ul className="lb-glance">/);
  assert.doesNotMatch(ich, /Durchgehend in eine Richtung|Je nach Situation: \$\{/);
});

test("Absicherung genau einmal; Darstellungsfehler weg", () => {
  assert.equal((ich.match(/Kein Test mit richtig oder falsch/g) ?? []).length, 1);
  assert.doesNotMatch(ich, /Was er nicht tut|keine Typologie/);
  // Werte: kein loser Punkt mehr; Antrieb: erster Satz nicht doppelt; KI: keine leeren Gruppen.
  assert.doesNotMatch(ich, /r\("noch keine festgehalten", "none recorded yet"\)\}\./);
  assert.match(ich, /statement\.id !== direction\[0\]\.id/);
  assert.match(ich, /aiGroups\.filter\(\(group\) => group\.areas\.length > 0\)/);
  assert.doesNotMatch(ich, /Keiner deiner Bereiche/);
});

test("Team: alle sechs Bereiche mit Satz in zwei Gruppen, ganze Saetze in den Kaesten, Founder und Begleitung", () => {
  assert.match(team, /data-lbt-glance/);
  assert.match(team, /<b>\{area\.team\}:<\/b> \{finding\.summary\}/);
  assert.match(team, /finding\.kind === "opposite"/);
  assert.match(team, /finding\.kind !== "opposite"/);
  assert.doesNotMatch(team, /Entgegengesetzt: \$\{|Etwas verschieden: \$\{|Ähnlich: \$\{/);
  assert.doesNotMatch(team, /Selbstauskunft heißt/);
  assert.equal((team.match(/r\("Was er nicht ist", "What it is not"\)/g) ?? []).length, 1);
  assert.match(team, /möchte bisher noch niemand die Verantwortung übernehmen/);
  assert.match(team, /Ihr nennt jeweils eigene Werte, bisher keinen doppelt\./);
  assert.match(team, /Im Founder Setup habt ihr noch nichts gemeinsam bestätigt\./);
  // Ohne Fuerwort, wenn die eigene Person nicht dabei ist (kein "ihre/seine").
  assert.match(team, /Stärken und Antrieb \$\{others\.length === 1 \? "hat" : "haben"\}/);
});
