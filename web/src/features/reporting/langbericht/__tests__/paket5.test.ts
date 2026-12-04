import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ICH_V5 } from "@/features/reporting/workstyle/reportCopyV5";

/**
 * Paket 5 der ausfuehrlichen Berichte (04.12.2026): Feinschliff Kapitel 3. „ruhig“ als Fuellwort nur noch an zwei Stellen,
 * keine doppelte Ueberschrift, der Pol statt „← Pol“ im Ich-Bericht, Pole im Team nur einmal, die Situationen als Liste
 * und die Skalenantworten als Aussage („überhaupt keine Unruhe“ statt „Unruhe: überhaupt keine“).
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("„ruhig“ als Füllwort: höchstens zwei Hinweise, nie neben „unruhig“", () => {
  const hints = Object.values(ICH_V5).flatMap((area) => {
    const a = area as unknown as Record<string, unknown>;
    const out: string[] = [];
    for (const key of ["teamHint", "teamHintOpen", "teamHintMiddle"]) {
      const v = a[key];
      if (typeof v === "string") out.push(v);
      else if (v && typeof v === "object") out.push(...Object.values(v as Record<string, string>));
    }
    return out;
  });
  const filler = hints.filter((h) => /\b(Sag|sag|Frag|frag|Erzähl|erzähl|darfst|Fragt|Schreibt)\b[^.]*\bruhig\b/.test(h));
  assert.ok(filler.length <= 2, filler.join(" | "));
  for (const h of hints) assert.doesNotMatch(h, /unruhig[^.]*\. [^.]*\bruhig\b(?! [a-z]*unruhig)/, h);
  assert.doesNotMatch(readFileSync("src/features/reporting/workstyle/reportCopyV5.ts", "utf8"), /offene Fragen ruhig bewusst auf/);
});

test("Ich-Bericht: keine zweite Überschrift, Pol hervorgehoben, Situationen als Liste", () => {
  const src = code("src/features/reporting/langbericht/Langbericht.tsx");
  assert.doesNotMatch(src, /<p className="lb-lead">\{meta\?\.title\}<\/p>/);
  assert.match(src, /<WorkstyleScale[\s\S]{0,200}markPole/);
  assert.doesNotMatch(src, /situation\.items\.join\("; "\)/);
  assert.match(src, /className="lb-sit"/);
  const scale = code("src/features/profile/WorkstyleScale.tsx");
  assert.match(scale, /markPole && \(lean === "left" \|\| lean === "right"\)/);
  assert.match(scale, /pc-pole-on/);
  assert.match(scale, /showPoles \?/);
});

test("Team-Bericht: Situationen je Antwort, als Aussage, ohne Strichpunkt-Kette", () => {
  const src = code("src/features/reporting/langbericht/TeamLangbericht.tsx");
  assert.doesNotMatch(src, /group\.answers\.join\("; "\)/);
  assert.match(src, /\{list\(group\.names\)\}: \{group\.answers\.join\(", "\)\}/);
  const narrative = readFileSync("src/features/reporting/workstyle/narrative.ts", "utf8");
  assert.doesNotMatch(narrative, /`Unruhe: \$\{label\}`|`Einfluss der Erfahrung: \$\{label\}`/);
  assert.match(narrative, /`\$\{label === "teils\/teils" \? "etwas" : label\} Unruhe`/);
  assert.match(narrative, /`Erfahrung zählt \$\{label\}`/);
  assert.match(narrative, /"None at all": "no unease at all"/);
});
