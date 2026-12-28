import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Phase 11.7B - Teamfreigabe, Berichts-Redesign, Navigation. Die DB-Regeln
 * (Teamfreigabe 2/3/4, Neuzugang, Widerruf, Austritt, Vorhaben, Advisor-Fehler,
 * FIND, Bestand, Snapshots) pruefen die pgTAP-Tests in
 * supabase/tests/team_shares_and_leave.sql.
 */

const src = (p: string) => readFileSync(p, "utf8");
const code = (p: string) => src(p).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const json = (p: string) => JSON.parse(src(p));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? (name === "__tests__" ? [] : files(path)) : /\.(tsx?|json)$/.test(name) ? [path] : [];
  });
}

test("Migration: echte Teamfreigabe, Austritt, keine abgeleiteten gerichteten Freigaben", () => {
  const m = src("../supabase/migrations/20261119120000_team_shares_and_leave.sql");
  assert.match(m, /create table public\.team_shares\(/);
  assert.match(m, /scope text not null default 'workstyle_capability' check\(scope in\('workstyle_capability'\)\)/);
  assert.match(m, /create function public\.set_team_share\(p_team_id uuid,p_enabled boolean\)/);
  assert.match(m, /create function public\.leave_founder_team\(p_team_id uuid\)/);
  assert.match(m, /create function public\.accept_invitation_with_team_share\(p_token text,p_share boolean\)/);
  // Hybrid: keine automatisch erzeugten alignment_shares.
  assert.doesNotMatch(m, /insert into public\.alignment_shares/);
  // Advisor-Fehler: Founder-Peers umgehen die Advisor-Regel.
  assert.match(m, /public\.are_founder_peers\(assessment\.user_id, p_recipient_user_id\)/);
  // Forschung bleibt aussen vor.
  assert.doesNotMatch(m, /workstyle_research_responses/);
  // Clients schreiben nicht direkt.
  assert.match(m, /revoke all on public\.team_shares from public,anon,authenticated;\s*grant select on public\.team_shares to authenticated;/);
  assert.match(src("../supabase/tests/team_shares_and_leave.sql"), /I: founder share survives revoked grant/);
});

test("kein „Workstyle Signature“ mehr in Produktcode und Texten", () => {
  for (const file of [...files("src"), ...files("messages")])
    assert.doesNotMatch(code(file), /Workstyle Signature/, file);
});

test("Berichte: neue Überschriften, gestapelte Spuren, keine Kürzel als Kennzeichnung", () => {
  const team = code("src/features/reporting/workstyle/TeamWorkstyleReport.tsx");
  // Align-Berichte (11/2026): das Wichtigste zuerst, dann der Ueberblick (gemeinsamer Baustein), dann die Belege.
  const summary = code("src/features/reporting/workstyle/TeamWorkstyleSummary.tsx");
  const inOrder = (source: string, marks: string[], label: string) => {
    const at = marks.map((m) => source.indexOf(m));
    at.forEach((x, n) => assert.ok(x > (n ? at[n - 1] : 0), `${label} Reihenfolge ${n}: ${marks[n]}`));
  };
  inOrder(team, [
    '"Das Wichtigste für euer Gespräch"',
    "<TeamWorkstyleSummary",
    "Außerdem lohnt sich ein Gespräch über",
    "Alle Antworten im Detail",
    "<ComponentTable", // seit 30.11.2026 dieselbe Tabelle wie im Langbericht
    "Was ihr aufbauen wollt",
    "Was ihr bereits vereinbart habt",
    "Was der Bericht aussagt und was nicht",
  ], "Teambericht");
  inOrder(summary, [
    '"Alle sechs Bereiche"',
    '"Was das bedeuten kann"',
    '"Das solltet ihr vor dem Gründen klären"',
    '"Legt vor dem Gründen fest"',
    'id="ws-differ-title"',
    'id="ws-similar-title"',
], "Teamvergleich");
  assert.doesNotMatch(team, /Worüber ihr früh sprechen solltet|<ol|list-decimal/);
  assert.match(team, /\.slice\(0, 6\)/);
  for (const file of ["WorkstyleGlance.tsx", "WorkstyleSignature.tsx", "TeamWorkstyleReport.tsx", "ComponentMatrix.tsx"])
    assert.doesNotMatch(code(`src/features/reporting/workstyle/${file}`), /memberInitials|ws-token/, file);
});

test("Teamtexte: lebensnah, keine Auswertungssprache aus Phase 10", () => {
  const n = code("src/features/reporting/workstyle/narrative.ts");
  assert.doesNotMatch(n, /Teils antwortet ihr ähnlich, teils unterschiedlich|In mindestens einer Situation liegen eure Antworten auf entgegengesetzten Seiten/);
  assert.doesNotMatch(n, /In den beschriebenen Situationen|beantwortest du|Antwortmuster|eher wahrscheinlich|eher unwahrscheinlich/);
  assert.match(n, /Besonders sichtbar wird das bei der Frage, wann eine Entscheidung noch einmal geöffnet werden sollte\./);
  for (const label of ["Entscheidungen", "Ausprobieren", "Einwände", "Offene Fragen", "Erfahrung", "Arbeit steuern"])
    assert.match(n, new RegExp(`label: "${label}"`));
});

test("Teamfreigabe-UX: eine Entscheidung, Text nennt spätere Mitglieder, Widerruf mit Folgen", () => {
  const card = code("src/features/teams/TeamShareCard.tsx");
  assert.match(card, /setTeamShareAction\.bind\(null, teamId, true, returnTo\)/);
  assert.match(card, /<details/);
  assert.doesNotMatch(card, /recipient|hiddenBlocks|type="checkbox"/i);
  for (const locale of ["de", "en"]) {
    const t = json(`messages/${locale}/teams.json`).teamShare;
    assert.match(t.body, locale === "de" ? /später zu diesem Team dazukommen/ : /join this team later/);
    assert.match(t.body, locale === "de" ? /Forschungsantworten, FIND und Advisor-Zugänge/ : /Research answers, FIND and advisor access/);
    assert.match(t.revokeExplain, locale === "de" ? /nicht zurückholen/ : /cannot be taken back/);
  }
  const actions = code("src/features/teams/teamShareActions.ts");
  assert.match(actions, /rpc\("set_team_share"/);
  assert.match(actions, /rpc\("leave_founder_team"/);
  assert.doesNotMatch(actions, /from\("team_shares"\)|from\("founder_team_members"\)/);
});

test("Beitritt: ein klares Ja ohne Vorauswahl, Liste dessen, was das Team sieht, kein „nur beitreten“", () => {
  const join = code("src/app/join/JoinClient.tsx");
  assert.match(join, /accept_invitation_with_team_share/);
  assert.match(join, /acceptWithChoice\(uiState\.token, uiState\.invitationId, true\)/);
  assert.doesNotMatch(join, /acceptWithChoice\(uiState\.token, uiState\.invitationId, false\)/);
  assert.doesNotMatch(join, /defaultChecked|checked=|autoFocus|rpc\("accept_invitation",/);
  for (const locale of ["de", "en"]) {
    const c = json(`messages/${locale}/invite.json`).join.choice;
    assert.equal(c.yes, locale === "de" ? "Beitreten und mit dem Team vergleichen" : "Join and compare with the team");
    assert.equal(c.later, undefined);
    assert.deepEqual(Object.keys(c.items), ["workstyle", "capability", "strengths", "values"]);
  }
});

test("Team verlassen: nur die eigene Person, Folgen vorher, zweiter Klick", () => {
  const leave = code("src/features/teams/LeaveTeamSection.tsx");
  assert.match(leave, /leaveTeamAction\.bind\(null, teamId\)/);
  assert.match(leave, /<details/);
  assert.doesNotMatch(leave, /removeMember|p_user_id/);
  for (const key of ["access", "share", "report", "setup", "contributions", "personal"])
    assert.ok(json("messages/de/teams.json").leave.consequences[key], key);
  // Beitraege: ohne Namen sichtbar, Entfernung nur auf Anfrage und ohne Zusage.
  const contributions = json("messages/de/teams.json").leave.consequences.contributions as string;
  assert.match(contributions, /ohne deinen Namen/);
  assert.match(contributions, /hello@cofoundery\.de/);
  assert.match(contributions, /Wir prüfen deine Anfrage/);
  assert.doesNotMatch(contributions, /werden gelöscht|wird gelöscht|innerhalb von/);
});

test("Vorhaben: keine eigene ShareForm, Hinweis vor dem Absenden", () => {
  // Die v1-Antwortseite ist seit 28.12.2026 entfernt; die Beta (einzige Fassung) traegt ebenfalls keine eigene ShareForm.
  const page = code("src/app/(product)/founder-alignment/vorhaben/beta/page.tsx");
  assert.doesNotMatch(page, /ShareForm|getShareState/);
  // Der Hinweis vor dem Absenden steht in den Beta-Texten: Abgeben teilt nichts.
  assert.match(src("messages/de/ventureBeta.json"), /Abgeben teilt nichts/);
});

test("Navigation: Teamseiten ohne Brotkrume und ohne „Zum Team“, ruhige Reiter, nichts davon im Druck", () => {
  // Seit 18.12.2026 gibt es keine Krumenzeile mehr (die Kopfleiste ist entfallen); die Leisten erscheinen nicht im Druck.
  const shell = code("src/features/navigation/ProductShell.tsx");
  assert.doesNotMatch(shell, /breadcrumbLabel/);
  assert.match(code("src/features/navigation/founder/FounderChrome.tsx"), /print:hidden/);
  const nav = code("src/features/teams/FounderTeamNavigation.tsx");
  assert.doesNotMatch(nav, /bg-slate-900|#team-alignment/);
  assert.match(nav, /border-b-2/);
  // Seit 30.11.2026 Reiter je Raum (Wir / Unser Vorhaben), kein "Mehr" mehr; die Leiste scrollt am Handy waagerecht.
  assert.match(nav, /overflow-x-auto/);
  assert.doesNotMatch(nav, /<details/);
  assert.match(nav, /WIR_TABS[\s\S]*VORHABEN_TABS/);
  assert.match(nav, /ws-no-print/);
  const header = code("src/features/teams/TeamPageHeader.tsx");
  assert.match(header, /href="\/connections"/);
  assert.match(header, /ws-no-print/);
  for (const page of ["roles", "setup"]) {
    const p = code(`src/app/(product)/teams/[teamId]/${page}/page.tsx`);
    assert.match(p, /<TeamPageHeader/, page);
    assert.doesNotMatch(p, /backToTeam|backToCollaboration|Zum Team/, page);
  }
  // Seit 21.10.2026 tragen die drei Vergleichsseiten (Arbeitsweise, Venture
  // Alignment, Werte & Zielkonflikte) den Vergleichskopf: Zurueck zum Team,
  // Status und die vier Ansichten als Reiter.
  for (const page of ["workstyle", "vorhaben-beta", "zielkonflikte"]) {
    const p = code(`src/app/(product)/teams/[teamId]/${page}/page.tsx`);
    assert.match(p, /<TeamComparisonHeader/, page);
  }
  const comparison = code("src/features/teams/TeamComparisonHeader.tsx");
  assert.match(comparison, /ws-no-print/);
  // SEIT 30.11.2026 keine eigene zweite Leiste mehr: die Vergleichsseiten benutzen den gemeinsamen Teamkopf
  // (Zurueck, Uebersicht / Zusammenspiel / Founder Setup / Mehr), in dem Vorhaben und Werte & Zielkonflikte unter "Mehr" stehen.
  assert.match(comparison, /<TeamPageHeader teamId=\{teamId\} active=\{active\}/);
  assert.doesNotMatch(comparison, /tabsLabel|const tabs/);
  const navigation = code("src/features/teams/FounderTeamNavigation.tsx");
  assert.match(navigation, /vorhaben-beta[\s\S]*zielkonflikte/);
  assert.match(code("src/app/(product)/teams/[teamId]/page.tsx"), /<TeamPageHeader/);
});

// ---------------------------------------------------------------------------
// Phase 11.7B.1 - Abschlusskorrekturen
// ---------------------------------------------------------------------------

test("11.7B.1: Fähigkeiten teamgenau, Widerruf schlägt Bestand", () => {
  const m = src("../supabase/migrations/20261119130000_team_share_scope_corrections.sql");
  assert.match(m, /create function public\.get_team_capability\(p_team_id uuid,p_user_id uuid\)/);
  assert.match(m, /public\.team_share_active\(p_team_id,p_user_id\)/);
  // Die kontextfreie Freigabeleiter kennt keine Teamfreigabe mehr.
  const disclosed = m.slice(m.indexOf("create or replace function public.get_disclosed_capability"), m.indexOf("create function public.get_team_capability"));
  assert.doesNotMatch(disclosed, /team_share/);
  assert.match(m, /public\.get_team_capability\(p_team_id,member\.user_id\)/);
  // Eine getroffene Teamentscheidung ist autoritativ.
  assert.match(m, /if decision\.id is not null then return decision\.revoked_at is null; end if;/);
  assert.doesNotMatch(m, /delete from public\.alignment_shares|update public\.alignment_shares/);
  const pg = src("../supabase/tests/team_shares_and_leave.sql");
  assert.match(pg, /K: team B without share shows nothing/);
  assert.match(pg, /L: revoked team share beats complete legacy directed shares/);
});

test("11.7B.1: alle Teamseiten nutzen den gemeinsamen Teamkopf ohne alte Rückwege", () => {
  for (const page of [
    "src/app/(product)/teams/[teamId]/page.tsx",
    "src/app/(product)/teams/[teamId]/roles/page.tsx",
    "src/app/(product)/teams/[teamId]/setup/page.tsx",
    "src/app/(product)/teams/[teamId]/setup/[itemKey]/page.tsx",
    "src/app/(product)/teams/[teamId]/founder-library/page.tsx",
    "src/app/(product)/teams/[teamId]/commitment-lab/[relationshipId]/page.tsx",
  ]) {
    const p = code(page);
    assert.match(p, /<TeamPageHeader/, page);
    assert.doesNotMatch(p, /<FounderTeamNavigation|backToTeam|backToSetup|backToCollaboration|#team-alignment`\}|t\("back"\)/, page);
  }
});

test("11.7B.1: Roles-Seite nutzt die Fähigkeiten-Komponente des Teamberichts", () => {
  const page = code("src/app/(product)/teams/[teamId]/roles/page.tsx");
  assert.match(page, /<ComponentMatrix/);
  assert.doesNotMatch(page, /CapabilityTeamReadoutView|capability_disclosure/);
  for (const locale of ["de", "en"]) {
    const t = json(`messages/${locale}/capability.json`).team;
    assert.match(t.teamBasis, locale === "de" ? /für dieses Team geteilt/ : /shares with this team/);
    assert.match(t.emptyDisclosure, locale === "de" ? /Mit diesem Team teilen/ : /Share with this team/);
  }
});

test("11.7B.1: mobile Aktionen kompakt - PDF sichtbar, Rest hinter „Mehr“", () => {
  const page = code("src/app/(product)/teams/[teamId]/workstyle/page.tsx");
  assert.match(page, /className="hidden flex-wrap items-center gap-3 sm:flex"/);
  const mobile = page.slice(page.indexOf("team-actions-mobile"));
  assert.ok(mobile.indexOf("<PrintReportButton") < mobile.indexOf("<details"));
  assert.match(mobile, /t\("moreActions"\)/);
  assert.equal(json("messages/de/report.json").workstyle.moreActions, "Mehr");
});

test("Wartens-Anzeige: der eigene Teil ist sofort da, der Beitritts-Hinweis stimmt mit dem einen Ja überein", () => {
  const panel = code("src/features/reporting/workstyle/TeamReadinessPanel.tsx");
  // Eigener Bericht erreichbar, sobald die Person ein aktuelles Arbeitsprofil hat - ohne auf andere zu warten.
  assert.match(panel, /viewer\?\.has_current_workstyle/);
  assert.match(panel, /yourPart\.cta/);
  assert.match(panel, /href=\{CURRENT_WORKSTYLE_HREF\}/);
  for (const locale of ["de", "en"]) {
    const r = json(`messages/${locale}/report.json`).workstyle.readiness;
    assert.ok(r.yourPart.title && r.yourPart.body && r.yourPart.cta);
    assert.doesNotMatch(r.rule, /nothing|nichts teilt/i);
  }
});
