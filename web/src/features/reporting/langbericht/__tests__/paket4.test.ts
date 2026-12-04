import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DIRECTION_FACETS } from "@/features/direction/directionInterviewGuide";
import { DIRECTION_FACETS_YOU, strengthLine, strengthsDiffer } from "@/features/reporting/langbericht/ichCopy";

/**
 * Paket 4 der ausfuehrlichen Berichte (04.12.2026): Faehigkeiten, Staerken, Werte und Antrieb, KI im Startup (Ich) sowie
 * Staerken und Antrieb und Werte (Team). Du-Form statt Editor-Ich-Form, Saetze statt Formularzeilen, keine Absicherungen;
 * „Für dein Team“ ist in „Nächste Schritte“ aufgegangen.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Stärken: Sätze statt „Du selbst: …“, ohne „sagst du“", () => {
  assert.equal(strengthLine({ selfFrequency: "almost_always", reflectedWho: "current_colleagues", reflectedFrequency: "almost_always" }, "de"), "Zeigt sich bei dir fast immer. Jetzige Kolleg:innen sehen das genauso.");
  assert.equal(strengthLine({ selfFrequency: "sometimes", reflectedWho: "friends", reflectedFrequency: "often" }, "de"), "Zeigt sich bei dir manchmal. Freundinnen und Freunde würden sagen: oft.");
  assert.equal(strengthLine({ selfFrequency: "often", reflectedWho: null, reflectedFrequency: null }, "de"), "Zeigt sich bei dir oft.");
  assert.equal(strengthLine({ selfFrequency: null, reflectedWho: "managers", reflectedFrequency: "often" }, "de"), "Wie oft, hast du noch nicht angegeben. Vorgesetzte würden sagen: oft.");
  assert.equal(strengthLine({ selfFrequency: "often", reflectedWho: "family", reflectedFrequency: "often" }, "de"), "Zeigt sich bei dir oft. Die Familie sieht das genauso.");
  assert.equal(strengthLine({ selfFrequency: "rarely", reflectedWho: "family", reflectedFrequency: "often" }, "de"), "Zeigt sich bei dir selten. Die Familie würde sagen: oft.");
  for (const line of [
    strengthLine({ selfFrequency: "sometimes", reflectedWho: "friends", reflectedFrequency: "often" }, "en"),
    strengthLine({ selfFrequency: null, reflectedWho: "family", reflectedFrequency: "often" }, "en"),
  ]) assert.doesNotMatch(line, /ä|ö|ü|Zeigt|sagen/);
  assert.equal(strengthsDiffer([{ selfFrequency: "often", reflectedWho: "friends", reflectedFrequency: "often" }]), false);
  assert.equal(strengthsDiffer([{ selfFrequency: "often", reflectedWho: "friends", reflectedFrequency: "rarely" }]), true);
});

test("Antrieb: jede Unterüberschrift in der Du-Form, in beiden Sprachen", () => {
  for (const locale of ["de", "en"] as const) {
    for (const facet of DIRECTION_FACETS) assert.ok(DIRECTION_FACETS_YOU[locale][facet], `${locale} ${facet}`);
  }
  assert.doesNotMatch(Object.values(DIRECTION_FACETS_YOU.de).join(" "), /\b(mir|mich|ich)\b/);
});

test("Ich-Bericht: Du-Form, keine Absicherungen, Werte einmal, „Für dein Team“ in den nächsten Schritten", () => {
  const src = code("src/features/reporting/langbericht/Langbericht.tsx");
  assert.doesNotMatch(src, /Hard Skills und Soft Skills|im selben Modell|keinen Messwert|kein Befund|redaktionelle Einschätzung|kein Messwert und kein Versprechen/);
  assert.doesNotMatch(src, /tVal\("title"\)|tDir\(|strengths\.self|bring\.intro|tCap\("strengths\.text"\)/, "keine Ich-Form aus dem Editor");
  assert.match(src, /r\("Was dir wichtig ist", "What matters to you"\)/);
  assert.doesNotMatch(src, /lb-chips[\s\S]{0,400}valueNames\.map/, "Werte stehen nicht mehr doppelt");
  assert.doesNotMatch(src, /\["s9"|id="s9"|"Für dein Team"/);
  assert.match(src, /Dieser Bericht gehört erst einmal dir\./);
  assert.match(src, /\(\{r\("Fähigkeiten", "Skills"\)\}\)/);
  assert.match(src, /Fassung 2, Stand 30\. November 2026/);
});

test("Team-Bericht: kürzere Einleitung, Zum Gespräch, Vornamen, eine Person allein ist nicht „ihr“", () => {
  const src = code("src/features/reporting/langbericht/TeamLangbericht.tsx");
  assert.doesNotMatch(src, /ohne Rangfolge, ohne Punkte|Aus der Forschung wissen wir|Research suggests|Gleiches Wort heißt nicht gleiche Bedeutung|Ein Unterschied in der Betonung/);
  assert.match(src, /r\("Zum Gespräch", "For your conversation"\)/);
  assert.match(src, /values\.people\.length === 1/);
  assert.match(src, /Bisher hat nur \$\{short\(onlyValues\.name\)\} Werte mit dem Team geteilt\./);
  assert.match(src, /\{short\(person\.name\)\}/);
  assert.doesNotMatch(src, /person\.isViewer \? r\("Du", "You"\)/, "die eigene Karte heißt „Name · du“ wie bei den Stärken");
});
