import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import test from "node:test";

import { CURRENT_INSTRUMENT_ID, ALIGNMENT_V21_INSTRUMENT_ID } from "@/features/instruments/instruments";
import { REGISTRY_V21 } from "@/features/instruments/v21/registryV21";

/**
 * Die Testfassung ist erreichbar - und sagt, dass sie eine ist.
 *
 * ---------------------------------------------------------------------------
 * WAS DIESEN TEST ERSETZT HAT
 * ---------------------------------------------------------------------------
 *
 * Vorher hieß er „kein Zugang zu v2.1 außerhalb von debug“ und hielt die
 * Seiten in einem Ordner fest, der in Production 404 ist. Das ging nicht mehr:
 * Die fachliche Durchsicht empfiehlt v2.1 ausdrücklich für kognitive
 * Interviews und einen begleiteten Produktpilot - dafür müssen die
 * Teilnehmenden sie erreichen können.
 *
 * Der Schutz liegt jetzt woanders, und er ist stärker als ein Ordnername:
 *
 *   Die ROLLE ist das Tor. Ohne Anmeldung kommt niemand hierher, und die
 *   Datenbank lässt ein Konto ohne Founder-Rolle nicht einmal einen Fragebogen
 *   anlegen - das ist in `alignment_answers`/`assessments` per RLS geprüft.
 *
 *   v1 BLEIBT DIE FASSUNG, DIE GILT. `CURRENT_INSTRUMENT_ID` zeigt weiter auf
 *   v1. Wer v2.1 meint, muss es hinschreiben.
 *
 *   DIE SEITE SAGT, WAS SIE IST. Wer eine halbe Stunde ausfüllt und danach
 *   erfährt, dass es noch keine Auswertung gibt, ist zu Recht verärgert.
 */

const PILOT = join("src", "app", "(product)", "founder-alignment", "pilot");
/**
 * Die zweite Stelle, die die Testfassung kennen darf - und die einzige.
 *
 * Eine Liste statt eines Musters: Wer eine dritte Stelle einbaut, muss sie
 * hier eintragen und dabei kurz ueberlegen, ob sie dorthin gehoert. Genau das
 * ist der Zweck.
 */
const ERLAUBT = [
  join("src", "features", "reporting", "workstyle"),
  // (Profil-Archiv, Versionsseite, Advisor-Personenseite, Profil-Bogen und Suche standen hier bis 28.12.2026;
  // die Seiten sind entfernt bzw. zeigen v2.1 nicht mehr.)
  // Die beiden neuen Boegen (Arbeitsprofil, Venture-Alignment). Sie benutzen
  // die Antwortpruefung, das Eingabefeld und die Lesbarmachung von v2.1 -
  // bewusst, damit es nicht zwei Kopien gibt, die auseinanderlaufen. Die
  // FRAGEN kommen aus ihren eigenen Registraturen.
  join("src", "app", "(product)", "founder-alignment", "vorhaben") + sep,
  // „Werte & Zielkonflikte" (Phase D): vier Situationen aus dem Vorhaben-Bogen mit eigenem Instrument. Wie
  // die beiden neuen Boegen benutzt das Modul Pruefung und Eingabefeld von v2.1; die FRAGEN kommen aus
  // seiner eigenen Registry (`docs/venture-tradeoffs-registry-v1.json`).
  join("src", "features", "modules", "tradeoffs") + sep,
  join("src", "features", "modules", "ui", "TradeoffsFlow.tsx"),
  // Venture Alignment (Beta): wie „Werte & Zielkonflikte" - Pruefung und Eingabefeld von v2.1, die FRAGEN aus der
  // eigenen Registry (`docs/venture-alignment-v2-beta1-registry.json`).
  join("src", "features", "modules", "ventureBeta") + sep,
  join("src", "features", "modules", "ui", "BetaFlow.tsx"),
  // Das eigene Gesamtbild. Seit dem 30.09.2026 zeigt es das aktuelle
  // Arbeitsprofil statt des v1-Berichts - mit derselben Lesbarmachung wie
  // die Advisor-Seite, die dieselben Antworten schon zeigte. Wer neu
  // anfaengt, bekommt den v1-Bogen nicht mehr; ohne diesen Eintrag waere die
  // Saeule fuer ihn dauerhaft leer geblieben.
  join("src", "app", "me", "profile") + sep,
];
const ROOT = "src";
const V21 = join("src", "features", "instruments", "v21") + sep;
const INSTRUMENTS = join("src", "features", "instruments") + sep;
const MENTIONS = /instruments\/v21\//;

function* sourceFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      yield* sourceFiles(path);
      continue;
    }
    if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) yield path;
  }
}

test("die Pilotseiten sind entfernt und leiten weiter", () => {
  // Seit 28.12.2026 gibt es die Seiten unter /founder-alignment/pilot nicht mehr
  // (Aufraeumen: "alles alt, kann weg"). Gespeicherte Links fuehren nach /align.
  assert.ok(!existsSync(PILOT), "die Pilotseiten sind wieder da");
  assert.ok(
    readFileSync("next.config.mjs", "utf8").includes('{ source: "/founder-alignment/pilot/:path*", destination: "/align", permanent: false }'),
  );
  assert.ok(!existsSync(join("src", "app", "(product)", "founder-alignment", "versionen")), "die Wahlseite ist wieder da");
});

test("v1 bleibt die Fassung, die gilt", () => {
  // Solange das zwei verschiedene Konstanten sind, kann nichts versehentlich
  // die Testfassung ausliefern.
  assert.notEqual(CURRENT_INSTRUMENT_ID, ALIGNMENT_V21_INSTRUMENT_ID);
  assert.equal(CURRENT_INSTRUMENT_ID, "founder-compatibility-v1");
  assert.equal(REGISTRY_V21.status, "draft");
});

test("der Hinweis erscheint nicht fuer Menschen, die die alte Fassung nicht kennen", () => {
  // Wer gerade erst anfaengt, soll keinen Hinweis auf eine Neufassung von
  // etwas bekommen, das er nie gesehen hat - er soll einfach den aktuellen
  // Fragebogen sehen.
  const page = readFileSync(
    join("src", "app", "(product)", "dashboard", "page.tsx"), "utf8");
  assert.ok(!page.includes("<TransitionAnnounce"));
});

test("der Advisor kann fremde Antworten nicht anfassen", () => {
  // Seit 28.12.2026 zeigt die Advisor-Personenseite nur noch die aktuelle
  // Arbeitsweise (v5) - die v2.1-Ansicht und ihr Markieren stehen dort gar nicht mehr.
  const page = readFileSync(
    join("src", "app", "(product)", "advisor", "person", "[userId]", "page.tsx"), "utf8");
  assert.doesNotMatch(page, /ReportViewV21/);
  assert.ok(!/canMark/.test(page), "die Advisor-Seite erlaubt das Markieren");
});

test("der Advisor sieht keine ALIGN-Boegen mehr auf der Personenseite", () => {
  // Seit 28.12.2026: nur die aktuelle Arbeitsweise (v5); Profil v2.2 und Vorhaben v1 sind dort entfernt.
  const page = readFileSync(
    join("src", "app", "(product)", "advisor", "person", "[userId]", "page.tsx"), "utf8");
  assert.doesNotMatch(page, /getAdvisorAlignViews|alignViews\.map/);
});

test("die neuen Bögen holen ihre FRAGEN aus den eigenen Registraturen", () => {
  // Sie duerfen v2.1-Bausteine benutzen - Pruefung, Eingabefeld,
  // Lesbarmachung. Die Fragen aus v2.1 zu ziehen waere etwas anderes: Dann
  // stuenden dort 36 statt 16, und die Teilung waere Dekoration.
  // Seit 12.11.2026 ist die Seite des v1-Vorhabens nur noch eine Weiterleitung in die Beta - sie zieht gar keine Fragen.
  const page = readFileSync(
    join("src", "app", "(product)", "founder-alignment", "vorhaben", "page.tsx"), "utf8");
  assert.ok(!/getItemsV21|getSectionsV21|REGISTRY_V21/.test(page), "vorhaben zieht v2.1-Fragen");
  assert.match(page, /redirect\(`\/founder-alignment\/vorhaben\/beta/);
});

test("die Testfassung wird nur von den bewusst eingetragenen Stellen erreicht", () => {
  // Nicht mehr „nur unter debug“, aber weiterhin an einer Stelle: Ein Link aus
  // dem Dashboard ist in Ordnung, ein zweiter Fragebogen an anderer Stelle
  // nicht. Wer v2.1 einbindet, soll es bewusst tun.
  const outside: string[] = [];
  for (const file of sourceFiles(ROOT)) {
    if (file.startsWith(V21) || file.startsWith(PILOT)) continue;
    if (ERLAUBT.some((prefix) => file.startsWith(prefix))) continue;
    if (file.startsWith(INSTRUMENTS) && !file.includes(sep + "v2")) continue;
    if (MENTIONS.test(readFileSync(file, "utf8"))) outside.push(file);
  }
  assert.deepEqual(
    outside,
    [],
    "Diese Dateien binden die Testfassung ausserhalb der Pilotseiten ein:\n" + outside.join("\n"),
  );
});
