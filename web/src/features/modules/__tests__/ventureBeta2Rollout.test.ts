import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { TradeoffsComparisonPerson } from "@/features/modules/tradeoffs/teamParse";
import { ventureSideBySideRows, VENTURE_SIDE_ITEMS } from "@/features/modules/ventureBeta/sideBySideRows";
import { IN_APP_NOTICE_KINDS } from "@/features/notifications/inAppNotice";

/**
 * Neue Fassung der Vorhaben-Fragen ausrollen (07.12.2026): Hinweis im Nachrichtenfeld, frühere Antworten auf der Profilkarte, Wartetexte
 * im Team, Vorhaben-Zeilen in „Nebeneinander“. Nichts davon übernimmt still oder vergleicht Beta 1 mit Beta 2.
 */
const read = (path: string) => readFileSync(path, "utf8");
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const MIGRATION = "../supabase/migrations/20270618120000_venture_beta2_notice.sql";

test("Hinweis im Nachrichtenfeld: einmal je Person und Vorhaben, nur mit Beta-1-Abgabe und ohne Beta-2-Abgabe, erledigt sich mit der Abgabe", () => {
  assert.ok((IN_APP_NOTICE_KINDS as readonly string[]).includes("venture_questions_extended"));
  const sql = read(MIGRATION);
  assert.match(sql, /'venture_questions_extended'\n\]::text\[\]\)\);/);
  assert.match(sql, /where a\.instrument_id = 'venture-alignment-v2-beta1'\n  and a\.submitted_at is not null/);
  assert.match(sql, /b\.instrument_id = 'venture-alignment-v2-beta2' and b\.submitted_at is not null/);
  assert.match(sql, /join public\.founder_team_members m on m\.team_id = a\.venture_id and m\.user_id = a\.user_id/, "nur aktuelle Mitglieder");
  assert.match(sql, /on conflict on constraint in_app_notices_unique do nothing/);
  assert.match(sql, /'\/founder-alignment\/vorhaben\/beta\?venture=' \|\| a\.venture_id::text/);
  const actions = code("src/features/modules/ventureBeta/actions.ts");
  assert.match(actions, /\.eq\("kind", "venture_questions_extended"\)\s*\.eq\("subject_id", ventureId\)/);
  for (const locale of ["de", "en"]) assert.ok(JSON.parse(read(`messages/${locale}/notices.json`)).kinds.venture_questions_extended, locale);
});

test("Profilkarte: nur Beta 1 abgegeben - die unveränderten Antworten als frühere Fassung, mit Hinweis, nie als aktueller Stand", () => {
  const page = code("src/app/me/profile/page.tsx");
  assert.match(page, /const earlierRows = betaState\?\.takeoverSource === "beta1" \? betaState\.takeover : null;/);
  assert.match(page, /: \("earlier" as const\)/);
  assert.match(code("src/features/profile/ProfileCards.tsx"), /props\.ventureBeta\.state === "earlier" \? <p className="pc-earlier" data-venture-earlier>/);
  for (const locale of ["de", "en"]) assert.ok(JSON.parse(read(`messages/${locale}/profile.json`)).cards.venture.earlier, locale);
});

test("Wartetexte: wer die frühere Fassung abgegeben hat, liest „erweitert“ statt „noch nicht begonnen“", () => {
  assert.match(code("src/features/modules/ventureBeta/teamData.ts"), /export async function hasEarlierVentureSubmission/);
  assert.match(code("src/app/(product)/teams/[teamId]/vorhaben-beta/page.tsx"), /text=\{extended \? t\("report\.notReadyExtended"\) : t\("report\.notReady"\)\}/);
  assert.match(code("src/features/teams/TeamGlance.tsx"), /data\.venture\.extended/);
});

test("Nebeneinander: Vorhaben-Zeilen je Person, „–“ wo eine Anschlussfrage nicht galt, Ton nur aus dem Vergleich", () => {
  const person = (id: string, answers: Record<string, Record<string, unknown>>): TradeoffsComparisonPerson => ({
    personId: id, name: id, isViewer: false,
    answers: Object.entries(answers).map(([item_key, value]) => ({ item_key, value, missing_reason: null })),
  });
  const people = [
    person("a", { A02: { optionId: "A02_o1" }, C07: { optionId: "C07_o5" }, C09: { optionId: "C09_o5" }, C05: { optionId: "C05_o2" }, M01: { optionId: "M01_o1" } }),
    person("b", { A02: { optionId: "A02_o2" }, C07: { optionId: "C07_o3" }, C08: { optionId: "C08_o5" }, C11: { optionId: "C11_o3" }, C09: { optionId: "C09_o3" }, C05: { optionId: "C05_o5" }, M01: { optionId: "M01_o1" } }),
  ];
  const rows = ventureSideBySideRows(people, ["a", "b"], "de");
  assert.deepEqual(rows.map((row) => row.itemId), [...VENTURE_SIDE_ITEMS]);
  const row = (id: string) => rows.find((entry) => entry.itemId === id)!;
  assert.deepEqual(row("A02").words, ["Das Vorhaben selbst", "Ein Job in Vollzeit"]);
  assert.deepEqual(row("C07").words, ["31–40 Std./Woche", "11–20 Std./Woche"]);
  assert.deepEqual(row("C11").words, ["–", "Ich behalte ihn, das Vorhaben läuft dauerhaft nebenher"]);
  assert.equal(row("C11").tone, null, "nur eine Person hat die Frage bekommen: kein Vergleich");
  assert.equal(row("C05").tone, "clarify", "Erwartung trifft auf einen anderen Plan");
  assert.equal(row("C09").tone, "clarify");
  assert.equal(row("M01").tone, "same");
  assert.ok(!VENTURE_SIDE_ITEMS.some((id) => /p$/.test(id)), "keine privaten Betraege");
  const view = code("src/features/teams/TeamSideBySide.tsx");
  assert.ok(view.indexOf('group(r("Stärken und Antrieb"') < view.indexOf('group(r("Vorhaben"'), "Vorhaben steht zuletzt");
  assert.doesNotMatch(view, /\d\s?%|score|kompatibel|Gesamtwert/i);
});
