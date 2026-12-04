import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_ITEMS, type EcOptionId } from "@/features/instruments/emotional/registry";
import { EC_FAMILIES, EC_SCENARIOS, type EcFamily, type EcStation } from "@/features/reporting/emotional/families";

/**
 * Bericht „Emotionale Kompetenzen“ (Textkatalog abgenommen am 02.12.2026).
 *
 * Dieses Modell rechnet nur Zustaende aus; die Saetze stehen in messages/<locale>/emotional.json unter `report.*` und
 * werden in der Ansicht ueber die hier gelieferten Schluessel geholt. So gehoert jeder Satz zu genau einem Zustand.
 *
 * Regeln:
 * - Anteil statt Anzahl: Eine Vorgehensweise zaehlt nur in den Szenarien, in denen sie zur Wahl stand.
 * - Oft: Anteil „am ehesten“ mindestens zwei Fuenftel, mindestens zweimal, oefter gewaehlt als abgelehnt.
 *   Selten: dasselbe fuer „am wenigsten“. Sonst: kommt auf die Lage an.
 * - Haeufigste in Bereich oder Station: hoechster Anteil „am ehesten“, mindestens zweimal gewaehlt, allein vorne.
 * - Aussagen „trifft zu“ ab 4 (trifft eher zu). Haeufigkeiten „oft“ ab 4 (mehrmals im Monat), „selten“ bei 1 oder 2.
 * - Keine Zahl, kein Prozent, keine Stufe im Ergebnis; Kontrollfragen nie; Block 8 nur fuer die Person selbst.
 */
export type EcFamilyState = "oft" | "manchmal" | "selten";
export type EcTop = EcFamily | "mixed";
export type EcRefGroup = "selbst" | "aussen" | "ausgleichen" | "mixed";
export type EcFacetState = "both" | "one" | "none";
export type EcStatement = { key: string; agrees: boolean; value: number };
export type EcFrequency = { key: string; value: number | "did_not_occur" };
export type EcExample = { itemKey: string; option: EcOptionId };
export type EcScenarioArea = "WAHR" | "REG" | "KON" | "FB" | "REF";
export type EcAreaReport = {
  area: EcScenarioArea | "UNS" | "VER";
  enough: boolean;
  /** WAHR, REG, KON, FB: haeufigste Vorgehensweise oder "mixed". REF: Gruppe. UNS/VER: nichts. */
  top: EcTop | EcRefGroup | null;
  avoided: EcFamily | null;
  example: EcExample | null;
  statements: EcStatement[];
  frequencies: EcFrequency[];
  facets?: { reappraisal: EcFacetState; suppression: EcFacetState };
  quad?: { caught: boolean; spreading: boolean; sharing: boolean; steadying: boolean; prompt: "caught" | "spreading" | "steady" };
};
export const EC_SECOND_LOOKS = ["ref01ref05", "fb04fb01", "reg01react", "uns03uns01", "ref02ref06", "ref04ver02"] as const;
export type EcSecondLook = { id: (typeof EC_SECOND_LOOKS)[number]; variant?: string };
export const EC_TAKEAWAYS = ["pause", "rule", "question", "ownFirst", "afterFight", "earlyStrain", "deadline", "monthly", "signals", "confidential", "retro", "roles"] as const;
export type EcTakeaway = (typeof EC_TAKEAWAYS)[number];
export const EC_TAKEAWAY_TOPIC: Readonly<Record<EcTakeaway, string>> = Object.freeze({
  pause: "conflict_deadlock", rule: "decision_rights", question: "communication", ownFirst: "roles_responsibilities",
  afterFight: "conflict_deadlock", earlyStrain: "time_commitment", deadline: "decision_rights", monthly: "communication",
  signals: "communication", confidential: "communication", retro: "communication", roles: "roles_responsibilities",
});
export type EcCallout = 1 | 2 | 3 | 4 | 5;

/**
 * „Auf einen Blick“ (Entwurf B mit Maria, 03.12.2026): je Bereich ein Satz aus ALLEN Antworten dort, nicht nur aus den Szenarien.
 * Der Satz steht in messages unter `report.glance.<area>.<key>` als fetter Anfang (`lead`) und Fortsetzung (`text`); Feedback wird aus
 * drei Teilen zusammengesetzt. Hat ein Bereich zu wenig Antworten, fehlt seine Zeile - nichts wird aufgefuellt.
 * Vertrauen und Erholung stehen nur im Bericht der Person selbst, nie in der Vorschau, nie im Team oder Programm.
 */
export type EcFreqLevel = "oft" | "manchmal" | "selten";
export type EcGlanceArea = "REG" | "KON" | "UNS" | "FB" | "WAHR" | "REF" | "VER" | "BEL";
export type EcGlanceRow =
  | { area: Exclude<EcGlanceArea, "FB">; key: string }
  | { area: "FB"; key: "fb"; fb: { praise: EcFreqLevel | null; critique: EcFreqLevel | null; ask: EcFreqLevel | null } };
/** Reihenfolge im Bericht. */
export const EC_GLANCE_ORDER: readonly EcGlanceArea[] = ["REG", "KON", "UNS", "FB", "WAHR", "REF", "VER", "BEL"];
/** Die Vorschau auf der Ich-Seite: hoechstens vier, in dieser Reihenfolge; Vertrauen und Erholung nie. */
export const EC_PREVIEW_ORDER: readonly EcGlanceArea[] = ["REG", "KON", "UNS", "FB", "WAHR", "REF"];
export type EcReportModel = {
  enough: boolean;
  summary: { first: EcFamily | null; second: EcFamily | null; avoided: EcFamily | null };
  families: Record<EcFamily, EcFamilyState>;
  stations: { station: EcStation; top: EcTop }[];
  callout: EcCallout | null;
  areas: EcAreaReport[];
  secondLooks: EcSecondLook[];
  takeaways: EcTakeaway[];
  strain: EcFrequency[] | null;
  glance: EcGlanceRow[];
};

const SHARE = 0.4;
type Count = { offered: number; most: number; least: number };
const zero = (): Count => ({ offered: 0, most: 0, least: 0 });

function scenarioPicks(answers: Map<string, EcStoredAnswer>, keys: string[]) {
  return keys.flatMap(key => {
    const a = answers.get(key);
    if (!a?.most_option || !a.least_option) return [];
    return [{ key, row: EC_SCENARIOS[key], most: a.most_option, least: a.least_option }];
  });
}

function countFamilies(picks: ReturnType<typeof scenarioPicks>) {
  const counts = Object.fromEntries(EC_FAMILIES.map(f => [f, zero()])) as Record<EcFamily, Count>;
  for (const p of picks) {
    const offered = new Set(Object.values(p.row.options).filter((f): f is EcFamily => f !== null));
    offered.forEach(f => { counts[f].offered += 1; });
    const most = p.row.options[p.most], least = p.row.options[p.least];
    if (most) counts[most].most += 1;
    if (least) counts[least].least += 1;
  }
  return counts;
}

const rate = (n: number, of: number) => (of > 0 ? n / of : 0);
function stateOf(c: Count): EcFamilyState {
  if (c.most >= 2 && rate(c.most, c.offered) >= SHARE && c.most > c.least) return "oft";
  if (c.least >= 2 && rate(c.least, c.offered) >= SHARE && c.least > c.most) return "selten";
  return "manchmal";
}

/** Hoechster Anteil „am ehesten“, mindestens zweimal, allein vorne; sonst "mixed". */
function topOf(counts: Record<EcFamily, Count>): EcTop {
  const ranked = EC_FAMILIES.filter(f => counts[f].most >= 2)
    .map(f => ({ f, r: rate(counts[f].most, counts[f].offered) }))
    .sort((a, b) => b.r - a.r);
  if (ranked.length === 0) return "mixed";
  if (ranked.length > 1 && ranked[1].r === ranked[0].r) return "mixed";
  return ranked[0].f;
}

function avoidedOf(counts: Record<EcFamily, Count>, states?: Record<EcFamily, EcFamilyState>): EcFamily | null {
  const ranked = EC_FAMILIES.filter(f => (states ? states[f] === "selten" : stateOf(counts[f]) === "selten"))
    .map(f => ({ f, r: rate(counts[f].least, counts[f].offered) }))
    .sort((a, b) => b.r - a.r);
  if (ranked.length === 0 || (ranked.length > 1 && ranked[1].r === ranked[0].r)) return null;
  return ranked[0].f;
}

const scale = (a: EcStoredAnswer | undefined) => (typeof (a?.scale_value ?? a?.value) === "number" ? (a!.scale_value ?? a!.value)! : null);
const agrees = (a: EcStoredAnswer | undefined) => (scale(a) ?? 0) >= 4;
const isAnswered = (a: EcStoredAnswer | undefined) => Boolean(a && (a.did_not_occur ? false : a.most_option || typeof scale(a) === "number" || a.choice_option));

/** Mindestens die Haelfte der Fragen eines Bereichs (und mindestens zwei) muss beantwortet sein. Nichts wird aufgefuellt. */
export function ecEnough(answered: number, total: number) {
  return answered >= Math.max(2, Math.ceil(total / 2));
}

function areaItems(area: string) {
  return EC_ITEMS.filter(item => item.area === area);
}

function exampleFor(picks: ReturnType<typeof scenarioPicks>, accept: (f: EcFamily | null) => boolean): EcExample | null {
  const hit = picks.find(p => accept(p.row.options[p.most]));
  return hit ? { itemKey: hit.key, option: hit.most } : null;
}

export function buildEcReport(answers: EcStoredAnswer[], strainAnswers: EcStoredAnswer[] | null): EcReportModel {
  const byKey = new Map(answers.map(a => [a.item_key, a]));
  const allScenarios = Object.keys(EC_SCENARIOS);
  const picks = scenarioPicks(byKey, allScenarios);
  const counts = countFamilies(picks);
  const families = Object.fromEntries(EC_FAMILIES.map(f => [f, stateOf(counts[f])])) as Record<EcFamily, EcFamilyState>;
  const enough = ecEnough(picks.length, allScenarios.length);

  // Kurzfassung: nur Vorgehensweisen, die „oft“ sind, nach Anteil.
  const oftRanked = EC_FAMILIES.filter(f => families[f] === "oft").sort((a, b) => rate(counts[b].most, counts[b].offered) - rate(counts[a].most, counts[a].offered));
  const tieAtTop = oftRanked.length > 1 && rate(counts[oftRanked[0]].most, counts[oftRanked[0]].offered) === rate(counts[oftRanked[1]].most, counts[oftRanked[1]].offered);
  const first = oftRanked.length > 0 && !tieAtTop ? oftRanked[0] : null;
  const second = first && oftRanked.length > 1 ? oftRanked[1] : null;
  const summary = { first, second, avoided: avoidedOf(counts, families) };

  // Bogen.
  const stations = ([1, 2, 3, 4] as EcStation[]).map(station => {
    const keys = allScenarios.filter(k => EC_SCENARIOS[k].station === station);
    return { station, top: topOf(countFamilies(scenarioPicks(byKey, keys))) };
  });
  const st = (n: EcStation) => stations[n - 1].top;
  let callout: EcCallout | null = null;
  if (st(2) === "abstand" && (st(4) === "laufen" || st(4) === "abstand")) callout = 1;
  else if (st(2) === "behaupten") callout = 2;
  else if (st(3) === "ausgleichen") callout = 3;
  else if (st(1) === "laufen") callout = 4;
  else if (st(1) !== "mixed" && stations.every(s => s.top === st(1))) callout = 5;

  // Bereiche.
  const areas: EcAreaReport[] = (["WAHR", "REG", "KON", "FB", "REF"] as const).map(area => {
    const items = areaItems(area);
    const scenarioKeys = items.filter(i => i.format === "most_least").map(i => i.key);
    const areaPicks = scenarioPicks(byKey, scenarioKeys);
    const areaCounts = countFamilies(areaPicks);
    const statements = items.filter(i => i.format === "agreement6" && typeof scale(byKey.get(i.key)) === "number")
      .map(i => ({ key: i.key, agrees: agrees(byKey.get(i.key)), value: scale(byKey.get(i.key))! }));
    const frequencies = items.filter(i => i.format === "frequency5" && byKey.get(i.key))
      .map(i => ({ key: i.key, value: byKey.get(i.key)!.did_not_occur ? "did_not_occur" as const : scale(byKey.get(i.key))! }));
    const answered = items.filter(i => isAnswered(byKey.get(i.key))).length;
    let top: EcAreaReport["top"];
    let example: EcExample | null;
    if (area === "REF") {
      const fams = areaPicks.map(p => p.row.options[p.most]);
      const inGroup = (g: (f: EcFamily | null) => boolean) => fams.length === 2 && fams.every(g);
      const selbst = (f: EcFamily | null) => f === "verstehen" || f === "struktur";
      const aussen = (f: EcFamily | null) => f === "behaupten" || f === "laufen";
      top = inGroup(selbst) ? "selbst" : inGroup(aussen) ? "aussen" : inGroup(f => f === "ausgleichen") ? "ausgleichen" : "mixed";
      example = areaPicks[0] ? { itemKey: areaPicks[0].key, option: areaPicks[0].most } : null;
    } else {
      top = topOf(areaCounts);
      example = top !== "mixed" ? exampleFor(areaPicks, f => f === top) : (areaPicks[0] ? { itemKey: areaPicks[0].key, option: areaPicks[0].most } : null);
    }
    const avoidedHere = area === "REF" ? null : avoidedOf(areaCounts);
    const report: EcAreaReport = {
      area, enough: ecEnough(answered, items.length), top, avoided: avoidedHere !== top ? avoidedHere : null,
      example, statements, frequencies,
    };
    if (area === "REG") {
      const facet = (a: string, b: string): EcFacetState => {
        const n = [a, b].filter(k => agrees(byKey.get(k))).length;
        return n === 2 ? "both" : n === 1 ? "one" : "none";
      };
      report.facets = { reappraisal: facet("REG-01", "REG-02"), suppression: facet("REG-03", "REG-04") };
    }
    return report;
  });
  const uns = areaItems("UNS");
  const caught = agrees(byKey.get("UNS-01")), spreading = agrees(byKey.get("UNS-04"));
  areas.push({
    area: "UNS", enough: ecEnough(uns.filter(i => isAnswered(byKey.get(i.key))).length, uns.length), top: null, avoided: null, example: null,
    statements: [], frequencies: [],
    quad: { caught, spreading, sharing: agrees(byKey.get("UNS-02")), steadying: agrees(byKey.get("UNS-03")), prompt: caught ? "caught" : spreading ? "spreading" : "steady" },
  });
  const ver = areaItems("VER");
  areas.push({
    area: "VER", enough: ecEnough(ver.filter(i => isAnswered(byKey.get(i.key))).length, ver.length), top: null, avoided: null, example: null, statements: [],
    frequencies: ver.filter(i => byKey.get(i.key)).map(i => ({ key: i.key, value: byKey.get(i.key)!.did_not_occur ? "did_not_occur" as const : scale(byKey.get(i.key))! })),
  });

  // Zweiter Blick (hoechstens zwei).
  const freq = (k: string) => { const a = byKey.get(k); return a && !a.did_not_occur ? scale(a) : null; };
  const mostFam = (k: string) => { const a = byKey.get(k); return a?.most_option ? EC_SCENARIOS[k].options[a.most_option] : null; };
  const looks: EcSecondLook[] = [];
  const ref05 = mostFam("REF-05");
  if (agrees(byKey.get("REF-01")) && (ref05 === "behaupten" || ref05 === "laufen")) looks.push({ id: "ref01ref05", variant: ref05 });
  if ((freq("FB-04") ?? 0) >= 4 && (freq("FB-01") ?? 9) <= 2) looks.push({ id: "fb04fb01" });
  if (agrees(byKey.get("REG-01")) && (mostFam("REG-05") === "behaupten" || mostFam("REG-07") === "behaupten")) looks.push({ id: "reg01react" });
  if (agrees(byKey.get("UNS-03")) && agrees(byKey.get("UNS-01"))) looks.push({ id: "uns03uns01" });
  const ref06 = mostFam("REF-06");
  if (agrees(byKey.get("REF-02")) && (ref06 === "laufen" || ref06 === "behaupten")) looks.push({ id: "ref02ref06", variant: ref06 });
  const ref04 = scale(byKey.get("REF-04"));
  if (ref04 !== null && ref04 <= 3 && freq("VER-02") === 1) looks.push({ id: "ref04ver02" });

  // Zum Mitnehmen: die ersten drei, deren Bedingung zutrifft; sonst auffuellen.
  const trig: Record<EcTakeaway, boolean> = {
    pause: families.abstand === "oft" || st(4) === "abstand" || st(4) === "laufen",
    rule: families.behaupten === "oft" || mostFam("KON-07") === "behaupten" || mostFam("KON-07") === "laufen",
    question: (freq("FB-01") ?? 9) <= 2,
    ownFirst: families.ausgleichen === "oft",
    afterFight: ["laufen", "behaupten", "ausgleichen"].includes(mostFam("KON-06") ?? ""),
    earlyStrain: agrees(byKey.get("REG-04")),
    deadline: families.verstehen === "oft" && families.struktur !== "oft",
    monthly: (freq("FB-02") ?? 9) <= 2 || families.ansprechen === "selten",
    signals: families.verstehen === "selten",
    confidential: (freq("VER-03") ?? 0) >= 2,
    retro: true,
    roles: true,
  };
  const takeaways = EC_TAKEAWAYS.filter(t => trig[t]).slice(0, 3);

  const strain = strainAnswers && strainAnswers.length > 0
    ? EC_ITEMS.filter(i => i.area === "BEL").flatMap(i => {
        const v = scale(strainAnswers.find(a => a.item_key === i.key));
        return v === null ? [] : [{ key: i.key, value: v }];
      })
    : null;

  // Auf einen Blick: je Bereich ein Satz aus allen Antworten.
  const area = (key: EcAreaReport["area"]) => areas.find(a => a.area === key);
  const level = (v: number | null): EcFreqLevel | null => (v === null ? null : v >= 4 ? "oft" : v === 3 ? "manchmal" : "selten");
  const glance: EcGlanceRow[] = [];
  const reg = area("REG");
  const regAnswered = ["REG-01", "REG-02", "REG-03", "REG-04"].filter(k => typeof scale(byKey.get(k)) === "number").length;
  if (reg?.facets && regAnswered >= 3) {
    const r = { both: "high", one: "mid", none: "low" }[reg.facets.reappraisal];
    const s = { both: "hidden", one: "partly", none: "shown" }[reg.facets.suppression];
    glance.push({ area: "REG", key: `${r}_${s}` });
  }
  const kon = area("KON");
  if (kon?.enough && kon.top) glance.push({ area: "KON", key: String(kon.top) });
  const unsArea = area("UNS");
  if (unsArea?.enough && unsArea.quad) glance.push({ area: "UNS", key: `${unsArea.quad.caught ? "caught" : "calm"}_${unsArea.quad.steadying ? "steady" : "notSteady"}` });
  const askValues = [freq("FB-01"), freq("FB-03")].filter((v): v is number => v !== null);
  const fb = { praise: level(freq("FB-04")), critique: level(freq("FB-02")), ask: level(askValues.length > 0 ? Math.max(...askValues) : null) };
  if (fb.praise || fb.critique || fb.ask) glance.push({ area: "FB", key: "fb", fb });
  const wahr = area("WAHR");
  if (wahr?.enough && wahr.top) glance.push({ area: "WAHR", key: String(wahr.top) });
  const refPicks = scenarioPicks(byKey, areaItems("REF").filter(i => i.format === "most_least").map(i => i.key));
  const refArea = area("REF");
  if (refPicks.length === 2 && refArea?.top) glance.push({ area: "REF", key: String(refArea.top) });
  // Vertrauen: nur, was angegeben ist - Weitergegebenes und Abweichungen getrennt, nie mit "oder" vermischt.
  const v1 = freq("VER-01"), v2 = freq("VER-02"), v3 = freq("VER-03"), v4 = freq("VER-04");
  const conf = (v3 ?? 0) >= 2, dec = (v4 ?? 0) >= 2;
  const verKey = conf && dec ? "both" : conf ? "confidential" : dec ? "decision" : (v1 ?? 0) >= 4 || (v2 ?? 0) >= 4 ? "reliable" : v1 !== null || v2 !== null ? "onRequest" : null;
  if (verKey) glance.push({ area: "VER", key: verKey });
  if (strain && strain.length >= 3) {
    const good = strain.filter(s => typeof s.value === "number" && s.value >= 4).length;
    glance.push({ area: "BEL", key: good >= 3 ? "good" : good >= 1 ? "mixed" : "hard" });
  }

  return { enough, summary, families, stations, callout, areas, secondLooks: looks.slice(0, 2), takeaways, strain, glance };
}

/** Die Vorschau auf der Ich-Seite (03.12.2026): hoechstens vier Saetze aus verschiedenen Bereichen; Vertrauen und Erholung nie. */
export function ecPreviewGlance(answers: EcStoredAnswer[]): EcGlanceRow[] {
  const rows = buildEcReport(answers, null).glance;
  return EC_PREVIEW_ORDER.flatMap(area => rows.filter(row => row.area === area)).slice(0, 4);
}

/** Fuer die Karte unter „Das bist du“: die Vorgehensweisen, die jemand oft waehlt (hoechstens drei, nach Anteil). */
export function ecOftFamilies(answers: EcStoredAnswer[]): EcFamily[] {
  const model = buildEcReport(answers, null);
  const ordered = [model.summary.first, model.summary.second, ...EC_FAMILIES.filter(f => model.families[f] === "oft")]
    .filter((f): f is EcFamily => Boolean(f));
  return [...new Set(ordered)].slice(0, 3);
}

/** Fuer den Teamvergleich: haeufigste Vorgehensweise einer Person in einem Bereich (REF als Gruppe). */
export function ecAreaTop(answers: EcStoredAnswer[], area: EcScenarioArea): EcTop | EcRefGroup {
  return buildEcReport(answers, null).areas.find(a => a.area === area)?.top as EcTop | EcRefGroup ?? "mixed";
}

/** Fuer den Teamvergleich: oft / manchmal / selten je Vorgehensweise, nur aus den Szenarien, die vorliegen. */
export function ecFamilyStates(answers: EcStoredAnswer[]): Record<EcFamily, EcFamilyState> {
  return buildEcReport(answers, null).families;
}

/**
 * Was jemand gut einbringt (ausfuehrlicher Bericht, Paket 2, 04.12.2026). Zuerst, was die Person direkt beschrieben hat (Ruhe
 * reinbringen, nach Rueckschlaegen wieder ins Handeln, konkret loben, nachfragen, wie sie wirkt, zuerst auf den eigenen Anteil
 * schauen), dann die Wege, die sie oft waehlt (nach Anteil). Hoechstens `max`. Beschreibt, bewertet nicht. Nutzt nur die Antworten,
 * die uebergeben werden - im Team also nur, was geteilt ist. Vertrauen und Belastung kommen hier nie vor.
 */
export const EC_SELF_STRENGTHS = ["steady", "rebound", "praise", "askImpact", "ownShare"] as const;
export type EcStrength = { kind: "self"; key: (typeof EC_SELF_STRENGTHS)[number] } | { kind: "way"; family: EcFamily };
export function ecStrengths(answers: EcStoredAnswer[], max = 3): EcStrength[] {
  const byKey = new Map(answers.map(a => [a.item_key, a]));
  const freq = (k: string) => { const a = byKey.get(k); return a && !a.did_not_occur ? scale(a) : null; };
  const m = buildEcReport(answers, null);
  const refPicks = scenarioPicks(byKey, areaItems("REF").filter(i => i.format === "most_least").map(i => i.key));
  const self: EcStrength[] = [];
  if (agrees(byKey.get("UNS-03"))) self.push({ kind: "self", key: "steady" });
  if (agrees(byKey.get("REG-02"))) self.push({ kind: "self", key: "rebound" });
  if ((freq("FB-04") ?? 0) >= 4) self.push({ kind: "self", key: "praise" });
  if (Math.max(freq("FB-01") ?? 0, freq("FB-03") ?? 0) >= 4) self.push({ kind: "self", key: "askImpact" });
  if (refPicks.length === 2 && m.areas.find(a => a.area === "REF")?.top === "selbst") self.push({ kind: "self", key: "ownShare" });
  const oftOrdered = [m.summary.first, m.summary.second, ...EC_FAMILIES.filter(f => m.families[f] === "oft")].filter((f): f is EcFamily => Boolean(f));
  const ways: EcStrength[] = [...new Set(oftOrdered)].map(family => ({ kind: "way", family }));
  // Mindestens ein Weg, wenn es einen gibt: Sonst stuende bei vielen Aussagen nie, was jemand in schwierigen Momenten mitbringt.
  const selfShare = ways.length > 0 ? max - 1 : max;
  return [...self.slice(0, selfShare), ...ways].slice(0, max);
}
