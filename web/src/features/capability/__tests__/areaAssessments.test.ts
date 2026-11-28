import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AI_LEVEL, AREA_ASSESSMENT_VERSION, STARTUP_TYPES, startupTypeById } from "@/features/capability/areaAssessments";

/**
 * Redaktionelle Einordnung der Fähigkeitsbereiche (Fassung 1, 28.11.2026, noch nicht geprüft).
 * Die Liste muss für JEDEN Bereich vollständig sein; ein neuer Bereich ohne Einstufung bricht diesen Test.
 */
const labels = JSON.parse(readFileSync("messages/de/capability.json", "utf8")).areaLabels as Record<string, string>;
const areaIds = Object.keys(labels).filter((id) => id !== "other");

test("jeder Bereich hat genau eine KI-Einstufung, und es gibt keine für unbekannte Bereiche", () => {
  assert.deepEqual(Object.keys(AI_LEVEL).sort(), [...areaIds].sort());
  for (const level of Object.values(AI_LEVEL)) assert.ok(["takeover", "support", "human"].includes(level));
});

test("Kernbereiche: fünf Arten mit rund zehn bekannten Bereichen (9 bis 12), ohne Doppelte", () => {
  assert.equal(STARTUP_TYPES.length, 5);
  for (const type of STARTUP_TYPES) {
    assert.ok(type.core.length >= 9 && type.core.length <= 12, `${type.id}: ${type.core.length}`);
    assert.equal(new Set(type.core).size, type.core.length, type.id);
    for (const id of type.core) assert.ok(areaIds.includes(id), `${type.id}: ${id}`);
  }
  assert.equal(startupTypeById("software")?.id, "software");
  assert.equal(startupTypeById("unbekannt"), null);
});

test("Die Einordnung sagt von sich, dass sie ein ungeprüfter Vorschlag ist", () => {
  assert.equal(AREA_ASSESSMENT_VERSION.reviewed, false);
  const source = readFileSync("src/features/capability/areaAssessments.ts", "utf8");
  assert.match(source, /VORSCHLAG, noch nicht von Fachleuten geprüft/);
  assert.match(source, /löst nie von selbst etwas aus/);
});
