import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { hintCounts, hintFeed, hintState } from "@/features/advisor/hintFeedModel";
import type { SetupHint } from "@/features/teams/programSetupHintsData";

/**
 * Hinweise und Antworten (09.12.2026): alle Hinweise ans Founder Setup ueber alle Teams, mit Stand und neuester Bewegung zuerst;
 * fuers Team die offenen Hinweise auch auf der Teamseite.
 */
const read = (path: string) => readFileSync(path, "utf8");
const hint = (id: string, created: string, replies: { at: string; team: boolean }[] = [], resolved = false): SetupHint => ({
  hintId: id, programId: "p1", itemKey: "time_commitment", body: `Hinweis ${id}`, createdAt: created, author: "Maria", orgName: "HIT", resolved,
  replies: replies.map((reply, index) => ({ replyId: `${id}-${index}`, body: "Antwort", createdAt: reply.at, author: reply.team ? "Lea" : "Maria", fromTeam: reply.team })),
});

test("Stand: offen ohne Antwort des Teams, beantwortet wenn das Team zuletzt geantwortet hat, erledigt wenn markiert", () => {
  assert.equal(hintState(hint("a", "2026-12-09T09:00:00Z")), "open");
  assert.equal(hintState(hint("b", "2026-12-09T09:00:00Z", [{ at: "2026-12-09T10:00:00Z", team: true }])), "answered");
  assert.equal(hintState(hint("c", "2026-12-09T09:00:00Z", [{ at: "2026-12-09T10:00:00Z", team: true }, { at: "2026-12-09T11:00:00Z", team: false }])), "open", "die Begleitung hat zuletzt geantwortet");
  assert.equal(hintState(hint("d", "2026-12-09T09:00:00Z", [], true)), "done");
});

test("Liste: neueste Bewegung zuerst, Filter nach Stand und Team, Zaehler je Stand", () => {
  const groups = [
    { programId: "p1", teamName: "Süßmäuse", hints: [hint("a", "2026-12-08T09:00:00Z"), hint("b", "2026-12-07T09:00:00Z", [{ at: "2026-12-09T12:00:00Z", team: true }])] },
    { programId: "p2", teamName: "Hebammen-App", hints: [hint("c", "2026-12-09T08:00:00Z", [], true)] },
  ];
  assert.deepEqual(hintFeed(groups).map((entry) => entry.hintId), ["b", "c", "a"]);
  assert.deepEqual(hintFeed(groups, "open").map((entry) => entry.hintId), ["a"]);
  assert.deepEqual(hintFeed(groups, "all", "p2").map((entry) => entry.hintId), ["c"]);
  assert.equal(hintFeed(groups)[0]!.teamName, "Süßmäuse");
  assert.deepEqual(hintCounts(groups), { open: 1, answered: 1, done: 1 });
});

test("Einbau: Ansicht „Hinweise“ bei den Teams der Begleitung, Board nur in dieser Ansicht; offene Hinweise auf der Teamseite", () => {
  const page = read("src/app/(product)/advisor/teams/page.tsx");
  assert.match(page, /const hintsView = ansicht === "hinweise";/);
  assert.match(page, /const hintGroups = hintsView\s*\?/);
  assert.match(page, /data-teams-view-hints/);
  assert.match(read("src/features/advisor/HintFeed.tsx"), /\/advisor\/teams\/\$\{encodeURIComponent\(entry\.programId\)\}\/setup#thema-\$\{entry\.itemKey\}/);
  const team = read("src/app/(product)/teams/[teamId]/page.tsx");
  assert.match(team, /<OpenSetupHints teamId=\{teamId\} itemKeys=\{await openHintKeysPromise\} \/>/);
  assert.match(team, /hints\.filter\(\(hint\) => !hint\.resolved\)/);
  for (const locale of ["de", "en"]) {
    const advisor = JSON.parse(read(`messages/${locale}/advisor.json`)).programTeams;
    assert.ok(advisor.views.hints && advisor.hintsFeed.title, locale);
    for (const key of ["open", "answered", "done", "all"]) assert.ok(advisor.hintsFeed.filters[key] && advisor.hintsFeed.empty[key], `${locale} ${key}`);
  }
});
