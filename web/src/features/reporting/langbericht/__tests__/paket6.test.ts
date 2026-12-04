import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Paket 6 der ausfuehrlichen Berichte (04.12.2026): der Anhang des Ich-Berichts. „Im Miteinander“ ist erklaert, die Freigaben
 * stimmen (Teil fuer Teil, nicht „beim Beitritt“), „noch in Entwicklung und nicht wissenschaftlich geprüft“ bleibt (Maria:
 * eine Pruefung ist nicht zugesagt). Der Team-Bericht bekommt keinen Anhang, nur die Woerter aus Paket 3.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Ich-Anhang: neue Überschrift, Im Miteinander nur mit Kapitel, Freigaben Teil für Teil, Prüfung nicht versprochen", () => {
  const src = code("src/features/reporting/langbericht/Langbericht.tsx");
  assert.match(src, /Anhang: Wie der Bericht entsteht und wer was sieht/);
  assert.match(src, /\$\{props\.emotional \? " „Im Miteinander“ kommt aus kurzen Szenarien/);
  assert.match(src, /Die Fragen sind noch in Entwicklung und nicht wissenschaftlich geprüft\./);
  assert.match(src, /Was dein Team sieht, gibst du selbst frei, Teil für Teil und jederzeit\./);
  assert.doesNotMatch(src, /beim Beitritt freigegeben|mit zwei Polen|keine Persönlichkeitseigenschaften und keine Punkte|Durchhaltevermögen|Methodik und Sicht/);
  assert.match(src, /Advisor und Programme sehen nur/);
});

test("Team-Bericht: kein Anhang, Nächste Schritte mit den Wörtern aus Paket 3", () => {
  const src = code("src/features/reporting/langbericht/TeamLangbericht.tsx");
  assert.doesNotMatch(src, /Anhang/);
  assert.match(src, /Klärt, wer welchen Bereich verantworten will und was ihr zukaufen oder lernen wollt\./);
  assert.doesNotMatch(src, /welche Komponente verantworten/);
});
