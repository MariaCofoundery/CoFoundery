import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { screenSet } from "@/features/instruments/align/screens";
import { getItemV22, offeredItemsV22, getItemsV22 } from "@/features/instruments/align/registries";

/**
 * Wer neu anfängt, sieht nur eine Fassung.
 *
 * ---------------------------------------------------------------------------
 * DAS DASHBOARD BOT JEDEM DIE WAHL AN
 * ---------------------------------------------------------------------------
 *
 * Bis zum 30.09.2026 stand auf jedem Founder-Dashboard ein Block „Deine
 * Grundlage" mit dem alten Fragebogen als erster Karte — auch auf dem von
 * jemandem, der sich gerade angemeldet hatte. Der neue Bogen kam
 * hundertfünfzig Zeilen weiter unten. „Alte Fassung, neue Fassung, wähle" ist
 * eine Frage an Menschen, die eine Geschichte mit dem Produkt haben.
 */
const lies = (...pfad: string[]) => readFileSync(join(...pfad), "utf8");

const dashboard = lies("src", "app", "(product)", "dashboard", "page.tsx");
const karte = lies("src", "features", "instruments", "align", "AlignCard.tsx");
const daten = lies("src", "features", "instruments", "align", "dashboardData.ts");
const versionen = lies(
  "src", "app", "(product)", "founder-alignment", "versionen", "page.tsx");

test("das aktuelle Arbeitsprofil steht unabhängig von Legacy genau einmal oben", () => {
  // Seit dem 04.11.2026 steht die Arbeitsweise als erster Schritt im Weg der
  // Startseite - aus demselben Zustand wie zuvor; die frueheren Auswertungen
  // stehen im Archiv des Profils, nicht mehr auf der Startseite.
  assert.equal(dashboard.split("<DashboardNextStep").length - 1, 1);
  assert.match(dashboard, /work: workProfileState === "completed"/);
  assert.match(dashboard, /alignWorkProfileState\(alignState\)/);
  assert.ok(!dashboard.includes('id="dashboard-legacy-title"'));
  assert.ok(!dashboard.includes("<AlignAnnounce"));
  assert.ok(!dashboard.includes("<TransitionAnnounce"));
  assert.match(lies("src", "features", "profile", "ProfileArchive.tsx"), /hasSubmittedBase && <Link href="\/me\/report"/);
});

test("die Versionsseite schickt weiter, wo es nichts zu wählen gibt", () => {
  assert.match(
    versionen,
    /if \(!has\(CURRENT_INSTRUMENT_ID\) && !has\(ALIGNMENT_V21_INSTRUMENT_ID\)\) \{\s*redirect\("\/founder-alignment\/profil"\);/,
  );
});

test("der Kasten zählt Schritte und nicht Fragen", () => {
  // Hier stand „43 Fragen zu Zielen, Zusagen, Regeln und Grenzen". Zwei
  // Fehler in einer Zeile: Die 43 zählte die zurückgezogene S01 mit, und das
  // UX-Review Teil 2, Abschnitt 14, will die Einzelfragenzahl gar nicht mehr
  // sehen.
  // Seit Phase 9.4A zeigt die Karte gar keine Zahl mehr - nur Status und eine
  // Aktion. "Noch nicht begonnen" kommt aus den Messages statt von Hand.
  assert.match(karte, /t\("notStarted"\)/);
  const de = JSON.parse(lies("messages", "de", "dashboard.json")) as { workProfile: { notStarted: string } };
  assert.equal(de.workProfile.notStarted, "Noch nicht begonnen");
  assert.ok(!/\$\{state\.profile\.of\}/.test(karte), "die Fragenzahl steht wieder da");
  assert.ok(!/\$\{venture\.of\}/.test(karte), "die Fragenzahl steht wieder da");

  // Und die Zahlen stimmen mit den Bildschirmen überein, weil sie von dort
  // kommen.
  assert.equal(screenSet("founder_profile", () => true).screens.length, 7);
  assert.equal(screenSet("venture_alignment", () => true).screens.length, 9);
});

test("zurückgezogene Fragen werden nirgends mitgezählt", () => {
  // S01 ist durch S01a bis S01f und S01_top ersetzt und bleibt nur in der
  // Registratur, damit alte Antworten lesbar bleiben. Mitgezählt stand auf
  // dem Dashboard „43 Fragen" und im Bericht „von 42" - dieselbe Sache, zwei
  // Zahlen.
  assert.equal(getItemV22("S01")!.retired, true);
  assert.equal(
    getItemsV22("venture_alignment").length - offeredItemsV22("venture_alignment").length,
    1,
  );
  // Das Dashboard zählt keine Vorhaben-Fragen mehr (seit 30.11.2026 liest es keine v1-Antworten zum Vorhaben, nur welche Vorhaben es gibt).
  assert.ok(!daten.includes("offeredItemsV22"));
  assert.ok(!daten.includes("answers_confirmed_at"));
  assert.ok(!daten.includes("getItemsV22"), "die Zählung nimmt wieder alle Fragen");
});
