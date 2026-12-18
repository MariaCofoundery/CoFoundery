import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const SHELL = "src/features/navigation/ProductShell.tsx";
const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

/**
 * Die Leiste auf einem Telefon.
 *
 * SEIT 18.12.2026 gibt es die helle Kopfleiste nicht mehr (Stilregeln v2: eine Leiste ueberall). Ihre Umbruch- und
 * Breakpoint-Tests sind mit ihr gegangen. Was bleibt, ist die Zusage dahinter: Am Telefon erreicht man alles,
 * Zaehler bleiben sichtbar, und Ziele sind mit dem Daumen zu treffen - jetzt in den beiden Seitenleisten.
 *
 * GEMELDET AM 20.09.2026: "Menueansicht auf Handy schlecht, geht ueber Rand
 * hinaus." Ein Layout laesst sich hier nicht messen - es gibt keinen Browser.
 * Was sich pruefen laesst, ist die Eigenschaft, deren FEHLEN den Fehler
 * erzeugt hat: Die rechte Gruppe durfte nicht umbrechen.
 *
 * Deshalb pruefen diese Tests Klassen und nicht Pixel. Sie sind kein Beweis,
 * dass es passt - aber sie halten die eine Zeile fest, deren Aenderung es
 * kaputt gemacht hat, und die naechste Person sieht im Fehlertext, warum.
 */
test("am Telefon tragen beide Leisten unten Reiter und ein Mehr - die alte Kopfleiste ist weg", () => {
  const shell = codeOnly(SHELL);
  assert.doesNotMatch(shell, /<header className="sticky top-0 z-40 border-b/, "keine helle Kopfleiste mehr");
  assert.doesNotMatch(shell, /"classic"/);
  for (const chrome of ["src/features/navigation/founder/FounderChrome.tsx", "src/features/navigation/workspace/WorkspaceChrome.tsx"]) {
    const source = codeOnly(chrome);
    assert.match(source, /fixed inset-x-0 bottom-0/, `${chrome}: Reiter unten am Telefon`);
    // Was wartet, bleibt auch am Telefon sichtbar: der Zaehler des Postfachs haengt an der Leiste.
    assert.match(source, /messagesCount/, `${chrome}: Postfach-Zaehler`);
  }
});

test("das Menü schließt sich, wenn man irgendwo ankommt", () => {
  // Sonst verdeckt es die Seite, auf der man gerade angekommen ist.
  const shell = codeOnly(SHELL);
  assert.match(shell, /setIsMenuOpen\(false\);\s*\}, \[pathname\]\)/);
  // Und jede Zeile im Menü schließt es beim Antippen selbst, weil Next bei
  // gleichem Pfad keinen Wechsel meldet.
  assert.match(shell, /onNavigate=\{closeMenu\}/);
  // Mit der Tastatur ebenso.
  assert.match(shell, /event\.key === "Escape"/);
});

test("die Zeilen im Menü sind mit dem Daumen zu treffen", () => {
  const shell = codeOnly(SHELL);
  const row = shell.slice(shell.indexOf("MOBILE_MENU_ROW_CLASS ="), shell.indexOf("function MobileMenuLink"));
  assert.match(row, /min-h-11/, "44 Pixel sind die Untergrenze für ein Ziel");
});

test("das Postfach hat die Reihe verlängert – und bleibt trotzdem sichtbar", () => {
  // Die Reihe war schon lang; mit dem Postfach ist sie übergelaufen. Die
  // Antwort ist Umbruch, nicht Weglassen: Das Profil aus der Leiste zu
  // nehmen war schon einmal die Beschwerde, die es dorthin gebracht hat.
  const shell = codeOnly(SHELL);
  assert.match(shell, /href="\/messages"/);
  assert.match(shell, /href="\/me\/profile"/);
});

