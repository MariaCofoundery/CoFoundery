import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_ITEMS, type EcOptionId } from "@/features/instruments/emotional/registry";
import { EC_PREVIEW_ORDER, buildEcReport, ecPreviewGlance, type EcGlanceRow } from "@/features/reporting/emotional/model";

/**
 * „Auf einen Blick“ (03.12.2026, mit Maria abgestimmt): je Bereich ein Satz aus allen Antworten, fetter Anfang und Fortsetzung,
 * Vorschau hoechstens vier Saetze ohne Vertrauen und Erholung, Vertrauen nur mit dem, was angegeben ist.
 */
const messages = {
  de: JSON.parse(readFileSync("messages/de/emotional.json", "utf8")).report,
  en: JSON.parse(readFileSync("messages/en/emotional.json", "utf8")).report,
};
const lookup = (obj: unknown, key: string) => key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
const OPTS: EcOptionId[] = ["A", "B", "C", "D"];
function seeded(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function answers(rand: () => number): EcStoredAnswer[] {
  return EC_ITEMS.filter(i => i.area !== "BEL").map(item => {
    if (item.format === "most_least") {
      const most = OPTS[Math.floor(rand() * 4)];
      const rest = OPTS.filter(o => o !== most);
      return { item_key: item.key, item_version: "v1.0", most_option: most, least_option: rest[Math.floor(rand() * 3)] };
    }
    if (item.format === "care4") return { item_key: item.key, item_version: "v1.0", choice_option: "very" };
    if (item.format === "frequency5") {
      if (item.did_not_occur && rand() < 0.15) return { item_key: item.key, item_version: "v1.0", did_not_occur: true };
      return { item_key: item.key, item_version: "v1.0", scale_value: 1 + Math.floor(rand() * 5) };
    }
    return { item_key: item.key, item_version: "v1.0", scale_value: 1 + Math.floor(rand() * 6) };
  });
}
const strain = (rand: () => number) => EC_ITEMS.filter(i => i.area === "BEL").map(i => ({ item_key: i.key, item_version: "v1.0", value: 1 + Math.floor(rand() * 5) }));
const keysOf = (row: EcGlanceRow) => row.area === "FB" ? ["FB.lead", "FB.text", "FB.allSame", "FB.and", "FB.parts.praise", "FB.parts.critique", "FB.parts.ask", "FB.words.oft", "FB.words.manchmal", "FB.words.selten", "FB.alt.oft", "FB.alt.manchmal", "FB.alt.selten"] : [`${row.area}.${row.key}.lead`, `${row.area}.${row.key}.text`];

test("jede Zeile, die das Modell liefert, hat ihren Satz in beiden Sprachen", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 400; seed += 1) {
    const rand = seeded(seed);
    const m = buildEcReport(answers(rand), strain(rand));
    for (const row of m.glance) {
      seen.add(`${row.area}.${row.key}`);
      for (const key of keysOf(row)) for (const locale of ["de", "en"] as const) assert.equal(typeof lookup(messages[locale].glance, key), "string", `${locale} glance.${key}`);
    }
  }
  // Ueber viele Muster kommen alle Bereiche vor.
  for (const area of ["REG", "KON", "UNS", "FB", "WAHR", "REF", "VER", "BEL"]) assert.ok([...seen].some(k => k.startsWith(`${area}.`)), area);
});

test("Vorschau: hoechstens vier Saetze, in der abgestimmten Reihenfolge, nie Vertrauen oder Erholung", () => {
  assert.deepEqual([...EC_PREVIEW_ORDER], ["REG", "KON", "UNS", "FB", "WAHR", "REF"]);
  for (let seed = 1; seed <= 200; seed += 1) {
    const rows = ecPreviewGlance(answers(seeded(seed)));
    assert.ok(rows.length <= 4);
    assert.ok(rows.every(r => r.area !== "VER" && r.area !== "BEL"));
    const order = rows.map(r => EC_PREVIEW_ORDER.indexOf(r.area));
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
  }
});

test("Vertrauen: nur, was angegeben ist - Weitergegebenes und Abweichungen nie mit oder vermischt", () => {
  const base = answers(seeded(7)).filter(a => !a.item_key.startsWith("VER-"));
  const ver = (v: [number, number, number, number]) => [...base, ...v.map((value, i) => ({ item_key: `VER-0${i + 1}`, item_version: "v1.0", scale_value: value }))];
  const keyFor = (v: [number, number, number, number]) => buildEcReport(ver(v), null).glance.find(r => r.area === "VER")?.key;
  assert.equal(keyFor([4, 1, 1, 1]), "reliable");
  assert.equal(keyFor([2, 2, 1, 1]), "onRequest");
  assert.equal(keyFor([4, 4, 2, 1]), "confidential");
  assert.equal(keyFor([4, 4, 1, 3]), "decision");
  assert.equal(keyFor([4, 4, 2, 2]), "both");
  for (const locale of ["de", "en"] as const) {
    for (const key of ["confidential", "decision", "both"]) assert.doesNotMatch(String(lookup(messages[locale].glance, `VER.${key}.text`)), /\boder\b|\bor\b/, `${locale} ${key}`);
  }
});

test("Feedback: gleiches Wort nicht dreimal; der fette Anfang wiederholt sich im Satz nie", () => {
  const view = readFileSync("src/features/reporting/emotional/EcGlance.tsx", "utf8");
  assert.match(view, /present\.length === 3 && new Set\(levels\)\.size === 1/);
  assert.match(view, /seen\.has\(level\) \? t\(`glance\.FB\.alt\.\$\{level\}`\)/);
  for (const locale of ["de", "en"] as const) {
    const g = messages[locale].glance as Record<string, Record<string, { lead: string; text: string }>>;
    for (const area of ["REG", "KON", "UNS", "WAHR", "REF", "VER", "BEL"]) {
      for (const [key, row] of Object.entries(g[area])) {
        const lead = row.lead.replace(/[,.]$/, "").toLowerCase();
        assert.ok(!row.text.toLowerCase().startsWith(lead), `${locale} ${area}.${key}: Satz wiederholt den Anfang`);
      }
    }
  }
});

test("Darstellung: Auf einen Blick oben, sieben Wege statt Landkarte, Bogen auch auf dem Handy, Vorschau aus denselben Saetzen", () => {
  const view = readFileSync("src/features/reporting/emotional/EcReportView.tsx", "utf8");
  assert.match(view, /<EcGlanceList t=\{t\} rows=\{m\.glance\} \/>/);
  assert.match(view, /data-ec-ways/);
  assert.doesNotMatch(view, /<EcMap/);
  assert.match(view, /className="ec-arc-num"/);
  const css = readFileSync("src/features/reporting/emotional/ec-report.css", "utf8");
  assert.doesNotMatch(css, /\.ec-arc-wrap \{ display: none; \}/);
  const card = readFileSync("src/features/profile/ProfileCards.tsx", "utf8");
  assert.match(card, /<EcGlanceList t=\{tEc\} rows=\{emotional\.glance\} className="pc-ec-glance" \/>/);
  assert.match(readFileSync("src/app/me/profile/page.tsx", "utf8"), /ecPreviewGlance\(ecState\.submitted\.answers\)/);
});

test("Programm- und Teamansicht (03.12.2026): sieben Wege statt Landkarte, Programm in der dritten Person, nichts Neues dort, wo die Datenbank nichts liefert", () => {
  const program = readFileSync("src/features/reporting/emotional/EcProgramView.tsx", "utf8");
  assert.match(program, /<EcWays t=\{t\} families=\{m\.families\} stateLabels=\{\{ oft: tp\("state\.oft"\)/);
  assert.match(program, /withShort=\{false\}/);
  // Das Programm sieht keinen Satz in der Du-Form und nie Vertrauen oder Erholung.
  assert.doesNotMatch(program, /EcGlance|glance|ecPreviewGlance|\.VER|\.BEL/);
  const team = readFileSync("src/features/reporting/emotional/EcTeamView.tsx", "utf8");
  assert.doesNotMatch(team, /TeamMap|<svg|EC_MAP|mapPoint/);
  assert.match(team, /data-ec-team-maplist/);
  assert.match(team, /ec-team-letter-rare/);
  // Die Landkarte gibt es nirgends mehr.
  for (const file of ["EcReportView.tsx", "EcProgramView.tsx", "EcTeamView.tsx", "EcVisuals.tsx", "model.ts"]) {
    assert.doesNotMatch(readFileSync(`src/features/reporting/emotional/${file}`, "utf8"), /EcMap\b|mapLayout|EC_MAP|EcMapRegion/, file);
  }
  const ways = readFileSync("src/features/reporting/emotional/EcWays.tsx", "utf8");
  assert.match(ways, /withShort \? <p>\{t\(`families\.\$\{f\}\.short`\)\}<\/p> : null/);
});
