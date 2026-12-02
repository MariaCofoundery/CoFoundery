import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_ITEMS, type EcOptionId } from "@/features/instruments/emotional/registry";
import { EC_SHAREABLE_AREAS, EC_TEAM_TALK_TOPIC, EC_TEAM_UNS, buildEcTeam, type EcTeamModel, type EcTeamPerson } from "@/features/reporting/emotional/teamModel";

/**
 * Teamvergleich „Emotionale Kompetenzen“ (02.12.2026): eigene Freigabe je Bereich, gegenseitig, nie Block 8, nie
 * Vertrauen, nie Kontrollfragen; jeder Zustand hat Text in beiden Sprachen; kein Urteil; nur Mitglieder lesen.
 */
const messages = {
  de: JSON.parse(readFileSync("messages/de/emotional.json", "utf8")).report,
  en: JSON.parse(readFileSync("messages/en/emotional.json", "utf8")).report,
};
const lookup = (obj: unknown, key: string) => key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
const OPTS: EcOptionId[] = ["A", "B", "C", "D"];
function seeded(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

function person(rand: () => number, i: number, areas: string[]): EcTeamPerson {
  const answers: EcStoredAnswer[] = EC_ITEMS.filter(it => areas.includes(it.area)).map(it => {
    if (it.format === "most_least") { const most = OPTS[Math.floor(rand() * 4)]; const rest = OPTS.filter(o => o !== most); return { item_key: it.key, item_version: "v1.0", most_option: most, least_option: rest[Math.floor(rand() * 3)] }; }
    if (it.format === "frequency5") return { item_key: it.key, item_version: "v1.0", scale_value: 1 + Math.floor(rand() * 5) };
    return { item_key: it.key, item_version: "v1.0", scale_value: 1 + Math.floor(rand() * 6) };
  });
  return { personId: `p${i}`, name: ["Anna", "Ben", "Cem", "Dana"][i], isViewer: i === 0, hasResult: true, visibleAreas: areas, answers };
}

function keysOf(m: EcTeamModel): string[] {
  const k = ["team.title", "team.lead", "team.notice", "team.both", "team.all", "team.waiting", "team.map.title", "team.map.text", "team.together.title", "team.together.none", "team.differ.title", "team.differ.line", "team.differ.none", "team.practice.title", "team.practice.none", "team.areas.title", "team.areas.talk"];
  for (const f of m.strengths) k.push(`team.strength.${f}`, `families.${f}.name`);
  for (const f of m.practice) k.push(`team.practiceText.${f}`);
  for (const d of m.differences) k.push(`team.differQuestion.${d.family}`);
  for (const a of m.areas) {
    k.push(`areas.${a.area}.title`, `team.talk.${a.area}`, `takeaways.topics.${EC_TEAM_TALK_TOPIC[a.area]}`);
    if (a.area === "UNS") { k.push(`team.uns.${a.uns}`); continue; }
    k.push(`team.areas.${a.pattern}`);
    for (const p of a.people) k.push(a.area === "REF" ? `team.refGroup.${p.top}` : p.top === "mixed" ? "arc.mixedName" : `families.${p.top}.name`);
  }
  return k;
}

test("Zufällige Teams (2 bis 4 Personen, zufällige Freigaben): jeder Satz existiert in beiden Sprachen", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = seeded(seed);
    const size = 2 + (seed % 3);
    const people = Array.from({ length: size }, (_, i) => person(rand, i, EC_SHAREABLE_AREAS.filter(() => rand() < 0.7)));
    const m = buildEcTeam(people);
    for (const key of keysOf(m)) for (const loc of ["de", "en"] as const) {
      assert.equal(typeof lookup(messages[loc], key), "string", `seed ${seed}: ${loc} fehlt ${key}`);
    }
    // Ein Bereich erscheint nur, wenn mindestens zwei Personen ihn sehen.
    for (const a of m.areas) assert.ok(a.people.length >= 2, `seed ${seed}: ${a.area}`);
    // Gemeinsam, Übungsfeld und Unterschied schließen sich je Vorgehensweise aus.
    for (const f of m.strengths) assert.ok(!m.practice.includes(f) && !m.differences.some(d => d.family === f));
  }
});

test("Gefühle im Team: Ansteckung und Auffangen werden zusammen beschrieben, nie widersprüchlich", () => {
  const uns = (caught: number, steady: number): EcStoredAnswer[] => [
    { item_key: "UNS-01", item_version: "v1.0", scale_value: caught }, { item_key: "UNS-03", item_version: "v1.0", scale_value: steady },
  ];
  const team = (...rows: [number, number][]) => buildEcTeam(rows.map(([c, s], i) => ({ personId: `p${i}`, name: `P${i}`, isViewer: i === 0, hasResult: true, visibleAreas: ["UNS"], answers: uns(c, s) })))
    .areas.find(a => a.area === "UNS")!;
  assert.equal(team([5, 5], [5, 5]).uns, "allCaughtAllSteady");
  assert.equal(team([5, 5], [5, 1]).uns, "allCaughtSomeSteady");
  assert.equal(team([5, 1], [5, 1]).uns, "allCaughtNoSteady");
  assert.equal(team([1, 5], [5, 1]).uns, "someSteady");
  assert.equal(team([1, 5], [1, 5]).uns, "allSteady");
  assert.equal(team([1, 1], [5, 1]).uns, "noSteady");
  assert.equal(team([1, 5], [5, 1], [1, 5]).steadyCount, 2);
  for (const loc of ["de", "en"] as const) for (const k of EC_TEAM_UNS) {
    const text = lookup(messages[loc], `team.uns.${k}`) as string;
    assert.equal(typeof text, "string", `${loc} ${k}`);
    // Wer auffaengt, wird nicht gefragt, wer Ruhe hineinbringt.
    if (k.endsWith("AllSteady") || k === "allSteady") assert.doesNotMatch(text, /Wer bringt|Who brings/);
    if (k.includes("SomeSteady") || k === "someSteady") assert.match(text, /\{count, plural, one/);
  }
});

test("Ohne gemeinsam geteilten Bereich gibt es nichts zu vergleichen", () => {
  const rand = seeded(9);
  assert.equal(buildEcTeam([person(rand, 0, ["KON"]), person(rand, 1, [])]).ready, false);
  assert.equal(buildEcTeam([person(rand, 0, ["KON"]), person(rand, 1, ["KON"])]).ready, true);
  assert.equal(buildEcTeam([person(rand, 0, ["KON"]), { ...person(rand, 1, ["KON"]), hasResult: false }]).ready, false);
});

test("Datenbank: teilbar nur WAHR, REG, KON, FB, REF, UNS; gegenseitig; nie Block 8; protokolliert; Austritt beendet", () => {
  const sql = readFileSync("../supabase/migrations/20270601120000_emotional_competence_team.sql", "utf8").replace(/^\s*--.*$/gm, "");
  assert.match(sql, /area text not null check \(area in \('WAHR','REG','KON','FB','REF','UNS'\)\)/);
  assert.doesNotMatch(sql, /ec_strain_answers|'VER'|'BEL'|'QC'/);
  assert.match(sql, /select coalesce\(array_agg\(a order by a\), '\{\}'\) into visible from unnest\(their_areas\) a where a = any \(my_areas\);/);
  assert.match(sql, /is_current_user_founder_team_member\(p_team_id\)/);
  assert.match(sql, /'team_share', p_team_id, 'granted'/);
  assert.match(sql, /after delete on public\.founder_team_members/);
  assert.doesNotMatch(sql, /consent_team_share_on_join|program_viewer_sees|has_advisor/);
});

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

test("Nur Mitglieder lesen den Teamvergleich; Advisor, Programme, FIND und der Teambeitritt fassen ihn nicht an", () => {
  const readers = filesUnder("src").filter(p => !p.includes("__tests__") && /get_ec_team|set_ec_team_share|ec_team_shares/.test(code(p)));
  assert.deepEqual(readers.sort(), [
    "src/app/me/profile/emotionale-kompetenzen/page.tsx",
    "src/features/account/accountExport.ts",
    "src/features/instruments/emotional/actions.ts",
    "src/features/reporting/emotional/teamData.ts",
  ].sort());
  const page = code("src/app/(product)/teams/[teamId]/emotionale-kompetenzen/page.tsx");
  assert.match(page, /getFounderTeamHomebase\(teamId, user\.id, supabase\)/);
  assert.match(page, /if \(!team\) return <TeamUnavailable/);
  const view = code("src/features/reporting/emotional/EcTeamView.tsx");
  assert.doesNotMatch(view, /percent|score|Prozent|kompatib/i);
  for (const loc of ["de", "en"] as const) assert.doesNotMatch(JSON.stringify(messages[loc].team), /%|Score|kompatibel|compatib|passt zusammen/i);
});

test("Beta-Hinweis: Fragebogen, Bericht und Teamvergleich zeigen ihn; Align, Profilkarte und Team-Startseite tragen ein Beta-Kennzeichen", () => {
  for (const loc of ["de", "en"] as const) {
    const all = JSON.parse(readFileSync(`messages/${loc}/emotional.json`, "utf8"));
    assert.match(all.beta.badge, /Beta/);
    assert.ok(all.beta.text.length > 40);
  }
  for (const path of ["src/app/(product)/profile/emotionale-kompetenzen/page.tsx", "src/features/reporting/emotional/EcReportView.tsx", "src/features/reporting/emotional/EcTeamView.tsx"]) {
    assert.match(code(path), /<EcBetaNote badge=\{tBeta\("badge"\)\} text=\{tBeta\("text"\)\}/, path);
  }
  assert.equal((code("src/features/align/AlignOverview.tsx").match(/beta: t\("status\.beta"\)/g) ?? []).length, 2);
  assert.match(code("src/features/profile/ProfileCards.tsx"), /t\("emotional\.beta"\)/);
  const home = code("src/app/(product)/teams/[teamId]/page.tsx");
  assert.match(home, /t\("extras\.emotional\.beta"\)/);
  assert.match(home, /\/emotionale-kompetenzen`\}/);
});

test("Block 8 bleibt an und sagt auf dem Einwilligungsbildschirm, dass er noch getestet wird", () => {
  for (const loc of ["de", "en"] as const) {
    const flow = JSON.parse(readFileSync(`messages/${loc}/emotional.json`, "utf8")).flow;
    assert.match(flow.strainTest, /getestet|tested/);
  }
  const ui = code("src/features/instruments/emotional/EcFlow.tsx");
  assert.ok(ui.indexOf('t("strainTest")') > ui.indexOf('t("strainText")') && ui.indexOf('t("strainTest")') < ui.indexOf('t("strainConsent")'));
  assert.match(code("src/features/instruments/emotional/current.ts"), /EC_STRAIN_TEXT_VERSION = "ec-strain-2026-12-02b"/);
});
