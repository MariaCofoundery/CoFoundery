import assert from "node:assert/strict";
import test from "node:test";
import { basisAnswered, followUpApplies } from "@/features/instruments/align/followUps";
import { getItemsV22 } from "@/features/instruments/align/registries";

/**
 * Beta-Gate 06.10.2026: Anschlussfragen gelten nur, wenn ihre Ausgangsfrage
 * inhaltlich beantwortet ist - in Oberflaeche, Abgabe und Teambereitschaft
 * gleich. Vorher konnte niemand das Vorhaben abgeben, der in L01 keine Grenze
 * nannte (R05 unsichtbar, aber verlangt; L02/L03 nach einer Nicht-Antwort
 * verlangt, aber unsichtbar).
 */


test("eine Nicht-Antwort loest keine Anschlussfrage aus", () => {
  assert.equal(basisAnswered({ missingCode: "prefer_not_to_say" }), false);
  assert.equal(basisAnswered({ missingCode: "confidential_first", value: { entries: [{ entryId: "a", text: "x" }] } }), false);
  assert.equal(basisAnswered(undefined), false);
  assert.equal(basisAnswered(null), false);
  assert.equal(basisAnswered({}), false);
});

test("Eintragslisten zaehlen nur mit Text, andere Werte mit Inhalt", () => {
  assert.equal(basisAnswered({ value: { entries: [] } }), false);
  assert.equal(basisAnswered({ value: { entries: [{ entryId: "a", text: "  " }] } }), false);
  assert.equal(basisAnswered({ value: { entries: [{ entryId: "a", text: "Keine Fremdfinanzierung" }] } }), true);
  assert.equal(basisAnswered({ value: { optionId: "after_6_months" } }), true);
  assert.equal(basisAnswered({ value: {} }), false);
  assert.equal(basisAnswered({ value: ["a"] }), true);
  assert.equal(basisAnswered({ value: "" }), false);
  assert.equal(basisAnswered({ value: 12 }), true);
});

test("die realen Anschlussfragen haengen an ihrer eigenen Ausgangsfrage", () => {
  const items = getItemsV22("venture_alignment");
  const byId = new Map(items.map((item) => [item.itemId, item]));
  assert.equal(byId.get("R05")?.showAfter, "R04");
  assert.equal(byId.get("L02")?.showAfter, "L01");
  assert.equal(byId.get("L03")?.showAfter, "L01");

  const answers = new Map<string, { value?: unknown; missingCode?: string }>([
    ["R04", { value: { optionId: "R04_o1" } }],
    ["L01", { missingCode: "prefer_not_to_say" }],
  ]);
  const get = (id: string) => answers.get(id);
  // R05 gilt, weil R04 einen Zeitpunkt nennt - unabhaengig von L01.
  assert.equal(followUpApplies(byId.get("R05")!, get), true);
  // PHASE 1.1: nur bei „ab sofort" / „ab Datum" - nicht bei „innerhalb 12
  // Monate voraussichtlich nicht" (dann gibt es keinen Zeitpunkt).
  assert.deepEqual(byId.get("R05")?.showAfterOptions, ["R04_o1", "R04_o2"]);
  const mit = (optionId: string) => (id: string) => (id === "R04" ? { value: { optionId } } : undefined);
  assert.equal(followUpApplies(byId.get("R05")!, mit("R04_o2")), true);
  assert.equal(followUpApplies(byId.get("R05")!, mit("R04_o3")), false);
  assert.equal(followUpApplies(byId.get("R05")!, () => ({ missingCode: "cannot_assess" })), false);
  // L02/L03 gelten nicht nach einer Nicht-Antwort in L01.
  assert.equal(followUpApplies(byId.get("L02")!, get), false);
  assert.equal(followUpApplies(byId.get("L03")!, get), false);
  // Ohne showAfter gilt jede Frage.
  assert.equal(followUpApplies({}, get), true);
});

// Die Pruefung "Oberflaeche, Abgabe und Teambereitschaft benutzen dieselbe Regel" ist seit 28.12.2026 entfallen:
// Fragebogen (align/Questionnaire.tsx), Abgabe (align/answerActions.ts) und die v1-Teambereitschaft
// (instruments/workstyle/teamReadiness.ts) sind entfernt.
