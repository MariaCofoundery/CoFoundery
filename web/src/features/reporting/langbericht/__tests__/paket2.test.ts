import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_ITEMS, type EcOptionId } from "@/features/instruments/emotional/registry";
import { EC_FAMILIES } from "@/features/reporting/emotional/families";
import { EC_SELF_STRENGTHS, ecStrengths } from "@/features/reporting/emotional/model";
import { EC_SHAREABLE_AREAS, buildEcTeam, type EcTeamPerson } from "@/features/reporting/emotional/teamModel";
import { EC_LB } from "@/features/reporting/langbericht/copy";
import { LB_GLANCE_ORDER, ecLongGlance, ecTeamAreaSentences, ecTeamStrengthLines } from "@/features/reporting/langbericht/ecLong";

/**
 * Paket 2 der ausfuehrlichen Berichte (04.12.2026): Kapitel „Im Miteinander (Emotionale Kompetenzen)“ im Ich- und im Teambericht.
 * Zuerst Staerken, dann „Wenn es schwierig wird“; nie Vertrauen oder Erholung; die Begleitung bekommt das Kapitel nie.
 */
const OPTS: EcOptionId[] = ["A", "B", "C", "D"];
function seeded(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const NAMES = ["Anna", "Ben", "Cem", "Dana"];

function answersFor(rand: () => number, areas?: string[]): EcStoredAnswer[] {
  return EC_ITEMS.filter((it) => !areas || areas.includes(it.area)).map((it) => {
    if (it.format === "most_least") { const most = OPTS[Math.floor(rand() * 4)]; const rest = OPTS.filter((o) => o !== most); return { item_key: it.key, item_version: "v1.0", most_option: most, least_option: rest[Math.floor(rand() * 3)] }; }
    if (it.format === "frequency5") return { item_key: it.key, item_version: "v1.0", scale_value: 1 + Math.floor(rand() * 5) };
    return { item_key: it.key, item_version: "v1.0", scale_value: 1 + Math.floor(rand() * 6) };
  });
}
function person(rand: () => number, i: number, areas: string[]): EcTeamPerson {
  return { personId: `p${i}`, name: NAMES[i], isViewer: i === 0, hasResult: true, visibleAreas: areas, answers: answersFor(rand, areas) };
}

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, shape(v)]));
  return typeof value;
}

test("Texte: Deutsch und Englisch haben dieselben Schlüssel, nichts ist leer", () => {
  assert.deepEqual(shape(EC_LB.en), shape(EC_LB.de));
  const walk = (value: unknown, path: string) => {
    if (typeof value === "string") assert.ok(value.trim().length > 0 || path.endsWith("and"), `leer: ${path}`);
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
  };
  walk(EC_LB.de, "de");
  walk(EC_LB.en, "en");
  for (const locale of ["de", "en"] as const) {
    for (const key of EC_SELF_STRENGTHS) assert.ok(EC_LB[locale].strengths[key].text && EC_LB[locale].strengths[key].use, `${locale} ${key}`);
    for (const family of EC_FAMILIES) {
      assert.ok(EC_LB[locale].wayUse[family] && EC_LB[locale].waySo[family] && EC_LB[locale].wayOften[family].length === 2, `${locale} ${family}`);
    }
  }
});

test("Kein Wert, kein Typ, keine Ampel in den Kapiteltexten", () => {
  const all = JSON.stringify(EC_LB);
  assert.doesNotMatch(all, /\d+\s*%|Punkte|Score|Note\b|Typ\b|kompatibel|compatible|Ampel/i);
  assert.doesNotMatch(all, /Vertrauen|Erholung|\btrust\b|recovery/i);
});

test("Ich: höchstens drei Stärken, jede mit Text, und nie Vertrauen oder Erholung im Kapitel", () => {
  assert.deepEqual([...LB_GLANCE_ORDER].sort(), ["FB", "KON", "REF", "REG", "UNS", "WAHR"]);
  for (let seed = 1; seed <= 300; seed++) {
    const answers = answersFor(seeded(seed));
    const strengths = ecStrengths(answers);
    assert.ok(strengths.length <= 3, `seed ${seed}`);
    assert.equal(new Set(strengths.map((s) => (s.kind === "self" ? s.key : s.family))).size, strengths.length, `seed ${seed}: doppelt`);
    for (const row of ecLongGlance(answers)) assert.ok(!["VER", "BEL"].includes(row.area), `seed ${seed}: ${row.area}`);
  }
});

test("Team: je Bereich ein vollständiger Satz, alle genannten Personen kommen vor, keine leeren Halbsätze", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = seeded(seed);
    const size = 2 + (seed % 3);
    const people = Array.from({ length: size }, (_, i) => person(rand, i, EC_SHAREABLE_AREAS.filter(() => rand() < 0.8)));
    const model = buildEcTeam(people);
    for (const locale of ["de", "en"] as const) {
      const sentences = ecTeamAreaSentences(model, locale);
      for (const s of sentences) {
        assert.ok(!["VER", "BEL", "UNS"].includes(s.area), `seed ${seed}: ${s.area}`);
        assert.match(s.text, /\.$/, `seed ${seed}: Punkt am Ende`);
        assert.doesNotMatch(s.text, /undefined|\{|\}|  |\s,|,,/, `seed ${seed} ${locale}: ${s.text}`);
        const area = model.areas.find((a) => a.area === s.area)!;
        for (const p of area.people) assert.ok(s.text.includes(p.name) || s.text.startsWith(EC_LB[locale].all[2].split(" ")[0]) || Object.values(EC_LB[locale].all).some((all) => s.text.includes(all)), `seed ${seed}: ${p.name} fehlt in ${s.text}`);
      }
      const lines = ecTeamStrengthLines(model, locale);
      assert.ok(lines.length <= 3, `seed ${seed}`);
      for (const line of lines) assert.doesNotMatch(line, /undefined|\{|\}/, line);
    }
  }
});

test("Team: Halbsätze - einer allein, zwei gleich, zwei verschieden (Deutsch)", () => {
  const model = (tops: (string | null)[]) => ({
    ready: true,
    people: [],
    differences: [],
    areas: [{ area: "KON", people: tops.map((top, i) => ({ personId: `p${i}`, name: NAMES[i], isViewer: false, top })) }],
  }) as unknown as Parameters<typeof ecTeamAreaSentences>[0];
  const [same] = ecTeamAreaSentences(model(["ansprechen", "ansprechen"]), "de");
  assert.equal(same.text, `sprechen ${EC_LB.de.all[2]} an, was zwischen euch steht.`);
  const [differ] = ecTeamAreaSentences(model(["ansprechen", "abstand"]), "de");
  assert.match(differ.text, /^spricht Anna an, was zwischen euch steht, Ben /);
  const [three] = ecTeamAreaSentences(model(["ansprechen", "abstand", "ansprechen"]), "de");
  assert.match(three.text, /^sprechen Anna und Cem an, was zwischen euch steht, Ben /);
  const [four] = ecTeamAreaSentences(model(["ansprechen", "abstand", "verstehen", "laufen"]), "de");
  assert.ok(four.text.includes(` ${EC_LB.de.and} Dana `), four.text);
});

test("Stimmung im Team nur als Stärke: kein Satz, dass sich Unruhe auf jemanden überträgt", () => {
  for (const locale of ["de", "en"] as const) {
    assert.doesNotMatch(EC_LB[locale].steady.template, /überträgt|spread/i);
    assert.doesNotMatch(JSON.stringify(EC_LB[locale].phrases), /überträgt|spreads to/i);
  }
  assert.ok(!("UNS" in EC_LB.de.phrases));
});

test("Einbau: Ich-Bericht mit Kapitel nach Kapitel 6 und mitzählenden Nummern", () => {
  const src = code("src/features/reporting/langbericht/Langbericht.tsx");
  assert.doesNotMatch(src, /r\("Kapitel \d+", "Chapter \d+"\)/, "keine festen Kapitelnummern mehr");
  assert.ok(src.indexOf('["s6"') < src.indexOf('["s6e"') && src.indexOf('["s6e"') < src.indexOf('["s7"'));
  assert.match(src, /props\.emotional \? \(\[\["s6e"/);
  assert.match(src, /<IchEcBox /);
  assert.match(src, /<IchEcChapter [^>]*noLinks=\{Boolean\(props\.example\)\}/);
  const page = code("src/app/me/profile/langbericht/page.tsx");
  assert.match(page, /getMyEmotionalCompetence\(\)/);
  assert.match(page, /emotional=\{emotional\}/);
  assert.doesNotMatch(code("src/app/(product)/align/beispiel/ich/page.tsx"), /emotional=/, "Beispiel ohne Kapitel");
});

test("Einbau: Teambericht - nur fürs Team, nie für die Begleitung, Namen wie im Rest des Berichts", () => {
  const src = code("src/features/reporting/langbericht/TeamLangbericht.tsx");
  assert.match(src, /\["s4e", .*!staff && ecTeam !== undefined\]/);
  assert.match(src, /!staff && ecTeam !== undefined \? <TeamEcBox /);
  assert.match(src, /!staff && ecTeam !== undefined \? \(\s*<TeamEcChapter /);
  assert.match(src, /distinctNames\(firstNames\(ecTeam\.people\)\)/);
  const page = code("src/app/(product)/teams/[teamId]/langbericht/page.tsx");
  assert.match(page, /getEcTeam\(client, teamId\)/);
  assert.match(page, /ecTeam=\{ecTeam\}/);
  assert.doesNotMatch(code("src/app/(product)/advisor/teams/[programId]/teamvergleich/ausfuehrlich/page.tsx"), /ecTeam|getEcTeam/, "Begleitung ohne Kapitel");
  assert.doesNotMatch(code("src/app/(product)/align/beispiel/team/page.tsx"), /ecTeam/, "Beispiel ohne Kapitel");
  const chapter = code("src/features/reporting/langbericht/EcLongChapter.tsx") + code("src/features/reporting/langbericht/ecLong.ts");
  assert.doesNotMatch(chapter, /"VER"|"BEL"|strain|ec_strain/);
});

test("Ruhe reinbringen nur einmal: steht es bei den Stärken, fällt der Halbsatz bei der Stimmung im Team weg", () => {
  const src = code("src/features/reporting/langbericht/EcLongChapter.tsx");
  assert.match(src, /hasSteady = strengths\.some\(\(s\) => s\.kind === "self" && s\.key === "steady"\)/);
  assert.match(src, /row\.area === "UNS" && hasSteady && row\.key\.endsWith\("_steady"\)/);
  for (const locale of ["de", "en"] as const) {
    assert.doesNotMatch(EC_LB[locale].unsShort.caught + EC_LB[locale].unsShort.calm, /Ruhe|calm into/);
  }
});
