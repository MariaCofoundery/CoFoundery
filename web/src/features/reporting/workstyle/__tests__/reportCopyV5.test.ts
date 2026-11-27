import test from "node:test";
import assert from "node:assert/strict";
import { optionOnSide } from "@/features/reporting/workstyle/__tests__/v5Fixture";
import { AREAS, PRODUCT_ITEMS, type ProductProfile } from "@/features/reporting/workstyle/model";
import { areaNarrative, teamAreaFinding, teamLead, type TeamMemberInput } from "@/features/reporting/workstyle/narrative";
import { ICH_V5, ICH_V5_EN, TEAM_V5, TEAM_V5_EN, fillTeamText } from "@/features/reporting/workstyle/reportCopyV5";

/**
 * Align-Berichte (11/2026): klare Sprache fuer Reibung - ohne Zahl, ohne Urteil.
 * Geprueft wird, wann die Stufe "entgegengesetzt" entsteht, dass die Namen und
 * Verbformen stimmen und dass die neuen Texte die Messgrenzen einhalten.
 */

type Values = Record<string, number>;

function profile(id: string, fallback: number, overrides: Values = {}): ProductProfile {
  return {
    person_id: id,
    assessment_id: `a-${id}`,
    instrument_id: "founder-workstyle-pretest-8-5a-v5",
    manifest_version: "5.0.0",
    item_version: "v5.0",
    completed_at: "2026-11-26",
    answers: PRODUCT_ITEMS.map((i) => {
      const v = overrides[i.item_key] ?? fallback;
      return {
        item_key: i.item_key,
        item_version: i.item_version,
        value: i.response_format === "comparative" ? { optionId: optionOnSide(i, v >= 3 ? "right" : "left") } : { scale: v },
        missing_reason: null,
      };
    }),
  } as ProductProfile;
}

const person = (name: string, p: ProductProfile): TeamMemberInput => ({ person_id: name, name, profile: p });

test("entgegengesetzt nur, wenn Personen im ganzen Bereich in Gegenrichtungen zeigen", () => {
  const lena = person("Lena", profile("1", 5));
  const jonas = person("Jonas", profile("2", 1));
  for (const a of AREAS) assert.equal(teamAreaFinding([lena, jonas], a.key).kind, "opposite", a.key);

  // Eine einzelne Gegenantwort bei sonst gemischtem Muster ist kein Gegensatz.
  const mixed = person("Mia", profile("3", 5, { "EVI-01": 1, "EVI-02": 1 }));
  const f = teamAreaFinding([lena, mixed], "EVI");
  assert.equal(f.kind, "nuance");
  assert.equal(f.hypothesis, null);
  assert.equal(f.question, null);
  assert.match(f.summary, /^Lena schaut/);
  assert.match(f.summary, /bei Mia hängt das/);
});

test("die Namen stehen am richtigen Pol, und die Verben passen zur Zahl der Namen", () => {
  const f = teamAreaFinding([person("Lena", profile("1", 5)), person("Jonas", profile("2", 1))], "EVI");
  assert.match(f.summary, /^Lena schaut .* Jonas lässt/);
  assert.match(f.hypothesis ?? "", /könnte Jonas/);

  const three = [person("Lena", profile("1", 5)), person("Mia", profile("2", 5)), person("Jonas", profile("3", 1))];
  const g = teamAreaFinding(three, "EVI");
  assert.match(g.summary, /^Lena und Mia schauen .* sprechen .* lenken/);
  assert.match(g.summary, /Jonas lässt .* arbeitet/);
  assert.doesNotMatch(`${g.summary} ${g.hypothesis}`, /\{|\}|\[|\]/, "ein Platzhalter blieb stehen");
});

test("Platzhalter: Verbform und Namen fuer DE und EN", () => {
  assert.equal(fillTeamText("{R} [schaut|schauen:R]", { R: ["A"] }, 2, "de"), "A schaut");
  assert.equal(fillTeamText("{R} [schaut|schauen:R]", { R: ["A", "B"] }, 3, "de"), "A und B schauen");
  assert.equal(fillTeamText("{R} [looks|look:R]", { R: ["A", "B", "C"] }, 4, "en"), "A, B, and C look");
  assert.equal(fillTeamText("Ihr {alle}", {}, 2, "de"), "Ihr beide");
  assert.equal(fillTeamText("Ihr {alle}", {}, 3, "de"), "Ihr alle");
});

test("kein Platzhalter bleibt stehen - in keinem Bereich, keiner Teamgroesse, keiner Sprache", () => {
  for (const locale of ["de", "en"] as const)
    for (const size of [2, 3, 4])
      for (const shape of [[5, 1], [5, 5], [1, 1], [3, 5], [5, 3]]) {
        const people = Array.from({ length: size }, (_, n) => person(`P${n}`, profile(String(n), shape[n % 2])));
        for (const a of AREAS) {
          const f = teamAreaFinding(people, a.key, locale);
          assert.doesNotMatch(`${f.summary} ${f.hypothesis ?? ""} ${f.question ?? ""}`, /\{[A-Za-z]+\}|\[[^\]]*\|[^\]]*\]/, `${locale} ${size} ${a.key}`);
        }
      }
});

test("Fürs Team: nur bei klarer Richtung und nur in der aktuellen Fassung", () => {
  for (const a of AREAS) {
    assert.equal(areaNarrative(profile("1", 5), a.key).teamHint, ICH_V5[a.key].teamHint.upper, a.key);
    assert.equal(areaNarrative(profile("1", 1), a.key).teamHint, ICH_V5[a.key].teamHint.lower, a.key);
    assert.equal(areaNarrative(profile("1", 1), a.key, "en").teamHint, ICH_V5_EN[a.key].teamHint.lower, a.key);
  }
  // Gemischt: kein Ratschlag.
  assert.equal(areaNarrative(profile("1", 5, { "EVI-01": 1, "EVI-02": 1 }), "EVI").teamHint, null);
});

test("Einstieg: Stellen zum Klaeren beim Namen, sonst kein Gegensatz behauptet", () => {
  const opposite = AREAS.map((a) => teamAreaFinding([person("Lena", profile("1", 5)), person("Jonas", profile("2", 1))], a.key));
  assert.match(teamLead(opposite) ?? "", /^Sechs Stellen solltet ihr euch vor dem Gründen genauer anschauen: ob ihr über gefallene Entscheidungen noch einmal sprecht und gegebenenfalls umlenkt/);

  const similar = AREAS.map((a) => teamAreaFinding([person("Lena", profile("1", 5)), person("Mia", profile("2", 5))], a.key));
  const lead = teamLead(similar) ?? "";
  assert.match(lead, /^Ihr geht sehr ähnlich an die Arbeit heran/);
  assert.doesNotMatch(lead, /vor dem Gründen/);

  // Keine Wertung wie "4 von 6" oder Prozent.
  for (const text of [teamLead(opposite), lead, teamLead(opposite, "en")])
    assert.doesNotMatch(text ?? "", /\d|von sechs|of six|%|Prozent|kompatib|passt (gut|nicht)/i);
});

test("Messgrenzen gelten auch fuer die englischen Texte", () => {
  const BOUNDARIES_EN: Record<string, RegExp> = {
    EVI: /intelligen|rational|logical|objective|analytical|critical think/i,
    EXP: /intuiti|gut feeling|instinct/i,
    EL: /risk|daring|brave|cautious/i,
    VOICE: /extravert|extrovert|introvert|sociable|assertive|conflict-averse|confident|shy/i,
    AMB: /toleran|calm|resilient|you hesitate|you avoid|cope/i,
    ORG: /conscientious|disciplined|reliab|organized|chaotic|tidy/i,
  };
  for (const a of AREAS) {
    const ich = ICH_V5_EN[a.key];
    const team = TEAM_V5_EN[a.key];
    const text = [ich.direction.upper, ich.direction.lower, ich.mixedBoth, ich.teamHint.upper, ich.teamHint.lower, ...Object.values(team.similar), ...Object.values(team.nuance), ...Object.values(team.opposite)].join("\n");
    assert.doesNotMatch(text, BOUNDARIES_EN[a.key], a.key);
    assert.doesNotMatch(text, /others experience you|you come across|perceive you/i, a.key);
  }
});

test("DE und EN haben dieselben Platzhalter je Text", () => {
  const holes = (t: string) => [...t.matchAll(/\{([A-Za-z]+)\}|:([LRDO])\]/g)].map((m) => m[1] ?? m[2]).sort().join();
  for (const a of AREAS) {
    const de = TEAM_V5[a.key], en = TEAM_V5_EN[a.key];
    for (const part of ["similar", "nuance", "opposite"] as const)
      for (const key of Object.keys(de[part]) as (keyof typeof de[typeof part])[]) {
        const namesDe = holes(de[part][key]).replace(/alle(n)?/g, "all").split(",").filter((x) => /^[LRDO]$/.test(x));
        const namesEn = holes(en[part][key]).split(",").filter((x) => /^[LRDO]$/.test(x));
        assert.deepEqual([...new Set(namesEn)].sort(), [...new Set(namesDe)].sort(), `${a.key}.${part}.${String(key)}`);
      }
  }
});
