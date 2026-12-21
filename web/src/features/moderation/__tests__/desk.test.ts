import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ACTION_LEVELS, deskErrorResult, deskUrl, deskView, MODERATOR_KINDS, suspensionEnd } from "@/features/moderation/deskModel";

const source = (path: string) => readFileSync(path, "utf8");

test("Ansichten: Team nur fuer Admins, Unbekanntes faellt auf Offen", () => {
  assert.equal(deskView("team", true), "team");
  assert.equal(deskView("team", false), "offen");
  assert.equal(deskView(["massnahmen"], true), "offen");
  assert.equal(deskView("massnahmen", false), "massnahmen");
  assert.equal(deskUrl("offen"), "/admin/moderation");
  assert.equal(deskUrl("massnahmen", "confirmed"), "/admin/moderation?ansicht=massnahmen&ergebnis=confirmed");
});

test("Stufen wie im Bauplan: Moderation nur 1 und 2", () => {
  assert.deepEqual(ACTION_LEVELS, { notice: 1, hide: 2, warning: 3, suspension: 4, demotion: 4, exclusion: 5 });
  assert.deepEqual(MODERATOR_KINDS, ["notice", "hide"]);
});

test("Fehler der Datenbank werden zu verstaendlichen Rueckmeldungen, Unbekanntes bleibt allgemein", () => {
  assert.equal(deskErrorResult("moderation_hearing_running"), "hearing_running");
  assert.equal(deskErrorResult("moderation_second_person_required"), "second_person");
  assert.equal(deskErrorResult("moderation_appeal_involved"), "appeal_involved");
  assert.equal(deskErrorResult("duplicate key value violates something secret"), "error");
  assert.equal(deskErrorResult(undefined), "error");
});

test("Sperre endet am Abend des gewaehlten Tages in Berlin, nie in der Vergangenheit", () => {
  const now = new Date("2026-12-21T10:00:00Z");
  assert.equal(suspensionEnd("2027-01-10", now), "2027-01-10T21:59:00.000Z");
  for (const bad of ["2026-12-20", "2027-02-30", "10.01.2027", "", null]) assert.equal(suspensionEnd(bad, now), null, String(bad));
});

test("Jede Rueckmeldung hat einen Text in beiden Sprachen", () => {
  const de = JSON.parse(source("messages/de/moderation.json")).desk;
  const en = JSON.parse(source("messages/en/moderation.json")).desk;
  const model = source("src/features/moderation/deskModel.ts");
  const results = [...model.matchAll(/^\s+"([a-z_]+)",$/gm)].map((match) => match[1]);
  assert.ok(results.length >= 20);
  for (const key of results) {
    assert.ok(de.results[key], `de ${key}`);
    assert.ok(en.results[key], `en ${key}`);
  }
});

test("Seite: Zugang ueber can_moderate, Team und Weg zurueck nur fuer Admins", () => {
  const page = source("src/app/(product)/admin/moderation/page.tsx");
  assert.match(page, /requireModerator\(\)/);
  assert.match(page, /isAdmin \? \["offen", "erledigt", "massnahmen", "team"\] : \["offen", "erledigt", "massnahmen"\]/);
  assert.match(page, /\{isAdmin \? \(\s*<Link href="\/admin"/);
  const access = source("src/features/moderation/access.ts");
  assert.match(access, /client\.rpc\("can_moderate"\)/);
});

test("Kurzsicht: keine Bewertung, kein Profil-Link; Pflichtmail nur ohne Inhalt", () => {
  const desk = source("src/features/moderation/ModerationDesk.tsx");
  assert.doesNotMatch(desk, /score|%|href=\{`\/connect\/people/);
  const notify = source("src/features/moderation/moderationNotify.ts");
  assert.match(notify, /const PATH = "\/moderation"/);
  assert.doesNotMatch(notify, /reason|message:/);
  // Ausblenden: kein Hinweis in der Datenbank, also auch keine Mail.
  assert.match(source("src/features/moderation/deskActions.ts"), /kind !== "hide" && \(created\.status === "active" \|\| created\.hearing\)\) await sendModerationMail/);
});

test("Moderator:innen ohne Admin-Rolle sehen den Menuepunkt Moderation", () => {
  const shell = source("src/features/navigation/ProductShell.tsx");
  assert.match(shell, /isModerator && !isPlatformAdmin \? \(\s*<MobileMenuLink href="\/admin\/moderation"/);
  assert.match(shell, /isModerator && !isPlatformAdmin \? \(\s*<Link\s+href="\/admin\/moderation"/);
  assert.match(source("src/app/layout.tsx"), /rpc\("is_platform_moderator"\)/);
});
