import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { isProductChromePath } from "@/features/navigation/productChromePath";

const source = (path: string) => readFileSync(path, "utf8");
const SHELL = "src/features/navigation/ProductShell.tsx";
const CONNECT_PAGES = [
  "src/app/(product)/connect/page.tsx",
  "src/app/(product)/connect/problems/page.tsx",
  "src/app/(product)/connect/people/page.tsx",
  "src/app/(product)/connect/suggestions/page.tsx",
];
const DISCOVERY_PAGES = [
  "src/app/(product)/discovery/page.tsx",
  "src/app/(product)/discovery/saved/page.tsx",
  "src/app/(product)/discovery/searches/page.tsx",
  "src/app/(product)/discovery/intros/page.tsx",
];

// ---------------------------------------------------------------------------
// Die zweite Ebene in der Leiste
// ---------------------------------------------------------------------------
test("Align hat eigene Unterseiten in der Leiste", () => {
  // Bis 19.09.2026 war Align der einzige Bereich ohne eigene Navigation:
  // Verbindungen und Library waren nur vom Dashboard aus erreichbar. Wer
  // woanders stand, musste erst dorthin zurück.
  const shell = source(SHELL);
  assert.match(shell, /subItems/);
  assert.match(shell, /href: "\/connections"/);
  // Seit 12.11.2026: Uebersicht, Ich, Wir, Unser Vorhaben. Die Library steht nicht in der Leiste, sondern auf
  // der Teamseite; ihre Seiten halten den Raum "Wir" aktiv (alignRoomOfPath).
  assert.match(shell, /alignRoomOfPath\(currentPathname\) === "wir"/);
  assert.match(shell, /isTeamsArea\(currentPathname\) \|\| isLibraryArea\(currentPathname\)/);
  // Seit 18.12.2026 (keine Kopfleiste mehr) tragen die Seitenleisten die zweite Ebene: aus denselben subItems.
  assert.match(shell, /children: \(item\.subItems \?\? \[\]\)\.map/);
});

test("die Unterseiten stehen als zweite Ebene unter ihrem Bereich, nicht neben den Bereichen", () => {
  // Der Punkt der ganzen Uebung: Vorher standen fünf Einträge nebeneinander, die drei verschiedene Sorten waren -
  // Bereiche, ein Querschnitt und eine Unterseite. Bis 18.12.2026 loeste das eine zweite Reihe der Kopfleiste; seit
  // es nur noch die Seitenleisten gibt, haengen die Unterseiten eingerueckt unter ihrem Bereich.
  const chrome = source("src/features/navigation/founder/FounderChrome.tsx");
  assert.match(chrome, /item\.children\?\.map\(\(child\) => childRow\(item, child, light\)\)/);
  assert.match(chrome, /border-l pl-3/, "die zweite Ebene haengt an einer Linie unter dem Bereich");
  for (const locale of ["de", "en"]) {
    const nav = JSON.parse(readFileSync(`messages/${locale}/navigation.json`, "utf8")) as Record<string, string>;
    for (const key of ["subNavLabel", "alignConnections", "alignLibrary"]) {
      assert.ok(nav[key], `${locale}: ${key} fehlt`);
    }
  }
});

test("die zweite Ebene ist offen, wo man steht - der Rest bleibt zu, bis man ihn aufklappt", () => {
  // Eine leere Ebene waere ein Balken ohne Aussage; eine offene ueberall waere eine Liste ohne Ort.
  const chrome = source("src/features/navigation/founder/FounderChrome.tsx");
  assert.match(chrome, /const open = hasChildren && isOpenIn\(openState, key, item\.active\)/);
});

test("Align leuchtet auch in der Library, weil sie dort hingehört", () => {
  // Sonst würde der Bereich ausgehen, sobald man einem seiner eigenen
  // Unterpunkte folgt - und die zweite Reihe gleich mit verschwinden.
  const shell = source(SHELL);
  assert.match(shell, /currentPathname\.startsWith\("\/founder-library"\)/);
  assert.equal(isProductChromePath("/founder-library"), true);
  assert.equal(isProductChromePath("/founder-library/cliff"), true);
});

test("die Advisor-Ansicht bekommt die Founder-Unterseiten nicht", () => {
  // Verbindungen und Library sind Founder-Seiten. In der Advisor-Ansicht
  // führte der Link ins Leere beziehungsweise auf eine Weiterleitung. Seit
  // Phase 9.4A ist der ganze Founder-Baum in der Advisor-Ansicht leer.
  assert.match(source(SHELL), /const founderItems: NavigationItem\[\] = isConnectOnly \|\| !isFounderView \? \[\]/);
  assert.match(source(SHELL), /\.\.\.\(isFounderView && hasFounder \? \[findItem\] : \[\]\)/);
});

// ---------------------------------------------------------------------------
// Eine Regel fuer alle drei Bereiche
// ---------------------------------------------------------------------------
//
// GEWUENSCHT AM 30.09.2026: "Wenn das Menue tatsaechlich einheitlich ist, so
// wie wir das bei Align gemacht haben, fuer diese anderen beiden Bereiche
// auch, dann ist das ordentlicher."
//
// Vorher hatte ALIGN seine Ziele in der Leiste, FIND und Connect je eine
// eigene Reihe auf der Seite - drei Bereiche, zwei Muster, und auf den
// Unterseiten fehlte die Reihe teilweise ganz.
//
// Die Regel: ZIELE in die Leiste, AUSSCHNITTE auf die Seite.

test("alle drei Bereiche tragen ihre Ziele in der Leiste", () => {
  const shell = source(SHELL);
  for (const href of [
    // Align (Ich, Wir und Unser Vorhaben fuehren ueber alignRoomHref zum zuletzt benutzten Team)
    "/align",
    "/connections",
    // Find
    "/discovery",
    "/discovery/intros",
    "/discovery/profile",
    // Connect
    "/connect",
    "/connect/problems",
    "/connect/contacts",
    "/connect/my",
  ]) {
    assert.ok(shell.includes(`href: "${href}"`), `${href} steht nicht in der Leiste`);
  }
});

test("die eigenen Reihen auf den Seiten sind weg", () => {
  // Zwei Wege zu denselben Seiten heissen, dass man sich angewoehnt, in
  // beiden zu suchen.
  for (const weg of [
    "src/features/discovery/DiscoveryMineNav.tsx",
    "src/features/connect/ConnectMineNav.tsx",
  ]) {
    assert.ok(!existsSync(weg), `${weg} gibt es noch`);
  }
  for (const page of [...DISCOVERY_PAGES, ...CONNECT_PAGES]) {
    const text = source(page);
    assert.ok(!/MineNav/.test(text), `${page} traegt noch eine eigene Reihe`);
  }
});

test("Ausschnitte bleiben auf der Seite - und auf jeder, zu der sie gehoeren", () => {
  // "Fuer dich", "Suchen & filtern" und "Gemerkte" sind drei Blicke auf
  // dieselben Profile und keine drei Orte. Die Spec nennt sie in Abschnitt 2
  // als gleichrangige Reiter - das sind sie, nur auf der Flaeche.
  const tabs = source("src/features/discovery/FindTabs.tsx");
  for (const href of ["/discovery", "/discovery?mode=search", "/discovery/saved"]) {
    assert.ok(tabs.includes(`"${href}"`), `${href} fehlt in der Reiterreihe`);
  }
  for (const page of [
    "src/app/(product)/discovery/page.tsx",
    "src/app/(product)/discovery/saved/page.tsx",
  ]) {
    assert.match(source(page), /<FindTabs/, `${page} hat keine Reiterreihe`);
  }

  // Connect hat keine Reiterreihe auf der Seite mehr: Seine Arten zu entdecken
  // stehen in der Leiste.
  assert.ok(!existsSync("src/features/connect/ConnectTabs.tsx"));
});

test("die Leiste benennt jedes Ziel in beiden Sprachen", () => {
  for (const locale of ["de", "en"]) {
    const nav = JSON.parse(readFileSync(`messages/${locale}/navigation.json`, "utf8")) as Record<
      string,
      string
    >;
    for (const key of [
      "findYourSearch",
      "findProfile",
      "findSearches",
      "connectProfile",
      "connectListings",
      "connectVentures",
      "connectSuggestions",
    ]) {
      assert.ok(nav[key], `${locale}: ${key} fehlt`);
    }
  }
});

test("der doppelte Weg auf der Find-Übersicht ist weg", () => {
  // Vorher stand "Profil bearbeiten" als Knopf unter dem Titel. Zusätzlich zur
  // Gruppe wären es zwei Wege zum selben Ziel, direkt übereinander.
  const page = source(DISCOVERY_PAGES[0]);
  // Phase 12C.1C: Einzige Ausnahme ist der Weg aus dem leeren Zustand eines
  // inaktiven Profils - dort steht er beim Hinweis, nicht unter dem Titel.
  const inactiveCta = page.indexOf('mode !== "explore" && !isActive ?');
  const withoutInactiveCta =
    inactiveCta >= 0 ? page.slice(0, inactiveCta) + page.slice(page.indexOf(") : null}", inactiveCta)) : page;
  assert.equal(
    (withoutInactiveCta.match(/href="\/discovery\/profile"/g) ?? []).length,
    0,
    "die alte Knopfreihe steht noch da"
  );
  // "Anfragen" bleibt: Das ist ein Eingang, kein eigener Besitz.
  assert.match(page, /href="\/discovery\/intros"/);
});
