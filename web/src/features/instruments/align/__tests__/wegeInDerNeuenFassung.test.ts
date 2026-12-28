import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";


const WURZEL = join("src", "app", "(product)", "founder-alignment");

/** Alle Seiten unter /founder-alignment. */
function seitenDerNeuenFassung(verzeichnis = WURZEL): string[] {
  const out: string[] = [];
  for (const eintrag of readdirSync(verzeichnis)) {
    const pfad = join(verzeichnis, eintrag);
    if (statSync(pfad).isDirectory()) {
      out.push(...seitenDerNeuenFassung(pfad));
    } else if (eintrag === "page.tsx") {
      out.push(pfad);
    }
  }
  return out;
}

test("jede Seite der neuen Fassung hat einen Weg zurück", () => {
  // GEMELDET AM 29.09.2026: Die Menuefuehrung ist nicht benutzerfreundlich,
  // die Zuruecklinks nicht sauber. Beim Nachzaehlen: Von sieben Seiten der
  // neuen Fassung hatte KEINE einen Weg hinaus - gebaut wurde Seite fuer
  // Seite, und der Weg dazwischen ist liegen geblieben.
  const seiten = seitenDerNeuenFassung();
  assert.ok(seiten.length >= 3, `zu wenige Seiten gefunden: ${seiten.length}`);

  for (const seite of seiten) {
    const text = readFileSync(seite, "utf8");
    // Eine Weiterleitung braucht keine Leiste: Sie zeigt nichts, sie schickt
    // weiter. `/founder-alignment/suche` ist seit dem 30.09.2026 eine.
    if (/^\s*redirect\(/m.test(text) && !text.includes("<main")) continue;
    assert.match(text, /<AlignNav/, `${seite}: keine Leiste, kein Weg zurueck`);
  }
});

test("die Leiste zeigt zurück und auf die zwei Bereiche", () => {
  const nav = readFileSync(
    join("src", "features", "instruments", "align", "AlignNav.tsx"), "utf8");

  assert.match(nav, /: "\/dashboard"/);
  assert.match(nav, /← Übersicht/);
  // Phase 12C.1C: Mit bekanntem Vorhaben (= Team) fuehrt der Weg ins Team.
  assert.match(nav, /teamId \? `\/teams\/\$\{encodeURIComponent\(teamId\)\}` : "\/dashboard"/);
  for (const ziel of ["/me/profile/workstyle", "/founder-alignment/vorhaben"]) {
    assert.ok(nav.includes(ziel), ziel);
  }

  // GEAENDERT AM 30.09.2026: "Wonach du suchst" war der dritte Eintrag und ist
  // nach FIND gezogen. Die FIND-Spec ordnet die Frage in Abschnitt 1 fachlich
  // dorthin: ALIGN klaert, wie man arbeitet und was man aufbauen will; wen man
  // dafuer sucht, gehoert zur Suche. Zwei Orte fuer dieselbe Frage waeren zwei
  // Suchen, die nichts voneinander wissen - und genau das war bis heute so.
  assert.ok(!nav.includes("/founder-alignment/suche"), "der alte Reiter steht noch da");

  // EINE TUER JE SACHE: Wer abgegeben hat, kommt zu seinen Antworten, sonst
  // zum Fragebogen. Zwei Eintraege nebeneinander waeren zwei Orte fuer
  // dieselbe Sache. Das Vorhaben hat seit 28.12.2026 nur noch die Beta als Ort.
  assert.match(nav, /profileSubmitted\s*\n?\s*\?/);
  assert.match(nav, /href: `\/founder-alignment\/vorhaben\/beta\$\{venture\}`/);
  assert.ok(!nav.includes("/vorhaben/antworten"), "die fruehere Antwortseite (v1) ist entfallen");

  // Der aktive Eintrag wird nicht verlinkt - ein Link auf die Seite, auf der
  // man steht, sieht aus wie ein Weg und ist keiner.
  assert.match(nav, /aria-current="page"/);
});

test("die Leiste legt kein Vorhaben an", () => {
  // resolveVenture erzeugt eins, wenn keins da ist. Eine Navigationsleiste
  // darf nichts entstehen lassen, was ohne sie nicht da waere - und sie wird
  // auf jeder Seite gezeichnet.
  const code = readFileSync(
    join("src", "features", "instruments", "align", "navState.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
  assert.ok(!/resolveVenture/.test(code));
  assert.match(code, /findVentures/);
});

test("der zweite Bereich heißt überall gleich", () => {
  // „Euer Vorhaben“ setzt ein Wir voraus, das es oft noch nicht gibt -
  // Solo-Foundernde und Leute vor der Co-Founder-Suche fielen damit durch.
  const text = readFileSync(join("src", "features", "instruments", "align", "AlignNav.tsx"), "utf8");
  assert.match(text, /Was du aufbauen willst/);
  // Seit 04.11.2026 auch als dritter Schritt im Weg der Startseite.
  const de = JSON.parse(readFileSync(join("messages", "de", "dashboard.json"), "utf8"));
  assert.equal(de.start.path.foundation.venture, "Was du aufbauen willst");
});
