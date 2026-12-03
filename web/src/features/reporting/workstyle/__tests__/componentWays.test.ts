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
  // Seit 03.12.2026 mit Ansicht fuer die Begleitung ("das Team" statt "ihr"); fuer das Team unveraendert.
  assert.match(matrix, /function waysFor\(sourcing: string, locale: AppLocale, audience: "team" \| "staff" = "team"\)/);
  assert.match(matrix, /Das Team bleibt für Auswahl und Qualität zuständig/);
  assert.match(matrix, /Mögliche Wege/);
  assert.match(matrix, /Vorschläge zum Besprechen, keine Empfehlung für euer Vorhaben/);
  assert.match(matrix, /Ihr bleibt für Auswahl und Qualität zuständig/);
  assert.match(matrix, /Günter Faltin zurück \(Kopf schlägt Kapital\)/);
  // Englisch ohne deutsche Wörter und ohne Umlaute im Namen (der Lokalisierungstest prüft das beim Rendern).
  assert.match(matrix, /Prof\. Faltin's work on entrepreneurial design/);
});

test("KI-Chip und Art des Vorhabens: ungeprüfte Fassung 2, nur eine Ansicht, ein Bereich ohne Angabe bleibt unbekannt", () => {
  assert.match(matrix, /AI_LEVEL\[row\.area\.area_id\]/);
  assert.match(matrix, /Fassung 2, Stand 30. November 2026, noch nicht von Fachleuten geprüft/);
  assert.match(matrix, /löst nie von selbst etwas aus/);
  // Die Auswahl ist ein Adressparameter, keine gespeicherte Angabe; ohne Adresse gibt es keine Auswahl.
  assert.match(matrix, /typeHref \? \(/);
  assert.match(matrix, /startupTypesFromParam\(startupType\)/);
  // Kernbereiche ohne Angabe: "unbekannt", nie "Lücke".
  assert.match(matrix, /Das heißt nicht, dass etwas fehlt, es ist unbekannt/);
  assert.match(matrix, /Core area|Kernbereich/);
  const page = readFileSync("src/app/(product)/teams/[teamId]/workstyle/page.tsx", "utf8");
  assert.match(page, /startupType=\{query\.art \?\? null\}/);
  assert.match(page, /params\.set\("art", id\)/);
});
