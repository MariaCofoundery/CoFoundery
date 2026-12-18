import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { buildWorkspaceNav, limitNavByRights, teamNavChildren, type OrgNavTeam, type WorkspaceNavChild } from "@/features/navigation/workspace/workspaceNav";
import { parseOrgNavTeams } from "@/features/navigation/workspace/orgTeamNavData";
import { rightsOf } from "@/features/advisor/orgRights";

/**
 * Begleiter-Leiste (17.12.2026, Entwurf freigegeben: "Meine Teams" zuerst, Chat ein Eintrag, Einstellungen unten aufklappbar).
 */
const source = (path: string) => readFileSync(path, "utf8");
const team = (id: string, name: string | null, mine: boolean, views: string[] = ["team_compare", "setup"], canManage = true): OrgNavTeam => ({ programId: id, name, mine, canManage, views });
const keys = (children: WorkspaceNavChild[] | undefined) => (children ?? []).map((child) => child.key);

test("Teams: Ansichten, dann Meine Teams, dann Weitere Teams (aufklappbar) - jedes Team mit den Reitern des Teamkopfs", () => {
  const nav = buildWorkspaceNav({ hasOrg: true, teams: [team("a", "Nachtschicht", true), team("b", "Bergluft", false), team("c", null, false, [], false)] });
  const teams = nav.groups.find((group) => group.key === "teams")!.items.find((item) => item.key === "teams")!;
  assert.deepEqual(keys(teams.children), ["allTeams", "people", "notes", "hints", "manage", "mineHeading", "team:a", "moreTeams"]);
  const mine = teams.children!.find((child) => child.key === "team:a")!;
  assert.equal(mine.label, "Nachtschicht");
  assert.deepEqual(keys(mine.children), ["overview", "durchgang", "team_compare", "people", "setup", "work", "notes"]);
  const more = teams.children!.find((child) => child.key === "moreTeams")!;
  assert.equal(more.count, 2);
  assert.equal(more.href, undefined, "Weitere Teams klappt nur auf");
  const unnamed = more.children!.find((child) => child.key === "team:c")!;
  assert.equal(unnamed.labelKey, "unnamedTeam");
  assert.deepEqual(keys(unnamed.children), ["overview", "notes"], "noch nicht ganz dabei: nur Uebersicht und Notizen");
  // Gibt es nur eine Sorte, stehen alle unter einer Ueberschrift.
  assert.deepEqual(keys(teamNavChildren([team("a", "A", false), team("b", "B", false)])), ["teamsHeading", "team:a", "team:b"]);
  assert.deepEqual(teamNavChildren([]), []);
  // Aktiv: ein Reiter des Teams und der Weg dahin.
  assert.ok(mine.children!.find((child) => child.key === "team_compare")!.match!("/advisor/teams/a/teamvergleich/ausfuehrlich", null));
  assert.ok(mine.children!.find((child) => child.key === "notes")!.match!("/advisor/programm/a", "notizen"));
});

test("Kalender, Inhalte, Auswertung, Aufgaben, Begleitung und Einstellungen klappen auf; Chat bleibt ein Eintrag", () => {
  const nav = buildWorkspaceNav({ hasOrg: true });
  const item = (key: string) => [...nav.groups.flatMap((group) => group.items), ...nav.personal, ...(nav.setup ? [nav.setup] : [])].find((entry) => entry.key === key)!;
  assert.deepEqual(keys(item("calendar").children), ["month", "calWeek", "plan", "formats", "social"]);
  assert.deepEqual(keys(item("content").children), ["materials", "learning", "partners"]);
  assert.deepEqual(keys(item("report").children), ["report", "contentReport", "funding"]);
  assert.deepEqual(keys(item("tasks").children), ["tasks", "thisWeek", "who"]);
  assert.deepEqual(keys(item("follow").children), ["followList", "invite"]);
  assert.deepEqual(keys(item("setup").children), ["flow", "page", "features", "members", "access", "profile"]);
  assert.equal(item("chat").children, undefined);
});

test("Rechte und eingeschaltete Bereiche: ausgeschaltetes und Verbotenes steht nicht als Unterpunkt da", () => {
  const nav = buildWorkspaceNav({ hasOrg: true });
  const limited = limitNavByRights(nav, "advisor", { ...rightsOf("advisor"), results: true, people: false, room: true }, ["materials"]);
  const item = (key: string) => limited.groups.flatMap((group) => group.items).find((entry) => entry.key === key);
  assert.deepEqual(keys(item("content")?.children), ["materials"], "Lernbereich aus, Partner ohne Recht");
  assert.deepEqual(keys(item("calendar")?.children), ["month", "calWeek", "social"], "ohne Programmplan kein Plan und keine Formate");
  assert.deepEqual(keys(item("report")?.children), ["report", "contentReport"], "Foerderauflagen aus");
  const guest = limitNavByRights(nav, "guest", rightsOf("guest"), ["plan"]);
  assert.equal(guest.groups.flatMap((group) => group.items).some((entry) => entry.key === "teams"), false);
  assert.deepEqual(keys(guest.groups.flatMap((group) => group.items).find((entry) => entry.key === "calendar")?.children), ["month", "calWeek", "plan", "formats"], "Gaeste ohne Vorlagen");
});

test("Daten: Teams je Organisation aus der Datenbank, Gaeste ohne Teams; Einbau in Leiste und Mehr", () => {
  assert.deepEqual(parseOrgNavTeams([{ program_id: "p", team_name: " Nord ", is_contact: true, can_manage: false, views: ["setup", 3] }, { team_name: "kaputt" }]), [
    { programId: "p", name: "Nord", mine: true, canManage: false, views: ["setup"] },
  ]);
  assert.match(source("src/features/navigation/workspace/orgTeamNavData.ts"), /filter\(\(org\) => org\.role !== "guest"\)/);
  const sql = source("../supabase/migrations/20270625120000_org_team_nav.sql");
  assert.match(sql, /and not p\.is_alumni/);
  assert.match(sql, /public\.is_advisor_org_owner_of\(p_org_id\)\s+or exists \(select 1 from public\.team_program_contacts/);
  const chrome = source("src/features/navigation/workspace/WorkspaceChrome.tsx");
  assert.match(chrome, /data-rail-search/);
  assert.match(chrome, /data-nav-fold-all/);
  assert.match(chrome, /childTree\(item\.children, `m:\$\{item\.key\}`, "light"\)/);
  assert.match(chrome, /sideLink\(item, false\)/, "angeheftete Eintraege ohne Unterpunkte");
  assert.match(chrome, /limitNavByRights\(buildWorkspaceNav\(\{ hasOrg, chatUnread, teams: activeTeams \?\? \[\], connect \}\), active\?\.role, active\?\.rights, active\?\.features\)/);
  for (const locale of ["de", "en"]) {
    const w = JSON.parse(source(`messages/${locale}/navigation.json`)).workspace;
    assert.ok(w.openAll && w.closeAll && w.toggle && w.children.mineHeading && w.children.moreTeams && w.children.teamTab.durchgang, locale);
  }
});
