import assert from "node:assert/strict";
import test from "node:test";
import { COPY, GOALS, NEEDS, PATTERNS, STAGES, WORLDS, type WorldKey } from "@/features/frictionCheck/content";
import {
  composeResult, EMPTY_STATE, effectiveAnswers, findPattern, focusCandidates, frictionMap, isNeutral, nextLinks, NO_RESOURCES,
  parseCheckState, planSentence, safetyOverride, statsRecord, stepsFor, visibleWorlds, withFocus, type CheckState,
} from "@/features/frictionCheck/model";

// Die Prueffaelle T01-T18 aus founder-friction-check-v2.json (28.12.2026), soweit sie Logik sind.
// Netzwerk, Druck und Bedienung pruefen frictionPage.test.ts und frictionData.sql.

const allClear = (stage: CheckState["stage"]): CheckState => {
  const state: CheckState = { ...EMPTY_STATE, stage, goal: "goal_clarity" };
  for (const key of visibleWorlds(state)) state.answers[key] = WORLDS.find((w) => w.key === key)!.options.find((o) => o.state === "klar")!.id;
  return state;
};

test("T01: idea/solo, alles klar - kein erzwungener Fokus, keine Team- oder Fuehrungskarten", () => {
  for (const stage of ["idea", "solo"] as const) {
    const state = allClear(stage);
    assert.deepEqual(visibleWorlds(state), ["identity", "courage", "action", "decision", "resilience"]);
    assert.equal(focusCandidates(state).length, 0);
    const neutral = withFocus(state, "neutral");
    assert.equal(isNeutral(neutral), true);
    assert.equal(composeResult(neutral), null);
    assert.deepEqual(stepsFor(neutral).slice(-2), ["focus", "result"], "neutral ends right after the focus question");
  }
});

test("T02: Suche ohne Team - Gemeinsam gruenden ist sichtbar, Team nicht vorausgesetzt", () => {
  const visible = visibleWorlds({ ...EMPTY_STATE, stage: "search" });
  assert.ok(visible.includes("cofounder"));
  assert.ok(!visible.includes("team"));
});

test("T03: Team mit unklarer Befugnis - Absprachen-Schritt, keine Wertung der Person", () => {
  const state: CheckState = { ...EMPTY_STATE, stage: "team", goal: "goal_conflict", answers: { team: "b5_rahmen" }, focus: "team", need: "absprachen", q1: "b5_q1_entscheid", q2: "b5_q2_abmachung" };
  const result = composeResult(state)!;
  assert.equal(result.main.kind, "need");
  assert.equal(result.main.text, NEEDS.find((n) => n.id === "absprachen")!.action);
  assert.doesNotMatch(JSON.stringify(result), /Du bist /);
});

test("T04: Ins Tun kommen mit Reibung + Ressourcen - Ressourcen-Schritt oben, Uebung nur darunter, kein Workshop", () => {
  const state: CheckState = { ...EMPTY_STATE, stage: "solo", goal: "goal_outreach", answers: { action: "b3_reibung" }, focus: "action", need: "ressourcen", q1: "b3_q1_zeitblock", q2: "b3_q2_hilfe" };
  const result = composeResult(state)!;
  assert.equal(result.main.text, NEEDS.find((n) => n.id === "ressourcen")!.action);
  assert.equal(result.optionalExercise, WORLDS.find((w) => w.key === "action")!.q2.options.find((o) => o.id === "b3_q2_hilfe")!.text);
  const links = nextLinks(state, { loggedIn: false, workshops: [{ area: "action", title: "Viel gemacht. Nichts bewegt.", href: "/psychologie-des-gruendens/x" }], articleCategories: [] });
  assert.equal(links.workshop, null, "no paid offer out of a lack of resources");
});

test("T05: Entscheiden mit fehlender Information + Wissen - Informationsschritt", () => {
  const state: CheckState = { ...EMPTY_STATE, stage: "solo", goal: "goal_decision", answers: { decision: "b6_rahmen" }, focus: "decision", need: "wissen", q1: "b6_q1_daten", q2: "b6_q2_zahl" };
  assert.equal(composeResult(state)!.main.text, NEEDS.find((n) => n.id === "wissen")!.action);
});

test("T06: Uebersprungen und Weiss nicht zaehlen nie als unklar, nie als Vorschlag, nie auf der Landkarte", () => {
  const state: CheckState = { ...EMPTY_STATE, stage: "idea", answers: { identity: "shared_skip", courage: "shared_unknown", action: "b3_unklar" } };
  assert.deepEqual(focusCandidates(state).map((c) => c.world), ["action"]);
  const map = frictionMap(state);
  assert.deepEqual(map.groups.find((g) => g.id === "unklar")!.items.map((i) => i.world), ["action"]);
  assert.equal(map.skipped, 2);
  assert.equal(map.groups.flatMap((g) => g.items).length, 1);
});

test("T07: Gruebeln und Festhalten - beide Reibung, aber eigene Saetze", () => {
  const decision = WORLDS.find((w) => w.key === "decision")!;
  const a = decision.options.find((o) => o.id === "b6_gruebeln")!;
  const b = decision.options.find((o) => o.id === "b6_festhalten")!;
  assert.equal(a.state, "reibung");
  assert.equal(b.state, "reibung");
  assert.notEqual(a.mapLine, b.mapLine);
  assert.notEqual(a.mirror, b.mirror);
});

test("T08: b2_unklar landet in Noch offen, nicht beim Rahmen", () => {
  const map = frictionMap({ ...EMPTY_STATE, stage: "idea", answers: { courage: "b2_unklar" } });
  assert.deepEqual(map.groups.find((g) => g.id === "unklar")!.items.map((i) => i.world), ["courage"]);
  assert.equal(map.groups.find((g) => g.id === "rahmen")!.items.length, 0);
});

test("T09: Sicherheitsanker im Team - kein Konflikt-Workshop, Hinweis sichtbar", () => {
  for (const q2 of ["b5_q2_nicht_alleine", "b5_q2_nicht_ansprechen"]) {
    const state: CheckState = { ...EMPTY_STATE, stage: "team", answers: { team: "b5_reibung" }, focus: "team", need: "reflexion", q1: "b5_q1_respekt", q2 };
    assert.equal(safetyOverride(state), true);
    assert.equal(composeResult(state)!.safety, true);
    const links = nextLinks(state, { loggedIn: false, workshops: [{ area: "team", title: "Streit, aber richtig", href: "/x" }, { area: "team", title: "Etwas anderes", href: "/y" }], articleCategories: [] });
    assert.equal(links.workshop, null);
  }
  const calm: CheckState = { ...EMPTY_STATE, stage: "team", answers: { team: "b5_reibung" }, focus: "team", need: "reflexion", q1: "b5_q1_regel", q2: "b5_q2_abmachung" };
  assert.equal(safetyOverride(calm), false);
});

test("T10: zwei Hinweise passen - nur der mit Vorrang erscheint", () => {
  const state: CheckState = { ...EMPTY_STATE, stage: "solo", answers: { action: "b3_reibung", resilience: "b7_rahmen", courage: "b2_reibung" }, focus: "action", need: "reflexion" };
  assert.equal(findPattern(state)!.id, "pattern_action_resilience");
  assert.equal(PATTERNS.filter((p) => p.label === "Auffällig bei dir").length, 0, "label changed on 28.12.2026");
  assert.ok(PATTERNS.some((p) => p.label === "Was zusammenhängen könnte"));
});

test("T11: Ziel offen - eigene Einleitung ohne Lueckentext", () => {
  const state: CheckState = { ...EMPTY_STATE, stage: "solo", goal: "goal_open", answers: { action: "b3_reibung" }, focus: "action", need: "reflexion", q1: "b3_q1_start", q2: "b3_q2_15min" };
  assert.equal(composeResult(state)!.goalLead, "Du hast dein Ziel für die nächsten zwei Wochen noch offen gelassen.");
});

test("T12: Phasen- oder Fokuswechsel - Ausgeblendetes zaehlt nicht mehr, Vertiefung wird verworfen", () => {
  const team: CheckState = { ...EMPTY_STATE, stage: "team", answers: { team: "b5_reibung", identity: "b1_klar" } };
  const solo: CheckState = { ...team, stage: "solo" };
  assert.deepEqual(effectiveAnswers(solo).map((a) => a.world), ["identity"]);
  const deep: CheckState = { ...team, focus: "team", need: "reflexion", q1: "b5_q1_regel", q2: "b5_q2_abmachung" };
  const moved = withFocus(deep, "identity");
  assert.equal(moved.q1, null);
  assert.equal(moved.q2, null);
  assert.equal(withFocus(deep, "team").q1, "b5_q1_regel", "re-choosing the same focus keeps the answers");
  assert.deepEqual(visibleWorlds({ ...EMPTY_STATE, stage: "lead", extra: ["team"] }).filter((k) => k === "team").length, 1);
  assert.ok(!visibleWorlds({ ...EMPTY_STATE, stage: "idea", extra: ["lead" as WorldKey] }).includes("lead" as WorldKey), "unknown extras do nothing");
});

test("T13: ohne Konto und ohne offene Workshops - keine toten Links", () => {
  const state: CheckState = { ...EMPTY_STATE, stage: "solo", answers: { identity: "b1_reibung" }, focus: "identity", need: "reflexion", q1: "b1_q1_anerkennen", q2: "b1_q2_satz" };
  assert.deepEqual(nextLinks(state, NO_RESOURCES), { platform: null, article: null, workshop: null });
  const open = nextLinks(state, { loggedIn: true, workshops: [{ area: "identity", title: "Würdest du mit dir selbst gründen?", href: "/psychologie-des-gruendens/w" }], articleCategories: ["du-und-das-gruenden"] });
  assert.deepEqual(open, { platform: "/me/profile", article: "/blog/kategorie/du-und-das-gruenden", workshop: { title: "Würdest du mit dir selbst gründen?", href: "/psychologie-des-gruendens/w" } });
  const neutral = nextLinks({ ...state, need: "kein_bedarf" }, { loggedIn: true, workshops: [], articleCategories: ["du-und-das-gruenden"] });
  assert.deepEqual(neutral, { platform: null, article: null, workshop: null }, "nothing to sell after 'nothing to do'");
});

test("Workshop-Bedingung: Preisgespraech nur bei der Preisfrage", () => {
  const base: CheckState = { ...EMPTY_STATE, stage: "solo", answers: { courage: "b2_reibung" }, focus: "courage", need: "reflexion", q2: "b2_q2_frage" };
  const shop = { loggedIn: false, articleCategories: [], workshops: [{ area: "courage" as const, title: "Preisgespräch ohne Entschuldigung", href: "/p" }, { area: "courage" as const, title: "Der Pitch, der sich nach dir anhört", href: "/q" }] };
  assert.equal(nextLinks({ ...base, q1: "b2_q1_preis" }, shop).workshop!.href, "/p");
  assert.equal(nextLinks({ ...base, q1: "b2_q1_nein" }, shop).workshop!.href, "/q");
});

test("T17: jeder Wenn-dann-Satz ist sauber gebaut - klein, ohne doppelte Satzzeichen", () => {
  for (const world of WORLDS) {
    for (const one of world.q1.options) {
      assert.match(one.wenn, /^[a-zäöü]/, `${one.id} starts lower case`);
      assert.doesNotMatch(one.wenn, /[.,;:!?]$/, `${one.id} has no trailing punctuation`);
      for (const two of world.q2.options) {
        assert.match(two.dann, /^[a-zäöü]/, `${two.id} starts lower case`);
        const sentence = planSentence(one.wenn, two.dann);
        assert.doesNotMatch(sentence, /[.,;:!?]{2}|\s{2}|\s[.,]/, `${one.id} + ${two.id}`);
        assert.match(sentence, /^Wenn .+, dann .+\.$/);
      }
    }
  }
});

test("Inhalt: keine Punkte, keine Prozente, keine Doppelpunkt-Form, Hinweis kein Test genau im Einstieg und im Fuss", () => {
  const all = JSON.stringify({ WORLDS, STAGES, GOALS, NEEDS, PATTERNS, COPY: { ...COPY, nav: null, result: { ...COPY.result, skipped: null, printedOn: null } } });
  assert.doesNotMatch(all, /\d+\s?%|Prozent|\bScore|Punktzahl|\b\d+ Punkte|\bTyp\b|Archetyp|kompatib/i);
  assert.doesNotMatch(all, /[a-zäöü]:in(nen)?\b/, "no colon gender forms");
  assert.equal((all.match(/kein psychologischer Test/g) ?? []).length, 2);
  for (const world of WORLDS) {
    assert.ok(world.options.length >= 4);
    assert.equal(new Set(world.options.map((o) => o.state)).size, 4, `${world.key} covers all four states`);
  }
});

test("Eingaben von aussen: nur bekannte IDs, nichts Freies; die Statistik bekommt nur Sichtbares", () => {
  assert.equal(parseCheckState(null), null);
  assert.equal(parseCheckState({ stage: "nope" }), null);
  const parsed = parseCheckState({ stage: "solo", goal: "goal_test", answers: { identity: "b1_reibung", courage: "<script>", team: "b5_reibung" }, focus: "identity", need: "reflexion", q1: "b1_q1_anerkennen", q2: "b2_q2_frage", note: "frei" })!;
  assert.deepEqual(parsed.answers, { identity: "b1_reibung", team: "b5_reibung" });
  assert.equal(parsed.q2, null, "a step from another world is dropped");
  assert.equal("note" in parsed, false);
  const record = statsRecord(parsed);
  assert.deepEqual(record.answers, { identity: "b1_reibung" }, "team is hidden for solo and is not counted");
  assert.deepEqual(Object.keys(record).sort(), ["answers", "focus", "goal", "need", "pattern", "q1", "q2", "stage"]);
});
