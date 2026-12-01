import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Durchsicht des Align-Bereichs vom 30.11.2026, Paket 1 (docs/align-durchsicht-2026-11-30.md):
 * falsche Aussagen und Sackgassen. Diese Tests halten fest, dass sie nicht zurueckkommen.
 */
const read = (path: string) => readFileSync(path, "utf8");
const json = (path: string) => JSON.parse(read(path));
const LOCALES = ["de", "en"] as const;

test("D1: kein Freigabetext behauptet, die Vorhaben-Antworten seien ohne eigene Freigabe sichtbar", () => {
  for (const loc of LOCALES) {
    const teams = json(`messages/${loc}/teams.json`);
    assert.doesNotMatch(teams.teamShare.ventureNote, /keine eigene Freigabe|no separate share|sobald du sie abgibst|as soon as you submit/i, loc);
    assert.match(teams.teamShare.ventureNote, loc === "de" ? /eigens/ : /separately/, loc);
    const align = json(`messages/${loc}/align.json`);
    assert.match(align.overview.seen.vorhaben.text, loc === "de" ? /freigibst/ : /share them/, loc);
  }
});

test("D3: keine Fortschrittszahl im Ich-Raum von Align", () => {
  for (const loc of LOCALES) assert.equal(json(`messages/${loc}/align.json`).overview.rooms.ich.progress, undefined, loc);
  assert.doesNotMatch(read("src/features/align/AlignOverview.tsx"), /rooms\.ich\.progress|room\.progress/);
});

test("C1: das Vorhaben heisst nirgends mehr Beta, Probelauf oder Instrument", () => {
  for (const loc of LOCALES) {
    for (const file of ["ventureBeta", "modules", "questionnaires"]) {
      const text = read(`messages/${loc}/${file}.json`).replace(/"venture_core_beta"/g, "");
      assert.doesNotMatch(text, /\bBeta\b|beta version|Beta-Fassung|erprobt|being tested|Ausprobieren|Instrument|instrument/, `${loc}/${file}`);
    }
  }
  for (const file of [
    "src/app/(product)/founder-alignment/vorhaben/beta/page.tsx",
    "src/app/(product)/teams/[teamId]/vorhaben-beta/page.tsx",
    "src/app/(product)/fragebogen/page.tsx",
  ]) {
    assert.doesNotMatch(read(file), /t\("badge"\)|t\("beta"\)|points\.beta/, file);
  }
});

test("A2/D2: im Profil keine Probelauf-Karte, und ohne Team kein Fragebogen-Knopf ins Leere", () => {
  const page = read("src/app/me/profile/page.tsx");
  assert.doesNotMatch(page, /BetaProfileCard/);
  // Ohne Vorhaben leitet der Fragebogen sofort zurueck - der Weg fuehrt deshalb zum Einladen.
  assert.match(page, /const fragebogenHref = aktuellesVorhaben\s*\?[\s\S]*?"\/invite\/new";/);
  assert.match(page, /aktuellesVorhaben \? t\("venture\.empty"\) : t\("venture\.noTeam"\)/);
  assert.match(read("src/features/profile/ProfileCards.tsx"), /props\.ventureName === null \? t\("venture\.noTeamCta"\)/);
  for (const loc of LOCALES) {
    const profile = json(`messages/${loc}/profile.json`);
    for (const key of ["noTeam", "noTeamText", "noTeamCta", "restart"]) assert.ok(profile.founderProfile.venture[key], `${loc} founderProfile.venture.${key}`);
    for (const key of ["noTeam", "noTeamCta"]) assert.ok(profile.cards.venture[key], `${loc} cards.venture.${key}`);
  }
});

test("D5: der Beispiel-Vorhaben-Vergleich hat keine Wege in ein Team, das es nicht gibt", () => {
  const page = read("src/app/(product)/align/beispiel/vorhaben/page.tsx");
  assert.match(page, /<BetaTeamReport[^>]*\bexample\b/);
  assert.doesNotMatch(page, /links=\{\{/);
  const report = read("src/features/modules/ui/BetaTeamReport.tsx");
  // Seit dem Accelerator-Bereich auch fuer die Leserolle (readOnly): keine Wege ins Founder Setup des Teams.
  assert.match(report, /const topic = example || readOnly ? null : setupTopicFor/);
  assert.match(report, /href: example \? null : links\?\.setup/);
});

test("D4: die Komponenten-Einordnung hat keine Ampelfarben", () => {
  const lbc = read("src/features/reporting/langbericht/langbericht.css").match(/\.lbc \{[^}]*\}/)?.[0] ?? "";
  const cm = read("src/features/reporting/workstyle/report.css").match(/\.rp-cm \{[^}]*\}/)?.[0] ?? "";
  for (const block of [lbc, cm]) {
    assert.ok(block.length > 0);
    assert.doesNotMatch(block, /#e11d48|#059669|#b45309|#dc2626|#16a34a|#f59e0b/i, block);
  }
});

test("C5/C6: Klärblatt widerspricht sich nicht, Mehrzahl stimmt, Englisch kennt Teams mit mehr als zwei", () => {
  const sheet = read("src/features/teams/KlaerBlatt.tsx");
  // Seit den Restpunkten (30.11.2026) steht ohne Teambericht auch das bisher Geteilte da - der Satz behauptet deshalb kein "nur".
  assert.match(sheet, /Was schon geteilt ist, steht hier trotzdem/);
  assert.doesNotMatch(sheet, /Hier steht deshalb nur das Founder Setup/);
  assert.match(sheet, /settled === 1/);
  assert.match(read("src/features/teams/TeamGlance.tsx"), /contributing === 1/);
  const en = json("messages/en/align.json");
  // Die Paar-Uebungen (overview.pair) sind wirklich zu zweit - gemeint ist nur der Einstieg.
  assert.doesNotMatch(en.overview.text, /the two of you/);
  assert.doesNotMatch(en.overview.nextStep.invite.text, /We starts with/);
});
