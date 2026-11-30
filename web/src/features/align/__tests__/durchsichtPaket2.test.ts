import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

/**
 * Durchsicht des Align-Bereichs vom 30.11.2026, Paket 2 (docs/align-durchsicht-2026-11-30.md):
 * eine Begriffsliste (von der Inhaberin am 30.11. bestaetigt), Doppeltes gestrichen, toter Code entfernt.
 */
const read = (path: string) => readFileSync(path, "utf8");
const json = (path: string) => JSON.parse(read(path));

test("Begriffe: Antrieb, Fähigkeiten, Zielkonflikte, Zusammenspiel, Vorhaben-Vergleich - überall gleich", () => {
  const de = { align: json("messages/de/align.json"), teams: json("messages/de/teams.json"), modules: json("messages/de/modules.json"), direction: json("messages/de/direction.json") };
  assert.equal(de.align.overview.parts.direction, "Antrieb");
  assert.equal(de.align.overview.parts.can, "Fähigkeiten");
  assert.equal(de.align.overview.parts.roles, "Fähigkeiten & Verantwortung");
  assert.equal(de.align.overview.parts.workstyleTeam, de.teams.teamNavigation.workstyle);
  assert.equal(de.align.overview.parts.strengthsTeam, de.teams.teamNavigation.strengths);
  assert.equal(de.align.overview.parts.tradeoffs, "Zielkonflikte");
  assert.equal(de.teams.teamNavigation.tradeoffs, "Zielkonflikte");
  assert.equal(de.teams.comparison.tabs.tradeoffs, "Zielkonflikte");
  assert.equal(de.modules.venture_tradeoffs.title, "Zielkonflikte");
  assert.equal(de.direction.statements.title, "Mein Antrieb");
  assert.equal(json("messages/de/ventureBeta.json").share.title, "Vorhaben-Vergleich");
  const en = json("messages/en/profile.json");
  assert.equal(en.cards.venture.title, json("messages/en/navigation.json").profileVenture, "EN: eine Überschrift für „So willst du gründen“");
});

test("keine alten Namen mehr in den Texten: Venture Alignment, Werte & Zielkonflikte, Teamvergleich beim Vorhaben", () => {
  for (const loc of ["de", "en"]) {
    for (const file of ["align", "teams", "modules", "ventureBeta", "profile", "navigation"]) {
      assert.doesNotMatch(read(`messages/${loc}/${file}.json`), /Venture Alignment|Werte & Zielkonflikte|Values & trade-offs/, `${loc}/${file}`);
    }
  }
  assert.doesNotMatch(read("messages/de/ventureBeta.json"), /Teamvergleich/);
  assert.doesNotMatch(read("messages/en/ventureBeta.json"), /team comparison/i);
});

test("die Team-Startseite zeigt Werte, Stärken, Fähigkeiten und Vorhaben nur einmal (in „Wir auf einen Blick“)", () => {
  const page = read("src/app/(product)/teams/[teamId]/page.tsx");
  assert.doesNotMatch(page, /<BetaTeamCard|<TeamStrengthsCard|team-values-title|team-roles-title|team-more-helps/);
  assert.ok(!existsSync("src/features/modules/ui/BetaTeamCard.tsx"));
  assert.ok(!existsSync("src/features/teams/TeamStrengthsCard.tsx"));
  // Der Einstieg ins Vorhaben steckt jetzt in der Karte selbst.
  assert.match(read("src/features/teams/TeamGlance.tsx"), /\/founder-alignment\/vorhaben\/beta\?venture=/);
});

test("das frühere Gesamtbild ist weg, nur die Umleitung für gespeicherte Links bleibt", () => {
  assert.ok(!existsSync("src/features/gesamtbild"));
  assert.ok(existsSync("src/app/(product)/teams/[teamId]/gesamtbild/page.tsx"));
  for (const loc of ["de", "en"]) assert.equal(json(`messages/${loc}/align.json`).report, undefined, loc);
});

test("Englisch: work style statt workstyle in den sichtbaren Teamtexten", () => {
  for (const file of ["src/features/teams/TeamGlance.tsx", "src/features/reporting/langbericht/TeamLangbericht.tsx", "src/features/teams/KlaerBlatt.tsx"]) {
    const english = [...read(file).matchAll(/r\("(?:[^"\\]|\\.)*",\s*"((?:[^"\\]|\\.)*)"\)/g)].map((m) => m[1]).join("\n");
    assert.doesNotMatch(english, /\bworkstyles?\b|Your working together/i, file);
  }
});
