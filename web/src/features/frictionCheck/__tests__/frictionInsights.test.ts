import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ANSWER_STATES, CARD_ECHO, MAP_STATES, WORLDS, type MapState, type WorldKey } from "@/features/frictionCheck/content";
import { FOUNDER_QUOTE, INSIGHTS, NEUTRAL_WENN, PLAN_PAIRS, PLAN_RESEARCH } from "@/features/frictionCheck/insights";
import { composeResult, EMPTY_STATE, insightFor, insightState, planWenn, type CheckState } from "@/features/frictionCheck/model";

// Kernaussagen, Forschung und Wenn-dann-Paare (Ergebnis-Neufassung, 29.12.2026).

const read = (path: string) => readFileSync(path, "utf8");
const world = (key: WorldKey) => WORLDS.find((w) => w.key === key)!;
const optionFor = (key: WorldKey, state: MapState) => world(key).options.find((o) => o.state === state)?.id;

/** Ein vollstaendiger Durchlauf: Karte im gewuenschten Zustand, Fokus darauf, Ursache und Schritt gewaehlt. */
function run(key: WorldKey, cardState: MapState, need: CheckState["need"], q1: string, q2?: string): CheckState {
  const stage = key === "team" || key === "leadership" ? "lead" : key === "cofounder" ? "search" : "solo";
  return { ...EMPTY_STATE, stage, goal: "goal_clarity", answers: { [key]: optionFor(key, cardState)! }, extra: [key], focus: key, need, q1, q2: q2 ?? world(key).q2.options[0].id };
}

const isAblauf = (fits: MapState[] | undefined) => Boolean(fits) && fits!.length === 1 && fits![0] === "reibung";

test("jede Ursache hat eine eigene Kernaussage, jede Welt Forschung und beide Ersatzfassungen", () => {
  for (const w of WORLDS) {
    const set = INSIGHTS[w.key];
    assert.ok(set.research.text && set.research.source, `${w.key}: Forschung mit Quelle`);
    assert.ok(set.general.head && set.rahmen.head && set.unklar.head, `${w.key}: Rueckfall und Ersatzfassungen`);
    for (const o of w.q1.options) {
      if (o.id.endsWith("_offen")) continue;
      assert.ok(set.causes[o.id], `${o.id} hat eine Kernaussage`);
    }
    for (const id of Object.keys(set.causes)) assert.ok(w.q1.options.some((o) => o.id === id), `${id} gibt es als Ursache`);
  }
});

test("Ressourcen oder Orientierung schlagen den Kartenzustand: nie ein Satz, der Ausweichen unterstellt", () => {
  for (const w of WORLDS) {
    for (const o of w.q1.options) {
      for (const need of ["ressourcen", "orientierung"] as const) {
        const state = run(w.key, "reibung", need, o.id);
        const expected = need === "ressourcen" ? "rahmen" : "unklar";
        assert.equal(insightState(state), expected);
        const kern = insightFor(state);
        assert.ok(kern, `${o.id}/${need}: es gibt eine Kernaussage`);
        const cause = o.id.endsWith("_offen") ? INSIGHTS[w.key].general : INSIGHTS[w.key].causes[o.id];
        if (isAblauf(cause.fits)) assert.deepEqual(kern, INSIGHTS[w.key][expected], `${o.id}/${need}: Ersatzfassung statt Ablauf-Satz`);
      }
    }
  }
});

test("bei Rahmen- oder offenen Karten kommt keine Ablauf-Aussage, bei Reibung schon", () => {
  for (const w of WORLDS) {
    for (const o of w.q1.options) {
      const cause = o.id.endsWith("_offen") ? INSIGHTS[w.key].general : INSIGHTS[w.key].causes[o.id];
      for (const s of MAP_STATES) {
        if (!optionFor(w.key, s)) continue;
        const kern = insightFor(run(w.key, s, "reflexion", o.id));
        if (!cause.fits || cause.fits.includes(s)) assert.deepEqual(kern, { head: cause.head, body: cause.body }, `${o.id}/${s}`);
        else if (s === "rahmen" || s === "unklar") assert.deepEqual(kern, INSIGHTS[w.key][s], `${o.id}/${s}: Ersatzfassung`);
        else assert.equal(kern, null, `${o.id}/${s}: lieber keine Aussage als eine unpassende`);
      }
    }
  }
});

test("Wenn-dann: unpassende Paare bekommen den neutralen Ausloeser, passende behalten die Ursache", () => {
  for (const w of WORLDS) {
    assert.ok(NEUTRAL_WENN[w.key], `${w.key}: neutraler Ausloeser`);
    assert.match(NEUTRAL_WENN[w.key], /^[a-zäöü]/, "klein, damit der Satz nach 'Wenn' weiterlaeuft");
    assert.doesNotMatch(NEUTRAL_WENN[w.key], /[.,;:!?]$/);
    for (const q2 of w.q2.options) {
      const allowed = PLAN_PAIRS[q2.id];
      for (const q1 of w.q1.options) {
        const wenn = planWenn(w.key, q1.id, q1.wenn, q2.id);
        assert.equal(wenn, !allowed || allowed.includes(q1.id) ? q1.wenn : NEUTRAL_WENN[w.key], `${q1.id} + ${q2.id}`);
      }
    }
  }
  for (const [q2, q1s] of Object.entries(PLAN_PAIRS)) {
    const w = WORLDS.find((x) => x.q2.options.some((o) => o.id === q2));
    assert.ok(w, `${q2} gibt es als Schritt`);
    for (const id of q1s) assert.ok(w!.q1.options.some((o) => o.id === id), `${id} gehoert zur Welt von ${q2}`);
  }
  const state = run("decision", "reibung", "reflexion", world("decision").q1.options[0].id, "b6_q2_zahl");
  const result = composeResult(state)!;
  const allowed = PLAN_PAIRS.b6_q2_zahl;
  if (!allowed.includes(state.q1!)) assert.ok(result.plan!.sentence.startsWith(`Wenn ${NEUTRAL_WENN.decision}, dann `));
});

test("Inhalt der Kernaussagen: keine Zahlen als Wert, keine Typen, keine Passungs-Urteile", () => {
  const src = read("src/features/frictionCheck/insights.ts");
  const texts = Object.values(INSIGHTS).flatMap((s) => [s.general, s.rahmen, s.unklar, ...Object.values(s.causes)].flatMap((i) => [i.head, i.body]));
  assert.ok(texts.length >= 60);
  assert.doesNotMatch(texts.join("\n"), /\d+\s?%|Prozent|\bScore|Punktzahl|\b\d+ Punkte|\bTyp\b|Archetyp|kompatib/i);
  assert.doesNotMatch(src, /De Dreu/, "die Quelle wurde durch neuere Meta-Analysen ersetzt");
});

test("Marias Zitat steht wortgetreu, mit Namen und Rolle", () => {
  assert.equal(FOUNDER_QUOTE.text, "Wer wir sein könnten, werden wir nicht durch große Vorsätze, sondern durch die kleinen Dinge, die wir umsetzen.");
  assert.equal(FOUNDER_QUOTE.name, "Maria Schulz");
  assert.ok(PLAN_RESEARCH.source.includes("Gollwitzer"));
});

test("Sternbild: nur Formen und Worte, keine Zahl, kein Wert, keine Rangfolge; erklaert sich ohne Farbe", () => {
  const src = read("src/features/frictionCheck/Constellation.tsx").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(src, /role="img"/);
  assert.match(src, /aria-label=/);
  assert.doesNotMatch(src, /score|percent|Prozent|rank|Rang|\{[^}]*\.length\s*\}/i);
  const page = read("src/features/frictionCheck/FrictionCheck.tsx");
  assert.match(page, /<Constellation stars=\{stars\}/);
  assert.match(page, /FOUNDER_QUOTE\.text/);
  assert.match(page, /result\.research\.text/);
  assert.match(page, /result\.kern\?\.head \?\? result\.headline/);
  assert.ok(page.indexOf("resultHero") < page.indexOf("resultBody"), "erst Himmel, dann Details");
});

test("Forschung je Ursache: das Theater-Abo nur bei investierter Muehe, sonst der Status-quo-Befund", () => {
  const muehe = composeResult(run("decision", "reibung", "reflexion", "b6_q1_muehe"))!;
  assert.equal(muehe.research.source, "Arkes & Blumer, 1985");
  for (const q1 of world("decision").q1.options.filter((o) => o.id !== "b6_q1_muehe")) {
    assert.equal(composeResult(run("decision", "reibung", "reflexion", q1.id))!.research.source, "Samuelson & Zeckhauser, 1988; Anderson, 2003", q1.id);
  }
  assert.doesNotMatch(read("src/features/frictionCheck/insights.ts"), /Tversky/, "umstrittener Befund bleibt draussen");
  assert.match(INSIGHTS.resilience.general.body, /das wichtigste Kapital\./);
});

test("Frageteil: kurze Antworten, Rueckmeldung fuer jeden Zustand im Wechsel", () => {
  for (const w of WORLDS) for (const o of w.options) assert.ok(o.label.length <= 80, `${o.id} ist kurz (${o.label.length})`);
  for (const s of ANSWER_STATES) {
    assert.equal(CARD_ECHO[s].length, 2, s);
    assert.notEqual(CARD_ECHO[s][0], CARD_ECHO[s][1], `${s}: zwei verschiedene Saetze`);
  }
  assert.equal(CARD_ECHO.weiss_nicht[0], CARD_ECHO.uebersprungen[0], "Weiss ich nicht klingt wie Ueberspringen, nicht wie offen");
  assert.doesNotMatch(Object.values(CARD_ECHO).flat().join(" "), /genauer hinzuschauen/, "kein Versprechen, das der Check nicht haelt");
  const page = read("src/features/frictionCheck/FrictionCheck.tsx");
  assert.match(page, /CARD_ECHO\[picked\]\[Math\.max\(cardIndex, 0\) % 2\]/);
  assert.match(page, /role="status">\{echo\}/);
  assert.match(page, /disabled=\{keepPending \|\| nothingPicked\}/, "ohne Haekchen nichts abzuschicken");
});
