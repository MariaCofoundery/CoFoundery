import { optionOnSide } from "@/features/reporting/workstyle/__tests__/v5Fixture";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AREAS,
  PRODUCT_ITEMS,
  PRODUCT_ITEMS_V3,
  teamPatterns,
  type AreaKey,
  type ProductMember,
  type ProductProfile,
} from "@/features/reporting/workstyle/model";
import {
  areaNarrative,
  areaPattern,
  overviewMark,
  patternItems,
  situationDots,
  teamAreaFinding,
  type TeamMemberInput,
} from "@/features/reporting/workstyle/narrative";
import { componentRows } from "@/features/reporting/workstyle/componentsModel";

/**
 * Phase 10B - Claim-Boundary-Tests: MESSUNG -> EVIDENZ -> AUSSAGE -> WORTLAUT.
 *
 * Geprueft wird ueber viele erzeugte Profile, dass kein Text ueber das
 * hinausgeht, was die Items tragen. Die verbotenen Begriffe stehen fuer die
 * naheliegenden, aber nicht gemessenen Erweiterungen je Bereich (siehe
 * Abschnitt "Evidence-to-Claim Boundaries" im Phase-10-Bericht).
 */

type V = number | "A" | "B" | "a" | "b" | null; // a/b = deutlich eher, null = "Kann ich noch nicht einschätzen"

function profile(id: string, fallback: V, overrides: Record<string, V> = {}): ProductProfile {
  return {
    person_id: id,
    assessment_id: `a-${id}`,
    instrument_id: "founder-workstyle-pretest-8-5a-v5",
    manifest_version: "5.0.0",
    item_version: "v5.0",
    completed_at: "2026-10-05",
    answers: PRODUCT_ITEMS.map((i) => {
      const v = i.item_key in overrides ? overrides[i.item_key] : fallback;
      if (v === null) return { item_key: i.item_key, item_version: i.item_version, value: null, missing_reason: "cannot_assess" };
      const option =
        v === "A" ? "lean_a" : v === "a" ? "strong_a" : v === "B" ? "lean_b" : v === "b" ? "strong_b" : optionOnSide(i, v >= 3 ? "right" : "left");
      return {
        item_key: i.item_key,
        item_version: i.item_version,
        value: i.response_format === "comparative" ? { optionId: option } : { scale: typeof v === "number" ? v : 3 },
        missing_reason: null,
      };
    }),
  } as ProductProfile;
}

const keys = (area: AreaKey) => patternItems(area).map((i) => i.item_key);
const withArea = (area: AreaKey, values: V[], fallback: V = 3) =>
  profile("x", fallback, Object.fromEntries(keys(area).map((k, n) => [k, values[n] ?? null])));

/** Eine breite Auswahl an Antwortmustern je Bereich, inkl. Missing und Mischungen. */
const SHAPES: V[][] = [
  [5, 5, 5, 5, 5], [4, 4, 4, 4, 4], [1, 1, 1, 1, 1], [2, 2, 2, 2, 2], [3, 3, 3, 3, 3],
  [5, 4, 3, 5, 4], [1, 2, 3, 2, 1], [1, 5, 1, 5, 3], [1, 3, 5, 3, 1], [5, 5, null, null, null],
  [5, 5, 5, null, null], [1, null, 1, null, 2], [3, 5, 3, 5, 3], [2, 4, 2, 4, 2],
];

function individualTexts(p: ProductProfile, area: AreaKey) {
  const n = areaNarrative(p, area);
  return [n.core, n.exception ?? "", n.note ?? "", n.question ?? "", ...n.itemNotes.map((x) => x.text), ...n.situations.flatMap((s) => [s.label, ...s.items])].join("\n");
}

function allIndividualTexts(area: AreaKey) {
  return SHAPES.map((s) => individualTexts(withArea(area, s), area)).join("\n");
}

function teamTexts(area: AreaKey) {
  const out: string[] = [];
  const pairs: [V, V][] = [[1, 5], [5, 1], [2, 4], [3, 5], [5, 5], [1, 1], ["a", "b"], ["A", "B"], [null, 5]];
  for (const size of [2, 3, 4])
    for (const [x, y] of pairs) {
      const people: TeamMemberInput[] = Array.from({ length: size }, (_, n) => ({
        person_id: String(n),
        name: `P${n}`,
        profile: profile(String(n), n === 0 ? x : y),
      }));
      const f = teamAreaFinding(people, area);
      out.push(f.summary, f.hypothesis ?? "", f.question ?? "");
    }
  return out.join("\n");
}

// --- Bereichsgrenzen: naheliegende, aber nicht gemessene Erweiterungen ---

const BOUNDARIES: Record<AreaKey, { forbidden: RegExp; why: string }> = {
  EVI: { forbidden: /intelligen|klug|rational|logisch|objektiv|analytisch|kritisch denk/i, why: "EVI misst Nachpruefen in Situationen, nicht Intelligenz oder Rationalitaet" },
  EXP: { forbidden: /intuiti|Intuition|Bauchgefühl|Instinkt|Gespür/i, why: "EXP misst Einfluss von Erfahrung, nicht Intuition als Eigenschaft" },
  EL: { forbidden: /Risiko|risikobereit|wagemutig|mutig|waghalsig|vorsichtig/i, why: "EL misst kleine Versuche, nicht allgemeine Risikobereitschaft" },
  VOICE: { forbidden: /extravert|extrovert|introvert|gesellig|kontaktfreudig|durchsetzungs|konfliktfähig|konfliktscheu|selbstbewusst|schüchtern/i, why: "VOICE misst Ansprechen von Einwaenden, nicht Extraversion oder Konfliktfaehigkeit" },
  AMB: { forbidden: /tolerant|Toleranz|handelst du|zögerst|blockierst|vermeidest|kommst .{0,20}klar|belastbar|gelassen/i, why: "AMB misst Empfinden, nicht Verhalten oder Toleranz" },
  ORG: { forbidden: /gewissenhaft|diszipliniert|zuverlässig|organisiert|chaotisch|ordentlich|planlos/i, why: "ORG-Items messen einzelne Unteraspekte, keine allgemeine Gewissenhaftigkeit" },
};

for (const area of AREAS.map((a) => a.key))
  test(`${area}: keine Aussage über das Gemessene hinaus (Einzel- und Teamtext)`, () => {
    const text = `${allIndividualTexts(area)}\n${teamTexts(area)}`;
    assert.doesNotMatch(text, BOUNDARIES[area].forbidden, BOUNDARIES[area].why);
  });

test("AMB beschreibt Empfinden und sagt es dazu", () => {
  for (const shape of SHAPES) {
    const n = areaNarrative(withArea("AMB", shape), "AMB");
    if (n.pattern.kind === "insufficient") continue;
    // Fassung 5 fragt nach Unruhe: "unruhig" beschreibt ein Empfinden wie "unangenehm" in aelteren Fassungen.
    assert.match(n.core, /empfind|unangenehm|unruhig|Unruhe/);
    assert.match(n.note ?? "", /Empfinden – nicht, wie du in der Situation handelst/);
  }
  assert.doesNotMatch(AREAS.find((a) => a.key === "AMB")!.title, /umgehst|umgehen/);
  assert.doesNotMatch(AREAS.find((a) => a.key === "VOICE")!.title, /Sichtweisen/, "VOICE ist kein Perspektivensuchen (FS)");
});

test("keine Fremdwahrnehmung aus Selbstauskunft", () => {
  const text = AREAS.map((a) => `${allIndividualTexts(a.key)}\n${teamTexts(a.key)}`).join("\n");
  assert.doesNotMatch(text, /andere erleben|erleben dich|wirkst|wirkt auf andere|auf andere wirk|nehmen dich .* wahr|gehen .* davon aus, dass du/i);
  const individual = readFileSync("src/features/reporting/workstyle/IndividualWorkstyle.tsx", "utf8");
  assert.match(individual, /bei anderen ankommt, misst der Bericht nicht/);
  assert.doesNotMatch(individual, /\.everyday|\.others/);
});

test("mixed erzeugt keine Richtung, insufficient keine Deutung", () => {
  for (const area of AREAS.map((a) => a.key)) {
    const mixed = withArea(area, [1, 5, 1, 5, 1]);
    const m = areaNarrative(mixed, area);
    assert.equal(m.pattern.kind, "mixed", area);
    // Phase 11.7B: Alltagssprache statt "beantwortest du unterschiedlich".
    // Phase 1 (Profil): konkret je Pol ("Manches ..., anderes ...") statt nur
    // "haengt von der Situation ab" - weiterhin ausdruecklich KEINE Richtung.
    assert.match(m.core, /^(Manch|In manchen|Bei manch|Manchmal|Mal )/, area);
    assert.doesNotMatch(m.core, /^Je nach Situation\.?$/, area);
    assert.equal(m.exception, null, area);
    assert.equal(m.claim, `${area}.MIXED`);

    const none = withArea(area, [5, null, null, null, null]);
    const i = areaNarrative(none, area);
    assert.equal(i.pattern.kind, "insufficient", area);
    assert.match(i.core, /zu wenige Antworten/, area);
    assert.equal(i.question, null, area);
    assert.deepEqual(i.situations, [], area);
    assert.equal(overviewMark(none, area).kind, "none", area);
  }
});

test("Missing wird nie als Mitte behandelt", () => {
  // 3 x oben + 2 x Missing: ALL, nicht MOST - Missing ist keine "teils/teils"-Ausnahme.
  // (Seit v4 hat EXP fuenf gleichformatige Fragen, EVI nur noch zwei.)
  const p = withArea("EXP", [5, 4, 5, null, null]);
  assert.deepEqual(areaPattern(p, "EXP"), { kind: "direction", band: "upper", strength: "all", exception: null });
  const n = areaNarrative(p, "EXP");
  assert.equal(n.missing, 2);
  assert.equal(n.exception, null);
  // 2 x oben + 3 x Missing reicht nicht (mindestens drei beantwortete Situationen).
  assert.equal(areaPattern(withArea("EXP", [5, 5, null, null, null]), "EXP").kind, "insufficient");
  // EVI (seit v5 fuenf Zweierwahlen mit Achse): eine beantwortete Situation reicht nicht.
  const evi = areaNarrative(withArea("EVI", [5, null, null, null, null], 5), "EVI");
  assert.equal(evi.pattern.kind, "insufficient");
  assert.equal(evi.itemNotes.length, 0);
  assert.match(evi.core, /zu wenige Antworten/);
  // ORG: Fokus/Planstabilitaet tragen die Richtung; die beiden Struktur-/Fluss-Fragen bleiben Einzelantworten.
  const org1 = areaNarrative(withArea("ORG", [5, null, null, null], 5), "ORG");
  assert.equal(org1.pattern.kind, "insufficient");
  assert.equal(org1.itemNotes.length, 2);
  assert.match(org1.core, /Zu Prioritäten und Planänderungen liegen zu wenige Antworten vor/);
  // Team: eine fehlende Antwort nimmt die Situation aus dem Vergleich, statt sie als Mitte zu werten.
  const people: TeamMemberInput[] = [
    { person_id: "1", name: "A", profile: profile("1", 5) },
    { person_id: "2", name: "B", profile: profile("2", 5, { "EVI-01": null }) },
  ];
  const f = teamAreaFinding(people, "EVI");
  assert.equal(f.kind, "similar");
  assert.ok(f.situations.every((s) => s.item !== "EVI-01"));
});

test("Fassung 5: Zweierwahlen mit Gegenpolen tragen die Richtung ihres Bereichs; Struktur/Fluss bleibt Einzelantwort", () => {
  // EXP: fuenf Einfluss-Fragen, unveraendert.
  const exp = profile("1", 3, { "EXP-01": 5, "EXP-02": 5, "EXP-03": 5, "EXP-04": 4, "EXP-06": 5 });
  const n = areaNarrative(exp, "EXP");
  assert.equal(n.claim, "EXP.DIRECTION.UPPER.ALL");
  assert.deepEqual(n.itemNotes, []);
  assert.deepEqual(patternItems("EXP").map((i) => i.item_key).sort(), ["EXP-01", "EXP-02", "EXP-03", "EXP-04", "EXP-06"]);
  assert.equal(areaNarrative(profile("1", 3, { "EXP-01": 1, "EXP-02": 5, "EXP-03": 5, "EXP-04": 4, "EXP-06": 5 }), "EXP").pattern.kind, "mixed");
  // EVI, EL, VOICE: alle Fragen sind Zweierwahlen mit Achse; ORG: nur Fokus/Planstabilitaet.
  assert.deepEqual(patternItems("EVI").map((i) => i.item_key).sort(), ["EVI-01", "EVI-02", "EVI-03", "EVI-05", "EVI-06"]);
  assert.deepEqual(patternItems("ORG").map((i) => i.item_key), ["ORG-03", "ORG-04", "ORG-07", "ORG-08"]);
  // Die Seite zaehlt, nicht A/B: Wer bei jeder EVI-Frage den Pol "genauer pruefen" waehlt, hat dieselbe Richtung,
  // auch wenn dieser Pol mal A und mal B ist.
  const evi = areaNarrative(profile("3", 5), "EVI");
  assert.equal(evi.claim, "EVI.DIRECTION.UPPER.ALL");
  assert.match(evi.core, /noch einmal genauer hin/);
  assert.deepEqual(evi.itemNotes, []);
  assert.equal(areaNarrative(profile("3", 1), "EVI").claim, "EVI.DIRECTION.LOWER.ALL");
  // Ein Gegenpol kippt "alle" in "gemischt" - es gibt keine Mitte, die als Ausnahme zaehlt.
  assert.equal(areaPattern(profile("3", 5, { "EVI-01": 1 }), "EVI").kind, "mixed");
  const org = areaNarrative(profile("2", 5), "ORG");
  assert.equal(org.claim, "ORG.DIRECTION.UPPER.ALL");
  assert.match(org.core, /Kurs/);
  assert.deepEqual(org.itemNotes.map((x) => x.claim), ["ORG.ITEM.ORG-01", "ORG.ITEM.ORG-02"]);
  // Marken: Zweierwahlen liegen links/rechts, "deutlich eher" aussen, nie in der Mitte.
  const strong = profile("4", 5, { "EVI-01": "a" });
  const mark = overviewMark(strong, "EVI");
  assert.ok(mark.kind === "point" && [3, 4].includes(mark.position));
  assert.ok(situationDots(strong, "EVI").every((d) => d.position !== 2));
});

test("Teamunterschied erzeugt keine Konfliktprognose, Ähnlichkeit keinen Vorteil", () => {
  for (const area of AREAS.map((a) => a.key)) {
    for (const size of [2, 3, 4]) {
      const opposite: TeamMemberInput[] = Array.from({ length: size }, (_, n) => ({
        person_id: String(n), name: `P${n}`, profile: profile(String(n), n === 0 ? 1 : 5),
      }));
      const o = teamAreaFinding(opposite, area);
      assert.equal(o.kind, "opposite");
      assert.doesNotMatch(`${o.summary} ${o.hypothesis}`, /Konflikt|Streit|bremst|bremsen|behinder|blockier|problematisch|Problem|Reibung|scheiter|führt zu|wird .{0,30}(stören|nerven)/i, area);
      assert.match(o.hypothesis ?? "", /könnt|könnte|kann/, `${area}: Hypothese ist keine Möglichkeit`);
      // Ergaenzung nur als Bedingung.
      if (/ergänz/.test(o.hypothesis ?? "")) assert.match(o.hypothesis!, /könnte sich ergänzen, wenn/, area);
      assert.match(o.question ?? "", /\?$/);

      const similar: TeamMemberInput[] = Array.from({ length: size }, (_, n) => ({
        person_id: String(n), name: `P${n}`, profile: profile(String(n), 5),
      }));
      const s = teamAreaFinding(similar, area);
      assert.equal(s.kind, "similar");
      assert.doesNotMatch(`${s.summary} ${s.hypothesis}`, /Vorteil|Stärke|hilfreich|erleichter|bringt|Tempo|gut für|passt gut|harmon/i, area);
    }
  }
});

test("POTENTIAL_COMPLEMENT bleibt Arbeitshypothese", () => {
  const m = (n: number, v: number): ProductMember => ({ person_id: String(n), name: `P${n}`, capabilities: [], alignment: null, workstyle: profile(String(n), v) });
  for (const p of teamPatterns([m(1, 1), m(2, 5)])) {
    assert.equal(p.complement?.category, "POTENTIAL_COMPLEMENT");
    assert.match(p.complement!.text, /könn/, p.key);
    assert.doesNotMatch(p.complement!.text, /ergänzt euch|ihr ergänzt|seid komplementär|perfekt/i, p.key);
  }
});

test("Überblick wirkt nicht stärker als der Text", () => {
  for (const area of AREAS.map((a) => a.key)) {
    for (const shape of SHAPES) {
      const p = withArea(area, shape);
      const pattern = areaPattern(p, area);
      const mark = overviewMark(p, area);
      if (pattern.kind === "mixed") assert.equal(mark.kind, "range", `${area} ${shape}: gemischt, aber ein Punkt`);
      if (pattern.kind === "insufficient") assert.equal(mark.kind, "none");
      if (pattern.kind === "direction" && mark.kind === "point") {
        const band = mark.position <= 1 ? "lower" : mark.position >= 3 ? "upper" : "middle";
        assert.equal(band, pattern.band, `${area} ${shape}: Punkt liegt außerhalb der Richtung`);
      }
    }
  }
  const src = readFileSync("src/features/reporting/workstyle/WorkstyleGlance.tsx", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(src, /overviewMark/);
  assert.doesNotMatch(src.replace("no overall score or ranking", ""), /displayPosition|radar|spider|score/i);
});

test("jede Aussage hat eine interne Claim-ID", () => {
  const pattern = /^(EVI|EXP|EL|VOICE|AMB|ORG)\.(INSUFFICIENT|MIXED|DIRECTION\.(UPPER|LOWER|MIDDLE)\.(ALL|MOST)|ITEM\.[A-Z]+-\d+|TEAM\.(INSUFFICIENT|NUANCE|SIMILAR\.(UPPER|LOWER|NO_DIRECTION)|OPPOSITE(\.ORG-0\d)?))$/;
  for (const area of AREAS.map((a) => a.key)) {
    for (const shape of SHAPES) {
      const n = areaNarrative(withArea(area, shape), area);
      assert.match(n.claim, pattern);
      for (const note of n.itemNotes) assert.match(note.claim, pattern);
    }
    const t = teamAreaFinding([
      { person_id: "1", name: "A", profile: profile("1", 1, { "ORG-03": "A" }) },
      { person_id: "2", name: "B", profile: profile("2", 5, { "ORG-03": "B" }) },
    ], area);
    assert.match(t.claim, pattern);
  }
  for (const file of ["IndividualWorkstyle.tsx", "TeamWorkstyleReport.tsx"])
    assert.match(readFileSync(`src/features/reporting/workstyle/${file}`, "utf8"), /data-claim=\{/);
});

test("Fähigkeit, Verantwortungswunsch und Sourcing bleiben getrennt", () => {
  const area = { area_id: "x", family_id: "f", sort_order: 1, sourcing: "component" } as never;
  const person = (id: string, level: number | null, wish: string | null): ProductMember =>
    ({ person_id: id, name: id, alignment: null, workstyle: profile(id, 3), capabilities: [{ area_id: "x", application_level: level, ownership_wish: wish }] }) as never;
  // Hohe Erfahrung ohne Wunsch ist keine Verantwortung; Wunsch ohne Erfahrung ist eine.
  const [row] = componentRows([person("A", 5, "prefer_other"), person("B", 1, "own")], [area]);
  assert.deepEqual(row.owners.map((o) => o.name), ["B"]);
  // Extern beziehbar ist eine Eigenschaft des Bereichs, keine Aussage über Kompetenz.
  assert.ok(row.states.includes("EXTERNAL_COMPONENT"));
  assert.ok(row.states.includes("INTERNALLY_COVERED"));
  const matrix = readFileSync("src/features/reporting/workstyle/ComponentMatrix.tsx", "utf8");
  assert.match(matrix, /Erfahrung ist kein Verantwortungswunsch/);
  assert.match(matrix, /„extern lösbar“ sagt nichts über eure Kompetenz/);
  assert.doesNotMatch(matrix, /Viel Erfahrung/);
});

test("Venture und Setup: Erwartung ist kein Verhalten, nur Bestätigtes ist vereinbart", () => {
  const report = readFileSync("src/features/reporting/workstyle/TeamWorkstyleReport.tsx", "utf8");
  assert.match(report, /kein beobachtetes\s+Verhalten und noch keine Vereinbarung/);
  assert.match(report, /Nur Vereinbarungen aus Founder Setup, die alle aktuellen Mitglieder bestätigt haben/);
  assert.match(report, /auch dort, wo ihr ähnlich antwortet/);
});

test("Situations-Punkte: dieselben Antworten wie Richtung und Spannweite - nichts Neues, nichts bei zu wenigen Antworten", () => {
  for (const area of AREAS.map((a) => a.key)) {
    for (const shape of SHAPES) {
      const p = withArea(area, shape);
      const pattern = areaPattern(p, area);
      const dots = situationDots(p, area);
      const mark = overviewMark(p, area);
      if (pattern.kind === "insufficient") {
        assert.equal(dots.length, 0, `${area} ${shape}: Punkte trotz zu weniger Antworten`);
        continue;
      }
      // Jede Position liegt auf der Skala, und es gibt nie mehr Punkte als Situationen des Bereichs.
      assert.ok(dots.length > 0 && dots.length <= patternItems(area).length, `${area} ${shape}`);
      for (const dot of dots) assert.ok(dot.position >= 0 && dot.position <= 4, `${area} ${shape}: ${dot.position}`);
      // Die Spannweite des Balkens ist genau die Spannweite der Punkte.
      if (mark.kind === "range") {
        assert.equal(Math.min(...dots.map((d) => d.position)), mark.from);
        assert.equal(Math.max(...dots.map((d) => d.position)), mark.to);
      }
      // Der Punkt der Richtung liegt unter den Antworten (unterer Median, keine Interpolation).
      if (mark.kind === "point") assert.ok(dots.some((d) => d.position === mark.position), `${area} ${shape}: Richtungspunkt ohne Antwort`);
      // Beschriftet mit der Situation und der Antwort der Person - kein Wert.
      for (const dot of dots) assert.ok(dot.situation && dot.answer, `${area}: ${dot.itemKey}`);
    }
  }
  const src = readFileSync("src/features/reporting/workstyle/WorkstyleGlance.tsx", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  // Seit den Align-Berichten (11/2026) auch im Teamvergleich: jede Person mit ihren eigenen Situations-Punkten
  // (dieselbe Funktion, nichts Neues), und fuer Screenreader als Liste.
  assert.match(src, /dots=\{situationDots\(p\.profile, area\.key, locale\)\}/);
  assert.match(src, /<ul className="sr-only">/);
  assert.doesNotMatch(src.replace("no overall score or ranking", ""), /radar|spider|score|Prozent/i);
});

test("der eigene Bericht der frueheren Fassung (v3) liest weiter nach v3-Regeln", () => {
  const v3: ProductProfile = {
    person_id: "v3", assessment_id: "a-v3", instrument_id: "founder-workstyle-pretest-8-5a-v3", manifest_version: "3.0.0", item_version: "8.4-v0.4", completed_at: "2026-10-05",
    answers: PRODUCT_ITEMS_V3.map((i) => ({ item_key: i.item_key, item_version: i.item_version, missing_reason: null,
      value: i.response_format === "comparative" ? { optionId: "lean_b" } : { scale: i.item_key === "EXP-01" ? 1 : 5 } })),
  };
  // v3: EXP-01 ("seriousness") bleibt eine Einzelantwort, EVI-01/-03/-05 sind Skalen.
  const exp = areaNarrative(v3, "EXP");
  assert.equal(exp.claim, "EXP.DIRECTION.UPPER.ALL");
  assert.match(exp.itemNotes.map((x) => x.text).join(" "), /„gar nicht ernst“/);
  const evi = areaNarrative(v3, "EVI");
  assert.equal(evi.claim, "EVI.DIRECTION.UPPER.ALL");
  assert.match(evi.core, /Du suchst nach Gegenargumenten/);
  assert.deepEqual(evi.itemNotes, []);
});
