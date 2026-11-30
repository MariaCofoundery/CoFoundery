import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AI_LEVEL, AREA_ASSESSMENT_VERSION, STARTUP_TYPES, startupTypeById, startupTypesFromParam, toggleStartupType, effectiveSourcing, SOURCING_BY_TYPE } from "@/features/capability/areaAssessments";

/**
 * Redaktionelle Einordnung der Fähigkeitsbereiche (Fassung 2, 30.11.2026, noch nicht geprüft).
 * Die Liste muss für JEDEN Bereich vollständig sein; ein neuer Bereich ohne Einstufung bricht diesen Test.
 */
const labels = JSON.parse(readFileSync("messages/de/capability.json", "utf8")).areaLabels as Record<string, string>;
const areaIds = Object.keys(labels).filter((id) => id !== "other");

test("jeder Bereich hat genau eine KI-Einstufung, und es gibt keine für unbekannte Bereiche", () => {
  assert.deepEqual(Object.keys(AI_LEVEL).sort(), [...areaIds].sort());
  for (const level of Object.values(AI_LEVEL)) assert.ok(["takeover", "support", "human"].includes(level));
});

test("Kernbereiche: sieben Arten mit fünf bis acht bekannten Bereichen, ohne Doppelte", () => {
  assert.equal(STARTUP_TYPES.length, 7);
  for (const type of STARTUP_TYPES) {
    assert.ok(type.core.length >= 5 && type.core.length <= 8, `${type.id}: ${type.core.length}`);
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

test("Mischformen: Auswahl als Liste im Parameter, an- und abwählbar, Unbekanntes fällt weg", () => {
  assert.deepEqual(startupTypesFromParam("platform,software,unbekannt,software").map((t) => t.id), ["software", "platform"]);
  assert.deepEqual(startupTypesFromParam(null), []);
  assert.equal(toggleStartupType(null, "platform"), "platform");
  assert.equal(toggleStartupType("platform", "software"), "software,platform");
  assert.equal(toggleStartupType("software,platform", "software"), "platform");
  assert.equal(toggleStartupType("platform", "platform"), null);
});

test("Einordnung je Art: Kernbereiche liegen im Team, Einträge kennen nur bekannte Bereiche, Mischformen nehmen die strengere", () => {
  for (const type of STARTUP_TYPES) {
    for (const id of Object.keys(SOURCING_BY_TYPE[type.id])) assert.ok(areaIds.includes(id), `${type.id}: ${id}`);
    for (const id of type.core) assert.ok(!(id in SOURCING_BY_TYPE[type.id]) || SOURCING_BY_TYPE[type.id][id] === "internal_only", `${type.id}: Kernbereich ${id} nicht überschreiben`);
  }
  const software = startupTypesFromParam("software");
  assert.equal(effectiveSourcing("software_engineering", "depends", []), "depends");
  assert.equal(effectiveSourcing("accounting_controlling", "component", software), "component");
  assert.equal(effectiveSourcing("customer_discovery", "component", software), "internal_only");
  // Hardware: Prototyping kommt darauf an (nicht mehr allgemein zukaufbar); Hardware + Software nimmt die strengere.
  assert.equal(effectiveSourcing("prototyping", "component", startupTypesFromParam("hardware")), "depends");
  assert.equal(effectiveSourcing("fundraising", "internal_only", software), "depends");
  assert.equal(effectiveSourcing("fundraising", "internal_only", startupTypesFromParam("software,deeptech")), "internal_only");
  assert.equal(effectiveSourcing("ip", "component", startupTypesFromParam("software,hardware")), "depends");
});

test("die Fassung der Einordnung steht in allen Berichten gleich (Deutsch und Englisch)", async () => {
  const { readFileSync } = await import("node:fs");
  const { AREA_ASSESSMENT_VERSION } = await import("@/features/capability/areaAssessments");
  const de = `Fassung ${AREA_ASSESSMENT_VERSION.version}, Stand 30. November 2026`;
  const en = `version ${AREA_ASSESSMENT_VERSION.version}, 30 November 2026`;
  assert.equal(AREA_ASSESSMENT_VERSION.asOf, "2026-11-30", "Stand geaendert: Texte in allen drei Berichten mitziehen");
  for (const file of [
    "src/features/reporting/langbericht/Langbericht.tsx",
    "src/features/reporting/langbericht/ComponentTable.tsx",
    "src/features/reporting/workstyle/ComponentMatrix.tsx",
  ]) {
    const code = readFileSync(file, "utf8");
    assert.ok(code.includes(de), `${file}: deutsche Fassungsangabe fehlt`);
    assert.ok(code.includes(en), `${file}: englische Fassungsangabe fehlt oder veraltet`);
    assert.doesNotMatch(code, /version 1, November 2026|Fassung 1,/, file);
  }
});
