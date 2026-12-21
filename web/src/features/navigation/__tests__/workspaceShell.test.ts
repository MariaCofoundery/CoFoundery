import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  MOBILE_TAB_KEYS,
  NAV_ITEM_KEYS,
  applyNavPrefs,
  orderedGroups,
  QUICK_CREATE,
  buildWorkspaceNav,
  flattenWorkspaceNav,
  isWorkspacePath,
} from "@/features/navigation/workspace/workspaceNav";

/**
 * Arbeitsbereich mit Seitenleiste (Entwurf 05.11.2026): Teamraum und Programm sind EINE Leiste. Die Tests halten
 * fest, welche Seite welche Station markiert, dass nichts doppelt oder verwaist ist und dass Founder-Ansicht und
 * Connect ihre Leiste oben behalten.
 */

const root = process.cwd();
const source = (path: string) => readFileSync(join(root, path), "utf8");
const messages = (locale: string) => JSON.parse(source(`messages/${locale}/navigation.json`)).workspace as Record<string, unknown>;

const withOrg = buildWorkspaceNav({ hasOrg: true, chatUnread: 3 });
// Stationen der Leiste (ohne die Reiter anderer Seiten, die nur ueber Schnellzugriff und Suche stehen).
const stationsOf = (nav: typeof withOrg) => flattenWorkspaceNav({ ...nav, extras: [] });
const activeKeys = (pathname: string, tab: string | null = null, nav = withOrg, view: string | null = null) => stationsOf(nav).filter((item) => item.match(pathname, tab, view)).map((item) => item.key);
const extraKeys = (pathname: string, tab: string | null = null, view: string | null = null) => withOrg.extras.filter((item) => item.match(pathname, tab, view)).map((item) => item.key);

test("Entwurf B (03.12.2026): Teams, Programm, Intern, Mehr - dazu Nur fuer dich und Einstellungen", () => {
  assert.deepEqual(withOrg.groups.map((group) => group.key), ["teams", "program", "intern", "more"]);
  assert.deepEqual(withOrg.groups[0].items.map((item) => item.key), ["teams", "invite"]);
  assert.deepEqual(withOrg.groups[1].items.map((item) => item.key), ["calendar", "content", "report"]);
  assert.deepEqual(withOrg.groups[2].items.map((item) => item.key), ["tasks", "chat", "pages"]);
  assert.deepEqual(withOrg.groups[3].items.map((item) => item.key), ["events"]);
  // Die Begleitung gehoert zum Konto, nicht zum Programm: eigener Kasten, nicht in den Gruppen.
  assert.deepEqual(withOrg.personal.map((item) => item.key), ["follow", "offer"]);
  assert.equal(withOrg.groups.flatMap((group) => group.items).some((item) => item.key === "follow"), false);
  // Plan, Vorlagen, Foerderauflagen, Personenliste, Mitglieder: Reiter anderer Seiten, nur angeheftet oder per Suche in der Leiste.
  assert.deepEqual(withOrg.extras.map((item) => item.key), ["people", "plan", "social", "funding", "members", "flow"]);
  assert.equal(withOrg.home.key, "home");
  assert.equal(withOrg.setup?.key, "setup");
});

test("Reiter anderer Seiten: die Seite markiert ihren Eintrag und den Reiter", () => {
  assert.deepEqual(extraKeys("/advisor/kalender", null, "plan"), ["plan"]);
  assert.deepEqual(activeKeys("/advisor/kalender", null, withOrg, "plan"), ["calendar"]);
  assert.deepEqual(extraKeys("/advisor/organisation", "funding"), ["funding"]);
  assert.deepEqual(activeKeys("/advisor/organisation", "funding"), ["report"]);
  assert.deepEqual(extraKeys("/advisor/teamraum/social-media"), ["social"]);
  assert.deepEqual(activeKeys("/advisor/teamraum/social-media"), ["calendar"]);
  assert.deepEqual(extraKeys("/advisor/teams", null, "personen"), ["people"]);
  assert.deepEqual(activeKeys("/advisor/teams", null, withOrg, "personen"), ["teams"]);
  assert.deepEqual(extraKeys("/advisor/organisation", "flow"), ["flow"]);
  assert.deepEqual(activeKeys("/advisor/organisation", "flow"), ["setup"]);
  assert.deepEqual(extraKeys("/advisor/organisation", "members"), ["members"]);
  assert.deepEqual(activeKeys("/advisor/organisation", "members"), ["setup"]);
});

test("Teams: ein Eintrag fuehrt in die eine Teamliste (Teams | Personen), das Verwalten ist ihre Unterseite", () => {
  const teams = withOrg.groups[0].items.find((item) => item.key === "teams");
  assert.equal(teams?.href, "/advisor/teams");
  const page = source("src/app/(product)/advisor/teams/page.tsx");
  assert.match(page, /tab=program/);
  assert.match(page, /t\("manage"\)/);
});

test("ohne Organisation gibt es keinen Teamraum und kein Programm - nur Begleitung, das Anlegen und Events", () => {
  const solo = buildWorkspaceNav({ hasOrg: false });
  assert.deepEqual(flattenWorkspaceNav(solo).map((item) => item.key), ["home", "follow", "offer", "myProgram", "events"]);
  assert.equal(solo.setup, null);
});

test("jede Seite markiert genau eine Station", () => {
  const cases: [string, string | null, string][] = [
    ["/advisor/dashboard", null, "home"],
    ["/advisor/los-gehts", null, "home"],
    ["/advisor/teamraum", null, "tasks"],
    ["/advisor/teamraum/aufgaben", null, "tasks"],
    ["/advisor/teamraum/wer-macht-was", null, "tasks"],
    ["/advisor/teamraum/chat", null, "chat"],
    ["/advisor/teamraum/chat/abc", null, "chat"],
    ["/advisor/kalender", null, "calendar"],
    ["/advisor/kalender", null, "calendar"],
    ["/advisor/teamraum/social-media", null, "calendar"],
    ["/advisor/teamraum/seiten", null, "pages"],
    ["/advisor/organisation", null, "teams"],
    ["/advisor/organisation", "program", "teams"],
    ["/advisor/programm/abc", null, "teams"],
    ["/advisor/teams", null, "teams"],
    ["/advisor/teams/abc/teamvergleich", null, "teams"],
    ["/advisor/organisation", "report", "report"],
    ["/advisor/organisation", "funding", "report"],
    ["/advisor/organisation/foerderung", null, "report"],
    ["/advisor/begleitung", null, "follow"],
    ["/advisor/person/abc", null, "follow"],
    ["/advisor/einladen", null, "follow"],
    ["/team-intake/abc", null, "follow"],
    ["/advisor/organisation", "materials", "content"],
    ["/advisor/organisation", "partners", "content"],
    ["/events", null, "events"],
    ["/events/neu", null, "events"],
    ["/advisor/organisation", "members", "setup"],
    ["/advisor/organisation", "features", "setup"],
    ["/advisor/organisation", "enroll", "invite"],
    ["/advisor/organisation", "page", "setup"],
  ];
  for (const [pathname, tab, expected] of cases) assert.deepEqual(activeKeys(pathname, tab), [expected], `${pathname}${tab ? `?tab=${tab}` : ""}`);
  // Der Programmplan ist die Ansicht "Plan" im Kalender - dieselbe Station.
  assert.deepEqual(activeKeys("/advisor/kalender", null, withOrg, "woche"), ["calendar"]);
});

test("der Chat-Zaehler steht am Chat, sonst nirgends", () => {
  assert.equal(flattenWorkspaceNav(withOrg).find((item) => item.key === "chat")?.badge, 3);
  assert.equal(flattenWorkspaceNav(withOrg).filter((item) => item.badge !== undefined).length, 1);
  assert.equal(flattenWorkspaceNav(buildWorkspaceNav({ hasOrg: true })).find((item) => item.key === "chat")?.badge, undefined);
});

test("die Seitenleiste tragen nur Advisor-Seiten, Events, Team-Runden, Postfach und Konto", () => {
  for (const pathname of ["/advisor/dashboard", "/advisor/kalender", "/events", "/events/neu", "/team-intake", "/messages", "/account"]) assert.equal(isWorkspacePath(pathname), true, pathname);
  for (const pathname of ["/dashboard", "/connect", "/connections", "/discovery", "/me/profile", "/teams/abc", "/admin", "/programm"]) assert.equal(isWorkspacePath(pathname), false, pathname);
});

test("+ Neu fuehrt nur an Ziele, die es gibt", () => {
  assert.deepEqual(QUICK_CREATE.map((entry) => entry.key), ["task", "event", "events", "post", "message"]);
  const stations = ["/advisor/teamraum/aufgaben", "/advisor/kalender", "/advisor/teamraum/chat"];
  for (const entry of QUICK_CREATE) assert.ok(stations.some((station) => entry.href.startsWith(station)), entry.href);
});

test("auf dem Handy bleiben vier Reiter und Mehr", () => {
  assert.deepEqual(MOBILE_TAB_KEYS, ["home", "tasks", "calendar", "chat"]);
});

test("Texte in beiden Sprachen, dieselben Schluessel", () => {
  const keys = (value: unknown, prefix = ""): string[] =>
    typeof value === "object" && value !== null ? Object.entries(value).flatMap(([key, inner]) => keys(inner, `${prefix}${key}.`)) : [prefix.slice(0, -1)];
  assert.deepEqual(keys(messages("de")).sort(), keys(messages("en")).sort());
  const de = messages("de") as { items: Record<string, string>; create: Record<string, unknown> };
  for (const item of flattenWorkspaceNav(withOrg).concat(flattenWorkspaceNav(buildWorkspaceNav({ hasOrg: false })))) assert.ok(de.items[item.key], item.key);
  for (const entry of QUICK_CREATE) assert.ok(de.create[entry.key], entry.key);
});

test("die Begleiter-Leiste steht in der Advisor-Ansicht, sonst die Founder-Leiste - eine Kopfleiste gibt es nicht mehr", () => {
  const shell = source("src/features/navigation/ProductShell.tsx");
  // Die Entscheidung steht in chromeChoice.ts (Tabelle dort getestet); die Shell liest sie nur.
  assert.match(shell, /const useWorkspace = chrome === "workspace";/);
  assert.match(shell, /if \(chrome === "founder"\) \{/);
  // Seit 18.12.2026: keine helle Kopfleiste mehr.
  assert.doesNotMatch(shell, /<header className="sticky top-0 z-40 border-b/);
  // Der Arbeitsbereich ist reine Darstellung: kein Zugang haengt daran.
  assert.doesNotMatch(source("src/features/navigation/workspace/WorkspaceChrome.tsx"), /supabase|createClient|rpc\(/);
});

test("Seitenleiste, Kopfleiste, Reiter unten und Suche sind da - und nichts davon druckt", () => {
  const chrome = source("src/features/navigation/workspace/WorkspaceChrome.tsx");
  assert.match(chrome, /<aside aria-label=\{tw\("navLabel"\)\}[^>]*print:hidden/);
  assert.match(chrome, /<header className="sticky top-0 z-40[^"]*print:hidden/);
  assert.match(chrome, /<nav aria-label=\{tw\("tabsLabel"\)\}[^>]*min-\[700px\]:hidden/);
  assert.match(chrome, /event\.metaKey \|\| event\.ctrlKey/);
  // Die Suche sagt ehrlich, was sie durchsucht.
  assert.match(source("messages/de/navigation.json"), /Inhalte noch nicht/);
});

test("zwei Programme: das gewaehlte steht in der Seitenleiste, bleibt gemerkt und blendet die anderen aus", () => {
  const chrome = source("src/features/navigation/workspace/WorkspaceChrome.tsx");
  assert.match(chrome, /function ProgramSwitcher/);
  assert.match(chrome, /document\.cookie = `\$\{ACTIVE_ORG_COOKIE\}=\$\{id\}; path=\/; samesite=lax`/);
  assert.match(chrome, /next\.set\("org", id\)/);
  assert.match(chrome, /borderTopColor: color\.dot/);
  // Das Programm aus dem Cookie steht in allen Abfragen vorn; Heute und Events zeigen nur dieses.
  assert.match(source("src/features/advisor/orgData.ts"), /activeFirst\(list, activeId\)/);
  assert.match(source("src/app/(product)/advisor/dashboard/page.tsx"), /const orgs = allOrgs\.slice\(0, 1\);/);
  assert.match(source("src/app/(product)/events/page.tsx"), /getMyAdvisorOrgs\(client\)\)\.slice\(0, 1\)/);
  // Nur Darstellung: der Cookie ist kein Zugang.
  assert.doesNotMatch(source("src/features/advisor/activeOrg.ts"), /rpc\(|supabase/);
});

test("die eigene Seitenleiste: ausblenden (steht dann unter Mehr), sortieren, anheften - Heute und Einstellungen bleiben, Suche kennt alles", () => {
  const full = buildWorkspaceNav({ hasOrg: true });
  const mine = applyNavPrefs(full, { hidden: ["pages", "home", "setup"], order: ["chat", "tasks"] });
  // Ausgeblendetes faellt nicht weg, sondern steht unter "Mehr"; Heute und Einstellungen lassen sich nicht ausblenden.
  assert.deepEqual(mine.groups.find((group) => group.key === "intern")?.items.map((item) => item.key), ["chat", "tasks"]);
  assert.deepEqual(mine.groups.find((group) => group.key === "more")?.items.map((item) => item.key), ["events", "pages"]);
  assert.equal(mine.home.key, "home");
  assert.equal(mine.setup?.key, "setup");
  // Ohne eigene Einstellung: Voreinstellung ohne Schnellzugriff; die Reiter anderer Seiten stehen nicht in der Leiste.
  assert.deepEqual(applyNavPrefs(full, null).pins, []);
  assert.deepEqual(applyNavPrefs(full, null).extras, []);
  // Eine Gruppe ohne Station verschwindet; "Mehr" entsteht, wenn etwas dorthin wandert.
  const bare = applyNavPrefs(full, { hidden: ["teams", "invite", "events"], order: [] });
  assert.deepEqual(bare.groups.map((group) => group.key), ["program", "intern", "more"]);
  assert.deepEqual(bare.groups[2].items.map((item) => item.key), ["teams", "invite", "events"]);
  // Schnellzugriff: bis zu fuenf zusammen mit einzelnen Seiten, in der gewaehlten Reihenfolge, auch Reiter anderer Seiten; Heute, Einstellungen und Unbekanntes nie.
  const pinned = applyNavPrefs(full, { hidden: [], order: [], pinned: ["funding", "home", "plan", "quatsch", "teams", "chat"] });
  assert.deepEqual(pinned.pins.map((item) => item.key), ["funding", "plan", "teams", "chat"]);
  // Einzelne Seiten stehen nach den Eintraegen und teilen sich die fuenf Plaetze.
  const withPages = applyNavPrefs(full, { hidden: [], order: [], pinned: ["funding", "plan", "teams"], pinnedPages: [{ href: "/advisor/teams/x", label: "A" }, { href: "/advisor/teams/y", label: "B" }, { href: "/advisor/teams/z", label: "C" }] });
  assert.deepEqual(withPages.pinPages.map((page) => page.label), ["A", "B"]);
  assert.equal(pinned.groups.flatMap((group) => group.items).some((item) => item.key === "funding"), false);
  // Die Einstellungsseite zeigt auch Ausgeblendetes, in der gewaehlten Reihenfolge.
  assert.deepEqual(orderedGroups(full, { hidden: ["tasks"], order: ["chat", "tasks"] })[2].items.map((item) => item.key), ["chat", "tasks", "pages"]);
});

test("Seitenleiste einrichten: Seite, Onboarding-Schritt, Datenbank und Export", () => {
  const chrome = source("src/features/navigation/workspace/WorkspaceChrome.tsx");
  assert.match(chrome, /applyNavPrefs\(fullNav, navPrefs\)/);
  assert.match(chrome, /\.\.\.allStations\.map\(\(item\) => \(\{ key: `s-\$\{item\.key\}`/);
  assert.match(chrome, /href="\/advisor\/seitenleiste"/);
  assert.match(source("src/app/(product)/advisor/los-gehts/page.tsx"), /<NavSettings hasOrg orgId=\{org\.id\} orgName=\{org\.name\} prefs=\{sidebarPrefs\} back="setup" \/>/);
  assert.match(source("src/features/advisor/setup/setupModel.ts"), /"teamraum", "sidebar", "phone"/);
  const sql = source("../supabase/migrations/20270615120000_advisor_nav_pin_flow.sql");
  assert.match(sql, /'home' = any \(v_hidden\) or 'setup' = any \(v_hidden\)/);
  assert.match(sql, /cardinality\(v_pinned\) > 3/);
  assert.match(source("../supabase/migrations/20270331120000_advisor_nav_prefs.sql"), /using \(user_id = auth\.uid\(\)\)/);
  assert.match(source("src/features/account/accountExport.ts"), /table: "advisor_nav_prefs"/);
  // Die Schluessel in Code und Datenbank sind dieselben.
  for (const key of NAV_ITEM_KEYS) assert.match(sql, new RegExp(`'${key}'`), key);
  for (const locale of ["de", "en"]) {
    const nav = JSON.parse(source(`messages/${locale}/navigation.json`));
    for (const key of ["title", "text", "fixed", "hide", "show", "reset", "pin", "unpin", "pinsText", "extrasTitle"]) assert.ok(nav.settings[key], `${locale} ${key}`);
  }
});

test("Anheften: nur die eigene Person, hoechstens drei, Rueckkehr nur auf Seiten des Arbeitsbereichs", () => {
  const actions = source("src/features/navigation/workspace/navPrefsActions.ts");
  assert.match(actions, /export async function togglePinAction/);
  assert.match(actions, /total < MAX_PINS/);
  assert.match(actions, /export async function togglePagePinAction/);
  assert.match(actions, /normalizePinHref\(String\(formData\.get\("href"\)/);
  assert.match(actions, /PIN_KEYS as string\[\]\)\.includes\(key\)/);
  // Die Rueckkehradresse ist nie fremd: relativ, nicht "//", und eine Seite des Arbeitsbereichs.
  assert.match(actions, /backPath\.startsWith\("\/"\) && !backPath\.startsWith\("\/\/"\)[^\n]*isWorkspacePath\(pathOnly\)/);
  const chrome = source("src/features/navigation/workspace/WorkspaceChrome.tsx");
  assert.match(chrome, /<form action=\{togglePinAction\}/);
  assert.match(chrome, /data-nav-personal/);
  // "Nur fuer dich": farblich abgesetzt, mit dem Satz, dass es zum Konto gehoert.
  assert.match(source("messages/de/navigation.json"), /Gehört zu deinem Konto, nicht zum Programm/);
});

test("Pin am Eintrag (Entwurf mit Maria, 03.12.2026): in der Leiste beim Darueberfahren, bei Reitern als Stern am Seitentitel, nicht mehr in der Kopfzeile", () => {
  const chrome = source("src/features/navigation/workspace/WorkspaceChrome.tsx");
  // Kein Knopf mit Text mehr oben; der Pin liegt NEBEN dem Link (kein Knopf in einem Link) und ist am Touch-Geraet immer sichtbar.
  assert.doesNotMatch(chrome, /pinTarget/);
  assert.match(chrome, /group\/pin relative/);
  assert.match(chrome, /\[@media\(hover:none\)\]:opacity-100/);
  assert.match(chrome, /<PinContext\.Provider value=\{pinState\}>\{children\}/);
  // Einzelne angeheftete Seiten stehen in der Leiste und unter Mehr, mit Pin zum Loesen.
  assert.match(chrome, /nav\.pinPages\.map\(\(page\) => \(\s*<div key=\{`page-/);
  // Angeheftete Eintraege zeigen den Pin immer, ein volles Fach sperrt das Anheften.
  assert.match(chrome, /disabled=\{full\}/);
  // Jede Seite des Arbeitsbereichs hat ihren Stern am Titel: ueber die gemeinsamen Koepfe und die Seiten mit eigenem Titel.
  for (const path of ["src/features/advisor/AdvisorPageHeader.tsx", "src/features/advisor/AdvisorDetailHeader.tsx", "src/features/advisor/calendar/CalendarScreen.tsx", "src/features/advisor/TeamraumScreen.tsx", "src/app/(product)/advisor/organisation/page.tsx"]) {
    assert.match(source(path), /<PinStar/, path);
  }
  // Team-Seiten nennen sich "Team › Reiter", Organisations-Reiter "Organisation › Reiter".
  assert.match(source("src/features/advisor/ProgramTeamHeader.tsx"), /pinTitle=\{`\$\{meta\.teamName \?\? "—"\} › \$\{t\(`tabs\.\$\{active\}`\)\}`\}/);
  assert.match(source("src/app/(product)/advisor/organisation/page.tsx"), /title=\{`\$\{org\.name\} › \$\{tabLabels\[TABS\.indexOf\(tab\)\] \?\? tab\}`\}/);
  // Der Stern zeigt ohne Leiste nichts und schreibt nur ueber die Aktion der eigenen Einstellung.
  const pin = source("src/features/navigation/workspace/PinStar.tsx");
  assert.match(pin, /if \(!state\.enabled \|\| !state\.orgId\) return null;/);
  assert.match(pin, /action=\{key \? togglePinAction : togglePagePinAction\}/);
  assert.doesNotMatch(pin, /supabase|rpc\(/);
});

test("Handy (Pruefung 08.11.2026): nichts wird vom Reiter unten verdeckt, Diese Woche und Wer macht was bleiben erreichbar", () => {
  // Der Knopf "Neue Aufgabe" und das Chat-Eingabefeld liegen ueber dem Reiter unten (unter 700 Pixeln).
  assert.match(source("src/features/advisor/Teamraum.tsx"), /fixed bottom-\[calc\(4\.75rem\+env\(safe-area-inset-bottom\)\)\] right-5/);
  assert.match(source("src/app/(product)/advisor/teamraum/chat/[chatId]/page.tsx"), /h-\[calc\(100dvh-9rem\)\] w-full min-\[700px\]:h-\[calc\(100dvh-4\.5rem\)\]/);
  // Die Reiter der Station Aufgaben stehen auf jeder Breite - sonst fuehrt am Rechner nichts zu "Diese Woche" und "Wer macht was".
  const screen = source("src/features/advisor/TeamraumScreen.tsx");
  assert.match(screen, /section === "week" \|\| section === "tasks" \|\| section === "who" \? \(\s*<nav/);
  assert.doesNotMatch(screen, /xl:hidden">\s*\{TEAMRAUM_SECTIONS/);
  // Einrichtung: der Schritt steht auf dem Handy vor der Liste.
  const wizard = source("src/app/(product)/advisor/los-gehts/page.tsx");
  assert.match(wizard, /<aside className="order-2[^"]*lg:order-1">/);
  assert.match(wizard, /<section aria-labelledby="step-title" className="order-1[^"]*lg:order-2">/);
  // Die Seite "Seitenleiste anpassen" bricht auf schmalen Schirmen um statt ueber den Rand zu laufen.
  assert.match(source("src/features/navigation/workspace/NavSettings.tsx"), /flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2/);
});
