import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { alignRoomHref, alignRoomOfPath } from "@/features/align/alignModel";

const source = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const DASHBOARD = "src/app/(product)/dashboard/page.tsx";
const SHELL = "src/features/navigation/ProductShell.tsx";
const CHROME = "src/features/navigation/productChromePath.ts";

/**
 * Das eigene Ergebnis muss auffindbar sein.
 *
 * GEMELDET AM 21.09.2026: "Den individuellen Report finde ich jetzt irgendwie
 * nur unter dem Werteblock." Genau so war es - er hing an zwei Statuskarten
 * weiter unten auf dem Dashboard, und die heissen nach dem SCHRITT ("Werte",
 * "Fundament"), nicht nach dem Ergebnis.
 *
 * DAS ZIEL HAT SICH AM 22.09.2026 GEAENDERT, die Zusage nicht. Maria nach dem
 * ersten Blick auf das Founderprofil: "Das gehoert oben in die Leiste statt
 * mein Report, da ist ja auch der Report im Prinzip drin." Beide Wege fuehren
 * jetzt auf `/me/profile` - dort steht derselbe Selbstbericht (dasselbe
 * Bauteil, nicht nachgebaut) und daneben, was sonst noch da ist. Zwei
 * Eintraege fuer dasselbe Ergebnis waeren zwei Orte, an denen man nachsieht.
 *
 * `/me/report` bleibt bestehen und bleibt verlinkt, wo es um den SCHRITT geht:
 * direkt nach dem Fragebogen und an den Statuskarten. Dort ist es die Antwort
 * auf "was kam bei dem heraus, was ich gerade gemacht habe".
 */

test("das Ergebnis steht unter „Über dich“, beim Namen genannt", () => {
  // GEAENDERT IN PHASE 9.4A: Die drei Wege im Kopfbereich sind weg (der
  // Kopfbereich traegt hoechstens eine Hauptaktion). Das eigene Ergebnis steht
  // jetzt als erste Karte im Bereich "Über dich" - und in der Leiste unter
  // "Profil", von jeder Seite aus.
  // Seit 04.11.2026 fuehrt "Dein Stand" auf der Startseite zum Profil.
  const dashboard = codeOnly(DASHBOARD);
  assert.match(dashboard, /<DashboardAside/);
  assert.match(codeOnly("src/features/dashboard/DashboardAside.tsx"), /href="\/me\/profile"/);
});

test("das eigene Gesamtprofil hängt nicht vom alten v1-Report ab", () => {
  const dashboard = codeOnly(DASHBOARD);
  assert.doesNotMatch(dashboard, /hasIndividualReport/);
  assert.match(codeOnly("src/features/dashboard/DashboardAside.tsx"), /href="\/me\/profile"/);
});

test("und von jeder Align-Seite aus, nicht nur vom Dashboard", () => {
  const shell = codeOnly(SHELL);
  const subItems = shell.slice(shell.indexOf("const founderItems"), shell.indexOf("const advisorItems"));
  // Seit 12.11.2026 fuehrt "Ich" ueber alignRoomHref("ich") zu /me/profile; seit 17.12.2026 mit dem Team in Sicht (navTeamId).
  assert.match(subItems, /alignRoomHref\("ich", navTeamId\)/);
  assert.match(subItems, /label: t\("alignMe"\)/);
  assert.equal(alignRoomHref("ich", null), "/me/profile");
  // Und nicht zweimal dasselbe: Der alte Eintrag ist ersetzt, nicht ergaenzt.
  assert.doesNotMatch(subItems, /href: "\/me\/report"/);

  // Nur mit Founder-Zugang.
  assert.match(subItems, /subItems: hasFounder\s*\?\s*\[[\s\S]{0,700}alignRoomHref\("ich"/);
});

test("der Reiter loest sich nicht auf, wenn man ihn anklickt", () => {
  // DAS WAERE DER FEHLER IM FEHLER GEWESEN: Die zweite Reihe erscheint nur,
  // wenn der Bereich aktiv ist. /me/ galt nicht als Align - der neue Eintrag
  // waere genau auf der Seite verschwunden, zu der er fuehrt.
  const shell = codeOnly(SHELL);
  // Seit Phase 9.4A ist das der Bereich "Profil".
  // Seit 19.10.2026 unter Align: der Reiter „Profil" in der zweiten Reihe.
  const profileActive = shell.slice(shell.indexOf("const isProfileArea"), shell.indexOf("const isQuestionnairesArea"));
  assert.match(profileActive, /currentPathname\.startsWith\("\/me\/"\)/);
  assert.match(shell, /label: t\("alignMe"\),\s*isActive: \(currentPathname: string\) => alignRoomOfPath\(currentPathname\) === "ich"/);
  assert.equal(alignRoomOfPath("/me/profile"), "ich");

  // Und die Seite traegt die Produktleiste ueberhaupt.
  assert.match(codeOnly(CHROME), /pathname\.startsWith\("\/me\/"\)/);
});

test("der Eintrag heisst in beiden Sprachen nach dem Ergebnis, nicht nach dem Schritt", () => {
  for (const locale of ["de", "en"]) {
    const navigation = JSON.parse(readFileSync(`messages/${locale}/navigation.json`, "utf8")) as Record<string, string>;
    const dashboard = (
      JSON.parse(readFileSync(`messages/${locale}/dashboard.json`, "utf8")) as {
        aboutYou: { ownProfile: { title: string } };
      }
    ).aboutYou.ownProfile;

    assert.ok(navigation.alignOwnProfile, `${locale}: navigation.alignOwnProfile fehlt`);
    assert.ok(dashboard.title, `${locale}: aboutYou.ownProfile.title fehlt`);
    // Beide Stellen sagen dasselbe - zwei Namen fuer eine Seite sind zwei
    // Seiten im Kopf der lesenden Person.
    assert.equal(navigation.alignOwnProfile, dashboard.title);
    assert.doesNotMatch(navigation.alignOwnProfile, /Werte|Fundament|Values|Foundation/);
    // Und nicht zu verwechseln mit dem Eintrag "Profil", der auf die
    // Werkbank zeigt: Dort traegt man ein, hier sieht man das Ergebnis.
    assert.notEqual(navigation.alignOwnProfile, navigation.profile);
    // Kurz genug fuer eine Leiste. "Mein Founderprofil" war Marias
    // Beanstandung ("vielleicht findest du noch eine kuerzere Variante").
    assert.ok(
      navigation.alignOwnProfile.length <= 14,
      `${locale}: "${navigation.alignOwnProfile}" ist zu lang fuer die Leiste`
    );
  }
});
