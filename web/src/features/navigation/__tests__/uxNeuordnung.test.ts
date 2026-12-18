import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { isProductChromePath } from "@/features/navigation/productChromePath";

/**
 * UX-Neuordnung (Oktober 2026): Start | Align | Find | Connect, Fragebögen-Bibliothek, Startseite.
 *
 * Die Navigation hat jetzt zwei Ebenen: oben die Bereiche (durch feine Linien getrennt), darunter die Seiten des
 * aktiven Bereichs. Rechts: Feedback, Postfach als Symbol mit Zaehler, Konto. Neben dem Logo steht „Beta".
 */
const read = (path: string) => readFileSync(path, "utf8");
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const SHELL = "src/features/navigation/ProductShell.tsx";
const PAGE = "src/app/(product)/fragebogen/page.tsx";

test("Align fasst Profil und Team zusammen - als zweite Reihe unter den vier Bereichen", () => {
  const shell = code(SHELL);
  const founder = shell.slice(shell.indexOf("const founderItems"), shell.indexOf("const advisorItems"));
  // Genau ein Align-Bereich im Founder-Baum (statt Profil und Teams & Verbindungen einzeln).
  assert.equal([...founder.matchAll(/label: t\("area[A-Za-z]+"\)/g)].length, 2, "Start und Align");
  assert.match(founder, /label: t\("areaAlign"\)/);
  // Seit 12.11.2026: Uebersicht, Ich, Wir, Unser Vorhaben (Rueckfall ohne Founder-Rolle: Team).
  const order = ["alignOverview", "alignMe", "alignWe", "alignVenture"].map((k) => founder.indexOf(`t("${k}")`));
  assert.ok(order.every((i) => i > 0) && [...order].sort((a, b) => a - b).join() === order.join(), "Weg: Uebersicht, Ich, Wir, Vorhaben");
  // Seit 04.11.2026 keine eigenen Eintraege mehr fuer Fragebögen und Library.
  assert.doesNotMatch(founder, /t\("alignQuestionnaires"\)|t\("alignLibrary"\)/);
  // Die Bereiche der Leiste: Start, Align, Find, Connect.
  assert.match(shell, /\.\.\.founderItems,\s*\.\.\.advisorItems,\s*\.\.\.\(isFounderView && hasFounder \? \[findItem\] : \[\]\),\s*\.\.\.\(hasConnect \? \[connectItem\] : \[\]\)/);
});

test("Postfach als Symbol mit Zaehler, Feedback umrandet und sichtbar, Beta-Etikett neben dem Logo", () => {
  // Seit 18.12.2026 (keine Kopfleiste mehr) in der Founder-Leiste: Postfach mit Symbol und Zaehler, Feedback, Beta.
  const shell = code(SHELL);
  const chrome = code("src/features/navigation/founder/FounderChrome.tsx");
  assert.match(chrome, /<FounderIcon name="messages" \/>/);
  assert.match(chrome, /messagesCount/);
  assert.match(shell, /messagesCount=\{messagesAttentionCount\}/);
  // Feedback: derselbe Dialog wie bisher, nur sichtbarer gestaltet - als Platz in der Leiste.
  assert.match(shell, /<ProductFeedbackEntry[\s\S]{0,400}border-violet-300/);
  assert.match(chrome, /\{slots\.feedback\}/);
  // Beta-Etikett neben dem Logo.
  assert.match(chrome, /t\("betaBadge"\)/);
  for (const locale of ["de", "en"]) {
    const nav = JSON.parse(read(`messages/${locale}/navigation.json`)) as Record<string, string>;
    for (const key of ["areaAlign", "alignQuestionnaires", "alignProfile", "alignTeam", "betaBadge"]) assert.ok(nav[key], `${locale}: ${key}`);
  }
});

test("Fragebögen: eine Bibliothek aus der Modul-Registry, jede Karte gleich aufgebaut, keine Prozente", () => {
  assert.equal(isProductChromePath("/fragebogen"), true);
  const page = code(PAGE);
  assert.match(page, /MODULE_REGISTRY\.filter/);
  assert.match(page, /getModuleAdapter\(def\.moduleId\)/);
  // Ebenen: Über mich, Vorhaben, Vertiefen, Team.
  for (const group of ["person", "venture", "deepening", "team"]) assert.match(page, new RegExp(`data-group="${group}"|key: "${group}"`));
  // Die Beta nur fuer freigeschaltete Konten.
  assert.doesNotMatch(page, /betaOn|isVentureBetaEnabled/);
  assert.doesNotMatch(page, /%|percent|von\s+\d|\bscore\b/i);
  for (const locale of ["de", "en"]) {
    const q = JSON.parse(read(`messages/${locale}/questionnaires.json`));
    assert.ok(q.title && q.groups.person && q.groups.venture && q.groups.deepening && q.groups.team);
    assert.ok(q.state.not_started && q.state.in_progress && q.state.done_for_now);
  }
});

test("Startseite: der naechste Schritt als Marken-Flaeche, der Weg darin, die leise Spalte daneben - ohne Prozent", () => {
  // Neu am 04.11.2026 (Entwurf "Startseite Founder"): keine Ueberschrift, kein
  // Zitat, kein Karussell; die Marken-Flaeche mit den Kreisen bleibt.
  const dashboard = code("src/app/(product)/dashboard/page.tsx");
  const next = code("src/features/dashboard/DashboardNextStep.tsx");
  const aside = code("src/features/dashboard/DashboardAside.tsx");
  assert.match(next, /className="dashboard-hero-night /);
  assert.doesNotMatch(dashboard, /hero\.headline|<QuoteOfTheDay|<HeroCarousel|<DashboardPath|<DashboardDeepen|<DashboardAreas|<DashboardTeamCard/);
  // Die Profilangaben (4 Karten) sind von der Startseite ins Menue gewandert.
  assert.doesNotMatch(dashboard, /aboutYou\./);
  const order = ["<DashboardNextStep", "<AreaTiles", "<DashboardAside", "<DashboardWaiting", 't("start.privacy")'].map((m) => dashboard.indexOf(m));
  assert.ok(order.every((i) => i > 0) && [...order].sort((a, b) => a - b).join() === order.join(), order.join());
  for (const source of [next, aside, code("src/features/dashboard/DashboardWaiting.tsx"), code("src/features/dashboard/AreaTiles.tsx")]) {
    assert.doesNotMatch(source, /%|percent|von\s+\d|\bscore\b/i);
  }
  const css = read("src/app/globals.css");
  // Seit 18.12.2026 (Stilregeln v2): die Markenflaeche ist Nachtblau mit Lichtschein, kein Lila-Blau-Verlauf mehr.
  const panel = css.slice(css.indexOf(".brand-panel {"), css.indexOf("}", css.indexOf(".brand-panel {")));
  assert.match(panel, /background-color: var\(--color-night\)/);
  assert.match(panel, /color: #ffffff/);
  assert.doesNotMatch(panel, /linear-gradient\(120deg/);
});


test("Profil: Hero, „Auf einen Blick\", Seitenleiste und Abschnitte als Karten - ohne Wert, ohne Prozent", () => {
  const page = code("src/app/me/profile/page.tsx");
  const overview = code("src/features/reporting/ProfileOverview.tsx");
  // Der Kopf ist die Uebersicht (Konzeptboard 31) und traegt die Marken-Flaeche.
  assert.match(page, /<ProfileOverview/);
  assert.match(overview, /page-section brand-panel/);
  // SEIT 28.11.2026: keine Seitenleiste und keine Sprungleiste mehr. Unter der Uebersicht
  // stehen die acht Karten, danach der Weg zum Langbericht und der Bereich "Mehr".
  assert.doesNotMatch(page, /lg:grid-cols-\[15rem_minmax\(0,1fr\)\]/);
  assert.doesNotMatch(page, /id="teil-wer"/);
  const order = ["<ProfileOverview", "<ProfileCards", 'href="#bericht"', 'id="bericht"', "langbericht-cta-title"].map((m) => page.indexOf(m));
  assert.ok(order.every((i) => i > 0) && [...order].sort((a, b) => a - b).join() === order.join(), order.join());
  // Keine Prozente, kein „x von y", keine Wertung - die Uebersicht zeigt Stationen, keinen Fortschritt.
  assert.doesNotMatch(overview, /%|percent|von\s+\d|\bscore\b/i);
  for (const locale of ["de", "en"]) {
    const profile = JSON.parse(read(`messages/${locale}/profile.json`)).founderProfile.atAGlance;
    assert.ok(profile.eyebrow && profile.next.label && profile.glanceTitle && profile.can.title && profile.work.title && profile.venture.title && profile.share.title && profile.extrasLabel);
  }
  // Abschnitte sind Karten, im Druck ohne Rahmen.
  const pillar = read("src/features/reporting/ProfilePillar.tsx");
  assert.match(pillar, /rounded-3xl border border-slate-200\/80/);
  assert.match(pillar, /print:border-0/);
  // Im Druck gibt es keinen Verlauf.
  assert.match(read("src/app/globals.css"), /@media print \{[\s\S]*\.brand-panel \{[\s\S]*background-image: none/);
});
