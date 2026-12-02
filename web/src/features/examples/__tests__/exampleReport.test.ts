import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { EXAMPLE_AREAS, EXAMPLE_PEOPLE, EXAMPLE_VENTURE, exampleOwn, exampleTeam } from "@/features/examples/exampleReport";
import { AREAS, validProductProfile, validProductTeam } from "@/features/reporting/workstyle/model";
import { areaPattern, teamAreaFinding } from "@/features/reporting/workstyle/narrative";

/**
 * Der Beispielbericht (30.11.2026): erfundene Personen, aus festen Daten im Code, mit denselben Bauteilen wie der echte Bericht.
 */
const read = (path: string) => readFileSync(path, "utf8");

test("das Beispielteam ist ein gültiges Team mit drei erfundenen Personen und lässt sich wie ein echtes auswerten", () => {
  const team = exampleTeam();
  assert.ok(validProductTeam(team));
  assert.deepEqual(team.people.map((p) => p.name), [...EXAMPLE_PEOPLE]);
  for (const person of team.people) assert.ok(validProductProfile(person.workstyle), person.name);
  // Mehrere Zustaende kommen vor: nicht alles ist aehnlich, nicht alles entgegengesetzt.
  const members = team.people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
  const kinds = new Set(AREAS.map((a) => teamAreaFinding(members, a.key).kind));
  assert.ok(kinds.size >= 2, `nur ein Zustand: ${[...kinds].join(",")}`);
  assert.ok(AREAS.every((a) => areaPattern(team.people[0]!.workstyle, a.key).kind !== "insufficient"));
  assert.ok(EXAMPLE_AREAS.length >= 10);
  assert.ok(EXAMPLE_VENTURE.blocks.length > 0);
});

test("die Beispielperson hat alles, was der Langbericht braucht", () => {
  const own = exampleOwn();
  assert.equal(own.name, "Anna");
  assert.ok(validProductProfile(own.workstyle));
  assert.ok(own.strengths.length > 0 && own.direction.length > 0 && own.values.length > 0);
  assert.ok(own.capabilityMap.families.length > 0);
});

test("die Seiten sind nur für Angemeldete, ohne Datenbankzugriff auf Berichte und ohne Wege in ein echtes Team", () => {
  for (const [path, login] of [
    ["src/app/(product)/align/beispiel/team/page.tsx", "/login?next=/align/beispiel/team"],
    ["src/app/(product)/align/beispiel/ich/page.tsx", "/login?next=/align/beispiel/ich"],
  ] as const) {
    const page = read(path);
    assert.ok(page.includes(login), path);
    assert.match(page, /robots: \{ index: false, follow: false \}/);
    // Keine Berichtsdaten aus der Datenbank: nur die festen Beispieldaten.
    assert.doesNotMatch(page, /getProductTeam|getProfileReadModel|from\("/);
    assert.match(page, /example\b/);
  }
  const team = read("src/features/reporting/langbericht/TeamLangbericht.tsx");
  // Keine Wege ins Team im Beispiel (und seit 02.12.2026 auch nicht fuer die Begleitung): noLinks = example || staff.
  assert.match(team, /const noLinks = example \|\| staff;/);
  assert.match(team, /!== "insufficient" && !noLinks/);
  assert.match(team, /noLinks \? "hidden" : "no-print"/);
  assert.match(read("src/features/navigation/productChromePath.ts"), /\/align\/beispiel\//);
  // Der Weg dorthin steht im Produkt.
  assert.match(read("src/app/(product)/teams/[teamId]/roles/page.tsx"), /\/align\/beispiel\/team/);
  assert.match(read("src/app/me/profile/page.tsx"), /\/align\/beispiel\/ich/);
});

test("der Vorhaben-Vergleich im Beispiel hat Antworten aller drei Personen und zeigt Einigkeit und Unterschiede", async () => {
  const { exampleVenturePeople } = await import("@/features/examples/exampleReport");
  const { compareBeta } = await import("@/features/modules/ventureBeta/compare");
  const people = exampleVenturePeople();
  assert.equal(people.length, 3);
  assert.ok(people.every((person) => person.answers.length >= 10));
  const signals = new Set(compareBeta(people).map((result) => result.signal));
  assert.ok(signals.size >= 2, `nur ein Signal: ${[...signals].join(",")}`);
  // Der Weg zum Beispiel steht auf der Vorhaben-Seite des Teams.
  assert.match(read("src/app/(product)/teams/[teamId]/vorhaben-beta/page.tsx"), /\/align\/beispiel\/vorhaben/);
});
