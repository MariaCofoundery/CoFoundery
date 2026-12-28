import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
/**
 * Ohne Kommentare. Sonst findet die Pruefung die deutschen Anzeigetexte in der
 * Erklaerung daneben, warum sie dort gerade NICHT mehr stehen duerfen.
 */
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
const DATA = "src/features/dashboard/dashboardRoleData.ts";

// GEAENDERT am 28.12.2026: Diese Datei pruefte die Teamkarte der frueheren Paar-Begleitung
// (AdvisorTeamsList: pausiert vs. widerrufen, Zahl der Freigaben, Aktivitaets-Schluessel) und das
// Zugriffspraedikat in relationshipAdvisorAccess.ts. Karte, Ableitung und Praedikat sind mit der
// Paar-Begleitung entfernt. Geblieben sind die Zusagen an die Datenschicht, die weiter existiert,
// und die Zusage, dass ueber die alte Paar-Bindung nichts mehr geoeffnet wird.

test("die Paar-Karte und ihr Zugriffsweg bleiben entfernt", () => {
  assert.equal(existsSync("src/features/advisor/AdvisorTeamsList.tsx"), false);
  assert.equal(existsSync("src/features/reporting/relationshipAdvisorAccess.ts"), false);
  const data = codeOnly(DATA);
  assert.doesNotMatch(data, /export async function getAdvisorDashboardTeams/);
  // Die alte Paar-Bindung zaehlt weder fuer die Advisor-Rolle noch oeffnet sie etwas.
  assert.doesNotMatch(data, /\.from\("(relationship_advisors|founder_alignment_workbook_advisors)"\)/);
  assert.doesNotMatch(data, /listRelationshipAdvisorsForUser|hasAdvisorAccessToRelationship/);
});

// ---------------------------------------------------------------------------
// Die Ursache des frueheren Fehlers: Anzeigetexte als Unterscheidungsmerkmal
// ---------------------------------------------------------------------------
test("die Datenschicht baut keine Anzeigetexte", () => {
  // Die Ursache des Fehlers: `dashboardRoleData` baute eigene deutsche Labels
  // und Beschreibungen, die die Seite nie benutzte - sie loeste alles ueber
  // t(). Wer die Ableitung las, glaubte, diese Texte seien zu sehen, und baute
  // daneben eine zweite, abweichende Zuordnung. Beschriftungen gehoeren
  // ausschliesslich in messages/*/advisor.json.
  const data = codeOnly(DATA);
  assert.doesNotMatch(data, /accessStatusLabel|accessStatusDescription/);
  assert.doesNotMatch(data, /"Zugriff (widerrufen|pausiert)"/);
  assert.doesNotMatch(data, /"Wartet auf Freigabe"|"Freigegeben"/);

  // Dieselbe Falle an drei weiteren Stellen, alle am 19.09.2026 entfernt:
  // Follow-up-Text, Teamkontext und Zeitstempel wurden auf Deutsch gebaut -
  // der Zeitstempel sogar fest mit "de-DE" - und die Seite baute daneben ihre
  // eigenen, uebersetzten Varianten. Zwei davon las niemand mehr.
  assert.doesNotMatch(data, /"Follow-up in \d/);
  assert.doesNotMatch(data, /"Bestehendes Team"|"Noch keine Aktivitaet"/);
  assert.doesNotMatch(data, /Intl\.DateTimeFormat\("de-DE"/);
  assert.doesNotMatch(data, /lastActivityLabel/);
  assert.doesNotMatch(data, /von 2 Freigaben/);
  assert.doesNotMatch(data, /statusLabel:/);
});
