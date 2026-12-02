import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_ITEMS, type EcOptionId } from "@/features/instruments/emotional/registry";
import { EC_FAMILIES, EC_SCENARIOS, type EcFamily } from "@/features/reporting/emotional/families";
import { EC_MAP, mapLabelBoxes } from "@/features/reporting/emotional/mapLayout";
import { EC_TAKEAWAY_TOPIC, buildEcReport, ecEnough, ecOftFamilies, type EcReportModel } from "@/features/reporting/emotional/model";

/**
 * Bericht „Emotionale Kompetenzen“ (Textkatalog abgenommen am 02.12.2026): Jeder Zustand hat einen Text in beiden
 * Sprachen, die Hinweise greifen ineinander, Anteil statt Anzahl, keine Ueberschneidung in der Landkarte, kein Urteil.
 */
const messages = {
  de: JSON.parse(readFileSync("messages/de/emotional.json", "utf8")).report,
  en: JSON.parse(readFileSync("messages/en/emotional.json", "utf8")).report,
};
const lookup = (obj: unknown, key: string) => key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
const OPTS: EcOptionId[] = ["A", "B", "C", "D"];

function seeded(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/** Antworten fuer alle Fragen ausser Block 8; `pickMost` bestimmt die Szenario-Wahl. */
function answers(rand: () => number, pickMost?: (key: string) => EcOptionId): EcStoredAnswer[] {
  return EC_ITEMS.filter(i => i.area !== "BEL").map(item => {
    if (item.format === "most_least") {
      const most = pickMost ? pickMost(item.key) : OPTS[Math.floor(rand() * 4)];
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

/** Alle Schluessel, die die Ansicht fuer dieses Modell holt (spiegelt EcReportView). */
function keysOf(m: EcReportModel): string[] {
  const k: string[] = [];
  if (m.summary.first) k.push(`summary.first.${m.summary.first}`); else k.push("summary.mixed");
  if (m.summary.second) k.push(`summary.second.${m.summary.second}`);
  if (m.summary.avoided) k.push(`summary.avoided.${m.summary.avoided}`);
  for (const f of EC_FAMILIES) k.push(`families.${f}.name`, `families.${f}.short`, `families.${f}.strength`, `families.${f}.limit`, `map.state.${m.families[f]}`);
  for (const s of m.stations) k.push(`arc.stations.${s.station}.name`, `arc.stations.${s.station}.line`, `arc.sentences.${s.station}.${s.top}`);
  if (m.callout) k.push(`arc.callouts.${m.callout}`);
  k.push(`map.region.${m.region}`);
  for (const a of m.areas) {
    const b = `areas.${a.area}`;
    k.push(`${b}.title`, `${b}.why`);
    if (a.top && a.area !== "UNS" && a.area !== "VER") k.push(`${b}.how.${a.top}`, `${b}.think.${a.top}`, `${b}.try.${a.top}`);
    if (a.avoided) k.push(`summary.avoided.${a.avoided}`);
    if (a.example) k.push(`examples.${a.example.itemKey}`);
    if (a.facets) k.push(`${b}.facets.reappraisal.${a.facets.reappraisal}`, `${b}.facets.suppression.${a.facets.suppression}`, `${b}.facets.note`);
    if (a.quad) { k.push(`${b}.think.${a.quad.prompt}`, `${b}.try.${a.quad.prompt}`); for (const q of ["caught", "spreading", "sharing", "steadying"] as const) k.push(`${b}.quad.${q}.${a.quad[q] ? "on" : "off"}`); }
    for (const f of a.frequencies) k.push(f.value === 1 && (f.key === "VER-03" || f.key === "VER-04") ? `areas.VER.never.${f.key}` : `freqShort.${f.key}`);
  }
  for (const l of m.secondLooks) k.push(l.variant ? `second.${l.id}.${l.variant}` : `second.${l.id}`);
  for (const t of m.takeaways) k.push(`takeaways.${t}.title`, `takeaways.${t}.text`, `takeaways.topics.${EC_TAKEAWAY_TOPIC[t]}`);
  for (const r of m.strain ?? []) k.push(`freqShort.${r.key}`);
  return k;
}

function check(m: EcReportModel, label: string) {
  for (const key of keysOf(m)) for (const loc of ["de", "en"] as const) {
    const text = lookup(messages[loc], key);
    assert.equal(typeof text, "string", `${label}: ${loc} fehlt ${key}`);
    assert.ok((text as string).trim().length > 0, `${label}: ${loc} leer ${key}`);
  }
  assert.equal(new Set(m.takeaways).size, 3, `${label}: drei verschiedene Vorschläge`);
  if (m.callout === 1) assert.equal(m.takeaways[0], "pause", `${label}: Hinweis 1 verweist auf den ersten Vorschlag`);
  assert.ok(m.secondLooks.length <= 2, label);
  if (m.summary.second) assert.ok(m.summary.first && m.summary.first !== m.summary.second, label);
  if (m.summary.first) assert.equal(m.families[m.summary.first], "oft", `${label}: die Kurzfassung nennt nur, was oft gewählt wird`);
  if (m.summary.avoided) assert.equal(m.families[m.summary.avoided], "selten", label);
}

test("Zuordnung: jedes Szenario, vier Stationen, nur REG-05 D und REG-08 C ohne Vorgehensweise", () => {
  const scenarios = EC_ITEMS.filter(i => i.format === "most_least").map(i => i.key).sort();
  assert.deepEqual(Object.keys(EC_SCENARIOS).sort(), scenarios);
  const nulls = Object.entries(EC_SCENARIOS).flatMap(([k, r]) => OPTS.filter(o => r.options[o] === null).map(o => `${k} ${o}`));
  assert.deepEqual(nulls.sort(), ["REG-05 D", "REG-08 C"]);
  assert.equal(EC_SCENARIOS["WAHR-01"].options.C, "laufen");
  const perStation = [1, 2, 3, 4].map(s => Object.values(EC_SCENARIOS).filter(r => r.station === s).length);
  assert.deepEqual(perStation, [6, 5, 7, 5]);
});

test("Zufällige und extreme Antwortmuster: jeder Satz existiert in beiden Sprachen, Hinweise greifen ineinander", () => {
  for (let seed = 1; seed <= 400; seed++) {
    const rand = seeded(seed);
    check(buildEcReport(answers(rand), seed % 3 === 0 ? strain(rand) : null), `seed ${seed}`);
  }
  // Extreme: immer dieselbe Option; und je Vorgehensweise „wenn angeboten, dann diese“.
  for (const o of OPTS) check(buildEcReport(answers(seeded(7), () => o), null), `immer ${o}`);
  for (const f of EC_FAMILIES) {
    const rand = seeded(11);
    const pick = (key: string) => OPTS.find(o => EC_SCENARIOS[key].options[o] === f) ?? OPTS[Math.floor(rand() * 4)];
    const m = buildEcReport(answers(rand, pick), null);
    check(m, `bevorzugt ${f}`);
    assert.equal(m.families[f], "oft", `${f} wird als oft erkannt`);
  }
});

test("Anteil statt Anzahl: wer immer offen anspricht, wenn es geht, wird so beschrieben, auch wenn anderes öfter vorkommt", () => {
  const pick = (key: string): EcOptionId => {
    const row = EC_SCENARIOS[key].options;
    return OPTS.find(o => row[o] === "ansprechen") ?? OPTS.find(o => row[o] === "behaupten") ?? "A";
  };
  const m = buildEcReport(answers(seeded(3), pick), null);
  assert.equal(m.summary.first, "ansprechen");
  // Zur Kontrolle: „Standpunkt behaupten“ wurde absolut öfter gewählt.
  const counts = (f: EcFamily) => Object.keys(EC_SCENARIOS).filter(k => EC_SCENARIOS[k].options[pick(k)] === f).length;
  assert.ok(counts("behaupten") > counts("ansprechen"));
  assert.deepEqual(ecOftFamilies(answers(seeded(3), pick))[0], "ansprechen");
});

test("Fehlende Antworten: nichts wird aufgefüllt; zu wenig heißt „noch nicht genug“", () => {
  assert.equal(ecEnough(11, 23), false);
  assert.equal(ecEnough(12, 23), true);
  const few = answers(seeded(5)).filter(a => !a.most_option || ["WAHR-01", "WAHR-02"].includes(a.item_key));
  assert.equal(buildEcReport(few, null).enough, false);
  const ver = answers(seeded(5)).map(a => (a.item_key.startsWith("VER-") ? { item_key: a.item_key, item_version: "v1.0", did_not_occur: true } : a));
  assert.equal(buildEcReport(ver, null).areas.find(a => a.area === "VER")!.enough, false);
});

test("Landkarte: keine Beschriftung überschneidet eine andere oder einen Punkt, auf Deutsch und Englisch", () => {
  for (const loc of ["de", "en"] as const) {
    const names = Object.fromEntries(EC_FAMILIES.map(f => [f, messages[loc].families[f].name])) as Record<EcFamily, string>;
    const boxes = mapLabelBoxes(names);
    for (const a of boxes) {
      assert.ok(a.box.l >= 0 && a.box.r <= EC_MAP.width && a.box.t >= 0 && a.box.b <= EC_MAP.height, `${loc} ${a.family} im Bild`);
      for (const b of boxes) {
        if (a === b) continue;
        const overlap = a.box.l < b.box.r && b.box.l < a.box.r && a.box.t < b.box.b && b.box.t < a.box.b;
        assert.ok(!overlap, `${loc}: ${a.family} und ${b.family} überschneiden sich`);
        // Mindestens acht Pixel Luft zwischen Beschriftung und fremdem Punkt.
        const r = EC_MAP.dot + 8, d = b.dot;
        const hitsDot = d.x + r > a.box.l && d.x - r < a.box.r && d.y + r > a.box.t && d.y - r < a.box.b;
        assert.ok(!hitsDot, `${loc}: ${a.family} liegt auf dem Punkt von ${b.family}`);
      }
    }
  }
});

test("Kein Urteil: keine Prozente, Punkte, Noten, Typen oder Kompatibilität in den Berichtstexten", () => {
  for (const loc of ["de", "en"] as const) {
    const text = JSON.stringify(messages[loc]);
    assert.doesNotMatch(text, /%|Punkte|Score|kompatibel|compatib|Stufe|Typ\b|konfliktanfällig|Konfliktgefahr/i, loc);
  }
  const view = readFileSync("src/features/reporting/emotional/EcReportView.tsx", "utf8");
  // Prozentzeichen gibt es nur als Positionsangabe im Stil (Punkte auf dem Bogen), nie als angezeigter Wert.
  assert.doesNotMatch(view.replace(/\/\*[\s\S]*?\*\//g, ""), /percent|score|Prozent/i);
  assert.ok([...view.matchAll(/%/g)].length <= 3, "Prozentzeichen nur in den Bogen-Positionen");
});
