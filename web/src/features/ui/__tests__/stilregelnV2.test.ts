import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { isProductChromePath } from "@/features/navigation/productChromePath";
import { button, chip, notice } from "@/features/ui/design";

const read = (path: string) => readFileSync(path, "utf8");

// Stilregeln v2 (Designbefund 18.12.2026): eine Schrift, feste Grundwerte, Lila handelt, Nachtblau traegt,
// kein Stapel aus gesperrtem Label, Titel und Einleitung.

test("Grundwerte stehen einmal in globals.css: Farben mit Rollen, sieben Textgroessen, drei Ecken", () => {
  const css = read("src/app/globals.css");
  for (const token of ["--color-night:", "--color-action:", "--color-glow:", "--color-glow-ink:", "--color-page:", "--radius-control:", "--radius-card:", "--radius-panel:"]) {
    assert.ok(css.includes(token), token);
  }
  const sizes = ["display", "title", "heading", "lead", "body", "small", "micro"].map((name) => css.includes(`--text-${name}:`));
  assert.ok(sizes.every(Boolean), "sieben Textgroessen");
  assert.match(css, /--text-micro: 0\.75rem/, "nichts unter 12px");
  // Der Haupt-Knopf ist ein gedecktes Lila; der Logo-Verlauf gehoert den besonderen Momenten.
  const cta = css.slice(css.indexOf(".brand-cta {"), css.indexOf("}", css.indexOf(".brand-cta {")));
  assert.match(cta, /background-color: var\(--color-action\)/);
  assert.doesNotMatch(cta, /gradient/);
  assert.match(css, /\.brand-moment \{[^}]*linear-gradient\(90deg, var\(--color-action\), var\(--color-glow\)\)/);
  assert.match(css, /body \{[^}]*background: var\(--color-page\)/, "ruhiger Grund statt Pastellverlauf");
});

test("Bausteine: ein Haupt-Knopf ohne Verlauf, nichts unter 12px, kein Label-Baustein", () => {
  assert.match(button("primary"), /bg-action text-white/);
  assert.doesNotMatch(button("primary"), /gradient/);
  assert.match(button("secondary", "sm"), /min-h-9/);
  assert.match(button(), /min-h-11/, "44px Tippflaeche");
  assert.match(chip("ok"), /text-micro/);
  assert.match(notice("alert"), /rounded-card/);
  const design = read("src/features/ui/design.ts");
  assert.doesNotMatch(design, /uppercase|tracking-\[/);
  assert.doesNotMatch(design, /text-\[\d/, "keine eigenen Pixelgroessen");
  const header = read("src/features/ui/PageHeader.tsx");
  assert.doesNotMatch(header, /eyebrow|kicker|uppercase/);
});

test("Eingangsseiten stehen im Markenrahmen - ohne gesperrtes Label und ohne Lila-Blau-Verlauf", () => {
  const frame = read("src/features/ui/EntryFrame.tsx");
  assert.match(frame, /brand-panel/);
  assert.match(frame, /<BrandLogo tone="onDark"/);
  for (const file of [
    "src/app/(product)/login/page.tsx",
    "src/app/(product)/start/page.tsx",
    "src/app/(product)/invite/link/[token]/page.tsx",
    "src/app/join/page.tsx",
    "src/app/join/welcome/page.tsx",
  ]) {
    const page = read(file);
    assert.match(page, /<EntryFrame/, file);
    assert.doesNotMatch(page, /uppercase|tracking-\[0\.1|eyebrow/, file);
    assert.doesNotMatch(page, /linear-gradient\(120deg/, file);
  }
  // Eingangsseiten tragen keine Kopfleiste: der Rahmen ist ihr Erscheinungsbild.
  assert.equal(isProductChromePath("/login"), false);
  assert.equal(isProductChromePath("/start"), false);
  const join = read("src/app/join/JoinClient.tsx");
  assert.doesNotMatch(join, /uppercase|eyebrow|linear-gradient\(120deg/);
  // Die Entscheidung beim Beitritt bleibt ausdruecklich: nichts geschieht vor dem Klick.
  assert.match(join, /acceptWithChoice\(uiState\.token, uiState\.invitationId, true\)/);
});

test("Eingangstexte: Rahmen-Saetze in beiden Sprachen, die alten Labels sind weg", () => {
  for (const locale of ["de", "en"]) {
    const auth = JSON.parse(read(`messages/${locale}/auth.json`));
    assert.ok(auth.entry.claim && auth.entry.text && auth.entry.footer, locale);
    assert.equal(auth.login.eyebrow, undefined);
    assert.equal(auth.start.eyebrow, undefined);
    const invite = JSON.parse(read(`messages/${locale}/invite.json`));
    assert.equal(invite.link.eyebrow, undefined);
    assert.equal(invite.join.choice.eyebrow, undefined);
  }
});

test("Paket 1: Einladungs- und Fehlerseiten nutzen die Bausteine, ohne gesperrtes Label und ohne Slate-Knoepfe", () => {
  // /team-invite/[token] und /advisor/invite/[token] sind seit 28.12.2026 entfernt (Paar-Begleitung).
  for (const file of [
    "src/app/(product)/invite/advisor-org/[token]/page.tsx",
    "src/app/(product)/invite/person-access/[token]/page.tsx",
  ]) {
    const page = read(file);
    assert.match(page, /<EntryFrame/, file);
    assert.doesNotMatch(page, /uppercase|tracking-\[|bg-slate-900|brand-primary/, file);
  }
  for (const file of [
    "src/features/access/AccessStatePanel.tsx",
    "src/app/error.tsx",
    "src/app/(product)/invite/new/page.tsx",
  ]) {
    const page = read(file);
    assert.doesNotMatch(page, /uppercase|tracking-\[|bg-slate-900|brand-primary|rounded-\[3/, file);
    assert.match(page, /@\/features\/ui\/(design|PageHeader)/, file);
  }
  // Der Zustand ("Nicht verfuegbar") bleibt als Information erhalten - als Chip, nicht als gesperrtes Label.
  assert.match(read("src/features/access/AccessStatePanel.tsx"), /chip\("neutral"\)/);
  // Alte Hilfs-Knoepfe in Team-Intake und Connect-Arbeitsraeumen sind der Haupt-Knopf der Bausteine.
  assert.match(read("src/features/team-intake/Answers.tsx"), /designButton\("primary"/);
  assert.match(read("src/features/connect/workspaces/styles.ts"), /designButton\("primary"/);
  // Eingeloest wird weiterhin nur auf Klick.
  assert.match(read("src/app/(product)/invite/advisor-org/[token]/page.tsx"), /<form action=\{joinAction\}>/);
  assert.match(read("src/app/(product)/invite/person-access/[token]/page.tsx"), /<form action=\{claimAction\}>/);
});

test("Paket 2: Start, Profil, Berichte und Fragebögen ohne Label-Stapel, mit einer Akzentfarbe", () => {
  // Startseite: der naechste Schritt steht allein, die Bereiche tragen eine Farbe statt vier.
  const next = read("src/features/dashboard/DashboardNextStep.tsx");
  assert.doesNotMatch(next, /uppercase|t\("eyebrow"\)|violet-800/);
  assert.match(next, /button\("primary"/);
  const tiles = read("src/features/dashboard/AreaTiles.tsx");
  assert.doesNotMatch(tiles, /#14a58f|#0a88c2|#e08a1e|uppercase/);
  assert.match(tiles, /FounderIcon/, "dieselben Symbole wie die Leiste");
  // Profil: alle Karten in derselben Akzentfarbe, kein Farbstreifen, keine Sperrschrift.
  const cards = read("src/features/profile/profile-cards.css");
  assert.doesNotMatch(cards, /uppercase|\.pc-card::before/);
  assert.doesNotMatch(cards, /--pc-r: #e11d48|--pc-f: #a21caf|--pc-i: #4f46e5/);
  const overview = read("src/features/reporting/ProfileOverview.tsx");
  assert.doesNotMatch(overview, /uppercase|glanceEyebrow|t\("eyebrow"\)|class[^"]*orb /);
  // Bericht: eine Ueberschrift pro Seite (der Berichtskopf), Labels normal geschrieben.
  const report = read("src/features/reporting/workstyle/report.css");
  assert.doesNotMatch(report, /text-transform: uppercase/);
  assert.match(read("src/features/reporting/workstyle/IndividualWorkstyle.tsx"), /sheet \? \(\s*<h1 className="rp-title">/);
  // Keine gesperrten Labels mehr auf den aktuellen Seiten und in den Fragebogen-Abschlussbildschirmen.
  for (const file of [
    "src/app/(product)/profile/page.tsx",
    "src/app/(product)/founder-alignment/vorhaben/beta/page.tsx",
    "src/features/instruments/workstyle/WorkstyleV5Flow.tsx",
    "src/features/instruments/emotional/EcFlow.tsx",
    "src/features/align/AlignOverview.tsx",
  ]) {
    assert.doesNotMatch(read(file), /uppercase tracking|tracking-\[0\.1\d?em\]/, file);
  }
  // Was Seiten ueber Freigaben sagen, bleibt: der Bericht behaelt seinen Freigaben-Abschnitt.
  assert.match(read("src/app/me/profile/workstyle/page.tsx"), /id="freigaben"/);
});

test("Paket 3: Teamseiten ohne schwebende Kreise, Label-Stapel und Verlaufs-/Schwarz-Knoepfe", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== "__tests__") walk(path); continue; }
      if (/\.tsx$/.test(entry.name)) files.push(path);
    }
  };
  walk("src/app/(product)/teams");
  walk("src/features/teams");
  assert.ok(files.length > 40);
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /className="orb /, `${file}: keine schwebenden Kreise`);
    assert.doesNotMatch(source, /bg-\[linear-gradient\(120deg,#6d49e0,#0a80b8\)\]/, `${file}: Haupt-Knopf ist gedecktes Lila`);
    assert.doesNotMatch(source, /uppercase tracking|tracking-\[0\.\d+em\]/, `${file}: keine Sperrschrift-Labels`);
    assert.doesNotMatch(source, /bg-slate-900/, `${file}: kein schwarzer Knopf`);
  }
  // Der Kopf der Teamseite: Titel allein auf Nachtblau, der naechste Schritt als Karte mit Haupt-Knopf.
  const overview = read("src/features/teams/TeamOverview.tsx");
  assert.match(overview, /<h1 id="team-title"/);
  assert.doesNotMatch(overview, /t\("eyebrow"\)/);
  assert.match(overview, /button\("primary"\)/);
  // Setup: der Fortschritt laeuft im Logo-Verlauf, ohne Kasten im Kasten.
  assert.match(read("src/app/(product)/teams/[teamId]/setup/page.tsx"), /brand-moment h-full rounded-full/);
  // "Wenn ihr moegt": zwei Spalten statt vier Karten in drei Spalten.
  assert.doesNotMatch(read("src/app/(product)/teams/[teamId]/page.tsx"), /sm:grid-cols-2 lg:grid-cols-3/);
});

test("Paket 4: Find, Connect, Nachrichten, Programm, Konto und Team-Intake - ein Haupt-Knopf, keine Kreise, keine Sperrschrift-Labels", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== "__tests__") walk(path); continue; }
      if (/\.tsx?$/.test(entry.name)) files.push(path);
    }
  };
  for (const dir of [
    "src/app/(product)/discovery", "src/app/(product)/connect", "src/app/(public-connect)", "src/app/(product)/connections",
    "src/app/(product)/messages", "src/app/(product)/programm", "src/app/(product)/account", "src/app/(product)/team-intake",
    "src/features/discovery", "src/features/connect", "src/features/find", "src/features/account", "src/features/team-intake",
  ]) walk(dir);
  assert.ok(files.length > 100);
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /brand-primary/, `${file}: kein Cyan-Knopf`);
    assert.doesNotMatch(source, /bg-\[linear-gradient\(120deg,#6d49e0,#0a80b8\)\]/, `${file}: Haupt-Knopf ist gedecktes Lila`);
    assert.doesNotMatch(source, /className="orb /, `${file}: keine schwebenden Kreise`);
    assert.doesNotMatch(source, /uppercase tracking|tracking-\[0?\.\d+em\]/, `${file}: keine Sperrschrift-Labels`);
  }
  // Die gemeinsamen Find- und Konto-Bausteine sind die Bausteine der Stilregeln.
  assert.match(read("src/features/discovery/findUi.ts"), /FIND_PRIMARY = button\("primary"\)/);
  assert.match(read("src/features/account/accountUi.tsx"), /ACCOUNT_PRIMARY = button\("primary"\)/);
  // Connect-Uebersicht ohne Cyan-Schleier im Hintergrund.
  assert.doesNotMatch(read("src/app/(product)/connect/page.tsx"), /radial-gradient|rgba\(103,232,249/);
});

test("Paket 5: Begleiter-Bereich - ein Kopf (Nachtblau ohne Label), Grafiken in der Auswertung ohne Quote und Rangfolge", () => {
  const css = read("src/app/globals.css");
  const hero = css.slice(css.indexOf(".advisor-hero {"), css.indexOf("}", css.indexOf(".advisor-hero {")));
  assert.match(hero, /background-color: var\(--color-night\)/, "derselbe Grund wie .brand-panel und die Leiste");
  assert.doesNotMatch(css, /\.advisor-hero::after/);
  for (const file of ["src/features/advisor/AdvisorPageHeader.tsx", "src/features/advisor/AdvisorDetailHeader.tsx"]) {
    const source = read(file);
    assert.doesNotMatch(source, /\{eyebrow\}|uppercase/, file);
    assert.match(source, /advisor-hero/, file);
  }
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== "__tests__") walk(path); continue; }
      if (/\.tsx$/.test(entry.name)) files.push(path);
    }
  };
  walk("src/app/(product)/advisor");
  walk("src/features/advisor");
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /brand-primary|bg-slate-900|bg-\[linear-gradient\(120deg,#6d49e0/, `${file}: ein lila Haupt-Knopf`);
    // Gesperrt bleiben duerfen nur Codes zum Abtippen (Programmcode), nie Labels.
    assert.doesNotMatch(source, /\buppercase\b/, `${file}: keine Sperrschrift-Labels`);
  }
  // Auswertung: drei Grafiken, Zaehlwerte mit Text daneben, keine Quote, keine Rangfolge.
  const report = read("src/features/advisor/OrgProgramReport.tsx");
  assert.match(report, /<AttendanceBar/);
  assert.match(report, /<EventTimeline/);
  assert.match(report, /<PresenceMatrix/);
  assert.match(report, /t\("matrixAsTable"\)/, "die Tabelle bleibt zum Aufklappen");
  const charts = read("src/features/advisor/ReportCharts.tsx").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  // Prozent steht nur als CSS-Hoehe der Saeule, nie als Zahl im Text.
  assert.doesNotMatch(charts, /percent|Prozent|toFixed|\brank|score/i);
  assert.doesNotMatch(charts.replace(/`\$\{\(event\.teams \/ max\) \* 100\}%`/, ""), /%/);
  assert.match(charts, /sort\(\(a, b\) => a\.startsAt\.localeCompare\(b\.startsAt\)\)/, "Veranstaltungen nach Datum");
  assert.match(charts, /StateLegend tally=\{tally\}/, "jede Zahl auch als Text");
  assert.match(css, /prefers-reduced-motion: reduce\) \{\s*\.m2f-grow-x, \.m2f-grow-y \{ animation: none; \}/);
  for (const locale of ["de", "en"]) {
    const report = JSON.parse(read(`messages/${locale}/advisor.json`)).programReport;
    for (const key of ["timelineTitle", "timelineText", "timelineScale", "matrixAsTable", "notCounted"]) assert.ok(report[key], `${locale}.${key}`);
  }
});

test("Eine Leiste ueberall: keine helle Kopfleiste mehr, die Begleiter-Ansicht hat auf jeder Seite ihre Leiste mit Connect", () => {
  const shell = read("src/features/navigation/ProductShell.tsx");
  assert.doesNotMatch(shell, /<header className="sticky top-0 z-40 border-b/);
  assert.match(read("src/features/navigation/chromeChoice.ts"), /export type ChromeKind = "workspace" | "founder";/);
  // Connect steht in der Begleiter-Leiste mit denselben Unterpunkten - und ihre Zahlen haben einen vorlesbaren Namen.
  assert.match(shell, /connect=\{hasConnect \? connectNavChildren : null\}/);
  const chrome = read("src/features/navigation/workspace/WorkspaceChrome.tsx");
  assert.match(chrome, /<Count value=\{child\.count\} label=\{child\.countLabel \?\? String\(child\.count\)\} \/>/);
  // Ein gesperrtes Connect-Konto sieht in den Leisten nur sein Konto, kein Profil.
  assert.match(shell, /accountOnly=\{isSuspendedConnectOnly\}/);
  for (const locale of ["de", "en"]) {
    assert.ok(JSON.parse(read(`messages/${locale}/navigation.json`)).workspace.items.connect, locale);
  }
});
