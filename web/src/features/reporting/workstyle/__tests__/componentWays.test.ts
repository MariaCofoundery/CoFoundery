import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Komponenten-Aufstellung im Teambericht (Align-Berichte 11/2026): Einordnung je Bereich, Zustand in Worten, "Mögliche Wege".
 * Die vorsichtige Sprache der Seite bleibt (siehe phase115 und phase10bClaimBoundaries): keine Lücke, keine Note, Erfahrung ist
 * kein Verantwortungswunsch, kein Eintrag heißt unbekannt.
 */
const matrix = readFileSync("src/features/reporting/workstyle/ComponentMatrix.tsx", "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Einordnung je Bereich: drei Stufen, redaktionell und je Bereich, nicht je Person", () => {
  assert.match(matrix, /internal_only: \{ de: "muss im Team sein"/);
  assert.match(matrix, /component: \{ de: "lässt sich zukaufen"/);
  assert.match(matrix, /depends: \{ de: "kommt aufs Vorhaben an"/);
  assert.match(matrix, /redaktionell und je Bereich, nicht je Person/);
});

test("Der Zustand kommt aus dem Modell (nicht aus der Erfahrungsstufe) und steht in Worten", () => {
  assert.match(matrix, /COMPONENT_LABELS\[state\]/);
  assert.match(matrix, /STATE_ORDER\.find\(\(entry\) => row\.states\.includes\(entry\)\)/);
  // Ein Bereich ohne Angaben ist unbekannt, nie eine Lücke.
  assert.doesNotMatch(matrix, /abgedeckt|dünn besetzt|Lücke|fehlt euch|Score|Prozent/i);
});

test("Mögliche Wege: je Einordnung drei Vorschläge zum Besprechen, zukaufen heißt weiter verantworten, Faltin nur als Gedanke", () => {
  assert.match(matrix, /function waysFor\(sourcing: string, locale: AppLocale\)/);
  assert.match(matrix, /Mögliche Wege/);
  assert.match(matrix, /Vorschläge zum Besprechen, keine Empfehlung für euer Vorhaben/);
  assert.match(matrix, /Ihr bleibt für Auswahl und Qualität zuständig/);
  assert.match(matrix, /Günter Faltin zurück \(Kopf schlägt Kapital\)/);
  // Englisch ohne deutsche Wörter und ohne Umlaute im Namen (der Lokalisierungstest prüft das beim Rendern).
  assert.match(matrix, /Prof\. Faltin's work on entrepreneurial design/);
});
