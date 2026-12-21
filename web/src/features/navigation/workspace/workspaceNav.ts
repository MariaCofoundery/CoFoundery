import { TEAMRAUM_BASE, teamraumPath, teamraumSectionOfPath } from "@/features/advisor/teamraumRoutes";
import type { OrgRights, OrgRole } from "@/features/advisor/orgRights";
import { programTeamHref, programTeamTabKeys } from "@/features/advisor/programTeamNav";

/**
 * Die Stationen des Advisor-Arbeitsbereichs (Entwurf vom 05.11.2026, freigegeben): EINE Seitenleiste fuer
 * Teamraum und Programm statt zweier getrennter Bereiche. Reine Darstellung - jede Seite prueft ihren Zugang selbst.
 *
 * Oben steht, was taeglich gebraucht wird (Heute, Aufgaben, Chat, Kalender), darunter Programm und Netzwerk,
 * unten das Seltene (Einrichten). Der Termin ist der Knoten: Kalender, Heute und Chat oeffnen dasselbe Panel.
 */

export type WorkspaceIcon =
  | "home"
  | "offer"
  | "tasks"
  | "chat"
  | "calendar"
  | "social"
  | "pages"
  | "teams"
  | "plan"
  | "report"
  | "funding"
  | "follow"
  | "content"
  | "events"
  | "setup"
  | "invite"
  | "people"
  | "connect";

export type WorkspaceItemKey =
  | "home"
  | "offer"
  | "tasks"
  | "chat"
  | "calendar"
  | "social"
  | "pages"
  | "teams"
  | "plan"
  | "report"
  | "funding"
  | "follow"
  | "content"
  | "events"
  | "setup"
  | "myProgram"
  | "invite"
  | "people"
  | "members"
  | "flow"
  | "connect";

/** Gruppen der Seitenleiste (Entwurf B, 03.12.2026): Teams, Programm, Intern, Mehr; ohne Organisation "network". */
export type WorkspaceGroupKey = "teams" | "program" | "intern" | "more" | "network";

export type WorkspaceNavItem = {
  key: WorkspaceItemKey;
  href: string;
  icon: WorkspaceIcon;
  /** Zaehler, der am Eintrag steht (ungelesene Chat-Nachrichten). */
  badge?: number;
  /**
   * Unterpunkte (seit 17.12.2026 bei fast jedem Eintrag, aufklappbar und gemerkt): Reiter und Ansichten der Seite, bei "Teams"
   * auch jedes Team mit seinen Reitern. Ohne eigene Wahl ist offen, was aktiv ist.
   */
  children?: WorkspaceNavChild[];
  match: (pathname: string, tab: string | null, view?: string | null) => boolean;
};

export type PinPage = { href: string; label: string };

/**
 * Ein Unterpunkt der Leiste. Ohne `href` ist er eine Zwischenueberschrift ("Meine Teams") oder nur zum Aufklappen da ("Weitere Teams").
 * `labelKey` wird uebersetzt (navigation.workspace.children.*), `label` steht so da (Teamnamen).
 */
export type WorkspaceNavChild = {
  key: string;
  href?: string;
  labelKey?: string;
  label?: string;
  heading?: boolean;
  /** Eine leise Zahl neben dem Namen (Anzahl der weiteren Teams). */
  count?: number;
  /** Vorlesbarer Name der Zahl ("3 neue Vorschlaege") - eine Zahl allein sagt einem Screenreader nichts. */
  countLabel?: string;
  match?: (pathname: string, tab: string | null, view?: string | null) => boolean;
  children?: WorkspaceNavChild[];
};

/** Ein Team der gewaehlten Organisation fuer die Leiste (get_org_team_nav, 20270625120000). */
export type OrgNavTeam = { programId: string; name: string | null; mine: boolean; canManage: boolean; views: string[] };

export type WorkspaceNav = {
  home: WorkspaceNavItem;
  groups: { key: WorkspaceGroupKey; items: WorkspaceNavItem[] }[];
  /** "Nur fuer dich": gehoert zum Konto, nicht zum Programm (Meine Begleitung). */
  personal: WorkspaceNavItem[];
  /** Stellen, die nur ueber den Schnellzugriff oder die Suche in der Leiste stehen (Reiter anderer Seiten). Nach den eigenen Einstellungen leer. */
  extras: WorkspaceNavItem[];
  /** Angeheftete Eintraege, in der gewaehlten Reihenfolge (zusammen mit den Seiten hoechstens fuenf). */
  pins: WorkspaceNavItem[];
  /** Angeheftete einzelne Seiten (Adresse + Name beim Anheften), nach den Eintraegen. */
  pinPages: PinPage[];
  setup: WorkspaceNavItem | null;
};

const ORG = "/advisor/organisation";
const tabHref = (tab: string) => `${ORG}?tab=${tab}`;
export const CALENDAR_PATH = "/advisor/kalender";
/** Wert von ?ansicht= fuer den Programmplan. */
export const PLAN_VIEW = "plan";

const FOLLOW_BASES = ["/advisor/begleitung", "/advisor/group", "/advisor/person", "/advisor/review", "/advisor/report", "/advisor/snapshot", "/advisor/session"];
export const isFollowPath = (pathname: string) => FOLLOW_BASES.some((base) => pathname === base || pathname.startsWith(`${base}/`));
export const isInvitePath = (pathname: string) =>
  pathname === "/advisor/einladen" || pathname === "/team-intake" || pathname.startsWith("/team-intake/") || pathname.startsWith("/advisor/intake");

// Einstellungen (frueher "Einrichten"): ohne "enroll" - das ist jetzt "Einladen" und hat einen eigenen Eintrag (03.12.2026).
const SETUP_TABS = ["flow", "page", "features", "members", "access", "profile", "settings", "success"];
const CONTENT_TABS = ["materials", "learning", "partners"];
const onOrg = (pathname: string) => pathname === ORG;

/** Welche Seiten tragen die Seitenleiste: der Advisor-Bereich, Events, Team-Runden, Postfach und Konto. */
export function isWorkspacePath(pathname: string) {
  return (
    pathname.startsWith("/advisor/") ||
    pathname === "/events" ||
    pathname.startsWith("/events/") ||
    pathname === "/team-intake" ||
    pathname.startsWith("/team-intake/") ||
    pathname === "/messages" ||
    pathname.startsWith("/messages/") ||
    pathname === "/account"
  );
}


const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);
const TEAM_TAB_MATCH: Record<string, (base: string, programId: string) => (pathname: string, tab: string | null) => boolean> = {
  overview: (base) => (p) => p === base,
  durchgang: (base) => (p) => under(p, `${base}/durchgang`),
  team_compare: (base) => (p) => ["auswertung", "teamvergleich", "klaeren"].some((sub) => under(p, `${base}/${sub}`)),
  venture_compare: (base) => (p) => under(p, `${base}/vorhaben`),
  people: (base) => (p) => under(p, `${base}/personen`) || under(p, `${base}/person`),
  setup: (base) => (p) => under(p, `${base}/setup`),
  tools: (base) => (p) => under(p, `${base}/werkzeuge`),
  work: (_base, id) => (p, tab) => p === `/advisor/programm/${id}` && tab === "ziele",
  notes: (_base, id) => (p, tab) => p === `/advisor/programm/${id}` && tab === "notizen",
};

/** Ein Team mit seinen Reitern - genau denen, die der Kopf der Teamseite zeigt (programTeamTabKeys). */
export function teamNavChild(team: OrgNavTeam): WorkspaceNavChild {
  const id = encodeURIComponent(team.programId);
  const base = `/advisor/teams/${id}`;
  return {
    key: `team:${team.programId}`,
    ...(team.name ? { label: team.name } : { labelKey: "unnamedTeam" }),
    href: base,
    match: (p) => under(p, base) || p === `/advisor/programm/${id}`,
    children: programTeamTabKeys(team.views, team.canManage).map((tabKey) => ({
      key: tabKey,
      labelKey: `teamTab.${tabKey}`,
      href: programTeamHref(team.programId, tabKey),
      match: TEAM_TAB_MATCH[tabKey](base, id),
    })),
  };
}

/** "Meine Teams" (Ansprechperson) zuerst, die anderen unter "Weitere Teams"; gibt es nur eine Sorte, stehen alle unter einer Ueberschrift. */
export function teamNavChildren(teams: OrgNavTeam[]): WorkspaceNavChild[] {
  if (teams.length === 0) return [];
  const mine = teams.filter((team) => team.mine);
  const others = teams.filter((team) => !team.mine);
  if (mine.length === 0 || others.length === 0) return [{ key: "teamsHeading", labelKey: "teamsHeading", heading: true }, ...teams.map(teamNavChild)];
  return [
    { key: "mineHeading", labelKey: "mineHeading", heading: true },
    ...mine.map(teamNavChild),
    { key: "moreTeams", labelKey: "moreTeams", count: others.length, children: others.map(teamNavChild) },
  ];
}

export function buildWorkspaceNav({
  hasOrg,
  chatUnread = 0,
  teams = [],
  connect = null,
}: {
  hasOrg: boolean;
  chatUnread?: number;
  teams?: OrgNavTeam[];
  /**
   * Connect in der Begleiter-Leiste (18.12.2026): Seit die alte Kopfleiste weg ist, steht in der Begleiter-Ansicht auf JEDER
   * Seite diese Leiste. Wer Connect hat, braucht den Bereich mit seinen Unterpunkten hier. `null`: kein Connect-Zugang.
   */
  connect?: WorkspaceNavChild[] | null;
}): WorkspaceNav {
  const home: WorkspaceNavItem = {
    key: "home",
    href: "/advisor/dashboard",
    icon: "home",
    match: (pathname) => pathname === "/advisor/dashboard" || pathname === "/advisor/los-gehts",
  };

  const follow: WorkspaceNavItem = {
    key: "follow",
    href: "/advisor/begleitung",
    icon: "follow",
    match: (pathname) => isFollowPath(pathname) || isInvitePath(pathname),
    // Ohne Organisation ist die Begleitung der Hauptpunkt und hat "Einladen" darunter; mit Organisation hat "Einladen" einen eigenen Eintrag.
    ...(hasOrg
      ? {}
      : {
          children: [
            { key: "followList", labelKey: "followList", href: "/advisor/begleitung", match: isFollowPath },
            { key: "invite", labelKey: "invite", href: "/advisor/einladen", match: isInvitePath },
          ],
        }),
  };
  // Anbieten (Etappe 2, 21.12.2026): der eigene Weg 1 angemeldet -> 2 aufgenommen -> 3 Fachperson. Nur fuer die Person selbst.
  const offer: WorkspaceNavItem = {
    key: "offer",
    href: "/advisor/anbieten",
    icon: "offer",
    match: (pathname) => pathname === "/advisor/anbieten",
  };
  const events: WorkspaceNavItem = {
    key: "events",
    href: "/events",
    icon: "events",
    match: (pathname) => pathname === "/events" || pathname.startsWith("/events/"),
  };
  const connectItems: WorkspaceNavItem[] = connect
    ? [{ key: "connect", href: "/connect", icon: "connect", match: (pathname) => pathname === "/connect" || pathname.startsWith("/connect/"), ...(connect.length > 0 ? { children: connect } : {}) }]
    : [];

  if (!hasOrg) {
    // Ohne Organisation gibt es keinen Teamraum und kein Programm: das Anlegen steht an dessen Stelle.
    const myProgram: WorkspaceNavItem = {
      key: "myProgram",
      href: ORG,
      icon: "teams",
      match: (pathname) => onOrg(pathname) || pathname.startsWith("/advisor/programm/") || pathname === "/advisor/beispiel",
    };
    return { home, groups: [{ key: "network", items: [follow, offer, myProgram, events, ...connectItems] }], personal: [], extras: [], pins: [], pinPages: [], setup: null };
  }

  const inTeamraum = (pathname: string, sections: string[]) => {
    const section = teamraumSectionOfPath(pathname);
    return section !== null && sections.includes(section);
  };
  const onTab = (...tabs: string[]) => (pathname: string, tab: string | null) => onOrg(pathname) && tab !== null && tabs.includes(tab);
  const onTeams = (pathname: string) => pathname === "/advisor/teams" || pathname.startsWith("/advisor/teams/") || pathname.startsWith("/advisor/programm/") || pathname === "/advisor/beispiel";

  // Reiter anderer Seiten, die man anheften kann (und ueber die Suche findet): im Kalender der Plan und die Vorlagen,
  // bei der Auswertung die Foerderauflagen, bei den Teams die Personenliste, bei den Einstellungen die Mitglieder.
  const extras: WorkspaceNavItem[] = [
    { key: "people", href: "/advisor/teams?ansicht=personen", icon: "people", match: (pathname, _tab, view) => pathname === "/advisor/teams" && view === "personen" },
    { key: "plan", href: `${CALENDAR_PATH}?ansicht=${PLAN_VIEW}`, icon: "plan", match: (pathname, _tab, view) => pathname === CALENDAR_PATH && view === PLAN_VIEW },
    { key: "social", href: `${teamraumPath("social")}?reiter=vorlagen`, icon: "social", match: (pathname) => inTeamraum(pathname, ["social"]) },
    { key: "funding", href: tabHref("funding"), icon: "funding", match: (pathname, tab) => (onOrg(pathname) && tab === "funding") || pathname === "/advisor/organisation/foerderung" },
    { key: "members", href: tabHref("members"), icon: "setup", match: (pathname, tab) => onOrg(pathname) && tab === "members" },
    { key: "flow", href: tabHref("flow"), icon: "setup", match: (pathname, tab) => onOrg(pathname) && tab === "flow" },
  ];

  return {
    home,
    groups: [
      {
        key: "teams",
        items: [
          // Eine Teamliste (Teams | Personen); "Teams verwalten" ist ihre Unterseite.
          {
            key: "teams",
            href: "/advisor/teams",
            icon: "teams",
            match: (pathname, tab) => (onOrg(pathname) && (tab === null || tab === "overview" || tab === "program")) || onTeams(pathname),
            children: [
              { key: "allTeams", labelKey: "allTeams", href: "/advisor/teams", match: (p, _tab, view) => p === "/advisor/teams" && !view },
              { key: "people", labelKey: "people", href: "/advisor/teams?ansicht=personen", match: (p, _tab, view) => p === "/advisor/teams" && view === "personen" },
              { key: "notes", labelKey: "notes", href: "/advisor/teams?ansicht=notizen", match: (p, _tab, view) => p === "/advisor/teams" && view === "notizen" },
              { key: "hints", labelKey: "hints", href: "/advisor/teams?ansicht=hinweise", match: (p, _tab, view) => p === "/advisor/teams" && view === "hinweise" },
              { key: "manage", labelKey: "manage", href: tabHref("program"), match: onTab("program") },
              ...teamNavChildren(teams),
            ],
          },
          { key: "invite", href: tabHref("enroll"), icon: "invite", match: (pathname, tab) => onOrg(pathname) && tab === "enroll" },
        ],
      },
      {
        key: "program",
        items: [
          // Der Kalender haelt auch den Programmplan (Ansicht "Plan") und die Posts; Vorlagen & Kampagnen sind ueber den Kalender erreichbar.
          {
            key: "calendar",
            href: CALENDAR_PATH,
            icon: "calendar",
            match: (pathname) => pathname === CALENDAR_PATH || inTeamraum(pathname, ["social"]),
            children: [
              { key: "month", labelKey: "month", href: CALENDAR_PATH, match: (p, _tab, view) => p === CALENDAR_PATH && (!view || view === "monat") },
              { key: "calWeek", labelKey: "calWeek", href: `${CALENDAR_PATH}?ansicht=woche`, match: (p, _tab, view) => p === CALENDAR_PATH && view === "woche" },
              { key: "plan", labelKey: "plan", href: `${CALENDAR_PATH}?ansicht=${PLAN_VIEW}`, match: (p, _tab, view) => p === CALENDAR_PATH && view === PLAN_VIEW },
              { key: "formats", labelKey: "formats", href: `${CALENDAR_PATH}?ansicht=formate`, match: (p, _tab, view) => p === CALENDAR_PATH && view === "formate" },
              { key: "social", labelKey: "social", href: `${teamraumPath("social")}?reiter=vorlagen`, match: (p) => inTeamraum(p, ["social"]) },
            ],
          },
          {
            key: "content",
            href: tabHref("materials"),
            icon: "content",
            match: (pathname, tab) => onOrg(pathname) && tab !== null && CONTENT_TABS.includes(tab),
            children: [
              { key: "materials", labelKey: "materials", href: tabHref("materials"), match: onTab("materials") },
              { key: "learning", labelKey: "learning", href: tabHref("learning"), match: onTab("learning") },
              { key: "partners", labelKey: "partners", href: tabHref("partners"), match: onTab("partners") },
            ],
          },
          {
            key: "report",
            href: tabHref("report"),
            icon: "report",
            match: (pathname, tab) => (onOrg(pathname) && (tab === "report" || tab === "contentReport" || tab === "funding")) || pathname === "/advisor/organisation/foerderung",
            children: [
              { key: "report", labelKey: "report", href: tabHref("report"), match: onTab("report") },
              { key: "contentReport", labelKey: "contentReport", href: tabHref("contentReport"), match: onTab("contentReport") },
              { key: "funding", labelKey: "funding", href: tabHref("funding"), match: (p, tab) => onTab("funding")(p, tab) || p === "/advisor/organisation/foerderung" },
            ],
          },
        ],
      },
      {
        key: "intern",
        items: [
          // "Diese Woche" und "Wer macht was" gehoeren zum Aufgaben-Eintrag.
          {
            key: "tasks",
            href: teamraumPath("tasks"),
            icon: "tasks",
            match: (pathname) => inTeamraum(pathname, ["tasks", "week", "who"]),
            children: [
              { key: "tasks", labelKey: "tasks", href: teamraumPath("tasks"), match: (p) => inTeamraum(p, ["tasks"]) },
              { key: "thisWeek", labelKey: "thisWeek", href: teamraumPath("week"), match: (p) => inTeamraum(p, ["week"]) },
              { key: "who", labelKey: "who", href: teamraumPath("who"), match: (p) => inTeamraum(p, ["who"]) },
            ],
          },
          { key: "chat", href: teamraumPath("chat"), icon: "chat", ...(chatUnread > 0 ? { badge: chatUnread } : {}), match: (pathname) => inTeamraum(pathname, ["chat"]) },
          { key: "pages", href: teamraumPath("pages"), icon: "pages", match: (pathname) => inTeamraum(pathname, ["pages"]) },
        ],
      },
      { key: "more", items: [events, ...connectItems] },
    ],
    // "Nur fuer dich": Meine Begleitung mit Liste und Einladen (seit 17.12.2026 auch mit Organisation aufklappbar).
    personal: [
      { ...follow, children: [
        { key: "followList", labelKey: "followList", href: "/advisor/begleitung", match: isFollowPath },
        { key: "invite", labelKey: "invite", href: "/advisor/einladen", match: isInvitePath },
      ] },
      offer,
    ],
    extras,
    pins: [],
    pinPages: [],
    setup: {
      key: "setup",
      href: tabHref("flow"),
      icon: "setup",
      match: (pathname, tab) => onOrg(pathname) && tab !== null && SETUP_TABS.includes(tab),
      children: [
        { key: "flow", labelKey: "flow", href: tabHref("flow"), match: onTab("flow") },
        { key: "page", labelKey: "page", href: tabHref("page"), match: onTab("page") },
        { key: "features", labelKey: "features", href: tabHref("features"), match: onTab("features", "success") },
        { key: "members", labelKey: "members", href: tabHref("members"), match: onTab("members", "settings") },
        { key: "access", labelKey: "access", href: tabHref("access"), match: onTab("access") },
        { key: "profile", labelKey: "profile", href: tabHref("profile"), match: onTab("profile") },
      ],
    },
  };
}

/**
 * Was die Rolle sehen darf: Die Leiste bietet nur an, was die Person oeffnen darf (Anzeige - die Datenbank prueft es).
 * Gast: Heute, Kalender und - mit dem Recht - die Auswertung. Ohne `room` fehlen Aufgaben, Chat, Seiten und
 * Vorlagen; ohne `results` die Auswertung; "Einstellungen" nur, wer etwas einrichten darf.
 */
export function limitNavByRights(nav: WorkspaceNav, role: OrgRole | undefined, rights: OrgRights | undefined, features?: string[]): WorkspaceNav {
  // Eingeschaltete Bereiche der Organisation (orgFeatures): ausgeschaltete Reiter stehen auch nicht als Unterpunkt da.
  const FEATURE_OF: Record<string, string> = { plan: "plan", formats: "plan", materials: "materials", learning: "learning", partners: "experts", funding: "funding" };
  const featureOk = (key: string) => !features || !FEATURE_OF[key] || features.includes(FEATURE_OF[key]);
  const childOk = (parent: WorkspaceItemKey, key: string) => {
    if (!featureOk(key)) return false;
    if (!rights) return true;
    if (parent === "calendar" && key === "social") return role !== "guest" && rights.room;
    if (parent === "content" && key === "partners") return rights.people;
    if (parent === "report" && key === "contentReport") return rights.results;
    if (parent === "setup" && key === "flow") return role === "owner" || rights.teams;
    return true;
  };
  const trim = (item: WorkspaceNavItem): WorkspaceNavItem => {
    if (!item.children) return item;
    const children = item.children.filter((child) => child.heading || !child.href || childOk(item.key, child.key));
    return children.some((child) => child.href) ? { ...item, children } : { ...item, children: undefined };
  };
  if (!role || !rights) {
    return { ...nav, groups: nav.groups.map((group) => ({ ...group, items: group.items.map(trim) })), personal: nav.personal.map(trim), setup: nav.setup ? trim(nav.setup) : null };
  }
  const drop = new Set<WorkspaceItemKey>();
  if (role === "guest") {
    for (const key of ["tasks", "chat", "pages", "teams", "invite", "people", "social", "funding", "members", "flow", "follow", "offer", "content", "events", "myProgram"] as WorkspaceItemKey[]) drop.add(key);
  } else {
    if (!rights.room) for (const key of ["tasks", "chat", "pages", "social"] as WorkspaceItemKey[]) drop.add(key);
  }
  if (!rights.results) drop.add("report");
  const mayConfigure = role === "owner" || rights.invite || rights.teams || rights.profile || rights.plan;
  const keep = (items: WorkspaceNavItem[]) => items.filter((item) => !drop.has(item.key)).map(trim);
  return {
    home: nav.home,
    groups: nav.groups.map((group) => ({ ...group, items: keep(group.items) })).filter((group) => group.items.length > 0),
    personal: keep(nav.personal),
    // Mitglieder und Programmablauf stehen nur, wer sie auch oeffnen darf (Einstellungen bzw. Recht "Teams einladen").
    extras: keep(nav.extras).filter((item) => (item.key !== "members" || mayConfigure) && (item.key !== "flow" || role === "owner" || rights.teams)),
    pins: keep(nav.pins),
    pinPages: nav.pinPages,
    setup: mayConfigure && role !== "guest" && nav.setup ? trim(nav.setup) : null,
  };
}

/**
 * Die eigene Seitenleiste (20270331120000, Schnellzugriff 20270613120000): Ausgeblendete Stationen verschwinden nicht,
 * sondern stehen unter "Mehr" (Auffindbarkeit); der Rest steht in der gewaehlten Reihenfolge innerhalb seiner Gruppe.
 * Bis zu drei angeheftete Stellen stehen oben als Schnellzugriff - auch Reiter anderer Seiten (Plan, Foerderauflagen ...).
 * "Heute" und "Einstellungen" bleiben immer; Gruppen ohne Station verschwinden. Reine Darstellung: Suche, Links und Adressen
 * erreichen alles.
 */
export type NavPrefs = { hidden: string[]; order: string[]; pinned?: string[]; pinnedPages?: PinPage[] };
export const FIXED_NAV_KEYS: WorkspaceItemKey[] = ["home", "setup"];
/** Der Schnellzugriff einer Organisation (20270623120000): angeheftet wird je Person UND Organisation. */
export type OrgPins = { pinned: string[]; pinnedPages: PinPage[] };
/** Was die Leiste vom Server bekommt: Ausblenden/Reihenfolge der Person und die Schnellzugriffe je Organisation (Schluessel: org id). */
export type WorkspaceNavInput = Pick<NavPrefs, "hidden" | "order"> & { orgPins?: Record<string, OrgPins> };
/**
 * Die Leiste der gewaehlten Organisation: Ausblenden und Reihenfolge der Person, dazu NUR der Schnellzugriff dieser Organisation.
 * Ohne gewaehlte Organisation gibt es keinen Schnellzugriff - nie den einer anderen.
 */
export function withOrgPins(base: Pick<NavPrefs, "hidden" | "order"> | null, pins: OrgPins | null | undefined): NavPrefs | null {
  if (!base && !pins) return null;
  return { hidden: base?.hidden ?? [], order: base?.order ?? [], pinned: pins?.pinned ?? [], pinnedPages: pins?.pinnedPages ?? [] };
}

/** Hoechstens so viele Stellen im Schnellzugriff - Eintraege und einzelne Seiten zusammen. */
export const MAX_PINS = 5;
/** Stellen, die in der Leiste stehen (ausblendbar, sortierbar). */
export const NAV_ITEM_KEYS: WorkspaceItemKey[] = ["home", "tasks", "chat", "calendar", "pages", "teams", "invite", "plan", "social", "report", "funding", "follow", "content", "events", "setup", "myProgram", "people", "members", "flow"];
/** Stellen, die man anheften kann (alles ausser Heute, Einstellungen und dem Anlegen ohne Organisation). */
export const PIN_KEYS: WorkspaceItemKey[] = NAV_ITEM_KEYS.filter((key) => key !== "home" && key !== "setup" && key !== "myProgram");
/** Reiter anderer Seiten: nur ueber den Schnellzugriff oder die Suche in der Leiste, nie als eigener Eintrag. */
export const EXTRA_KEYS: WorkspaceItemKey[] = ["people", "plan", "social", "funding", "members", "flow"];

export function applyNavPrefs(nav: WorkspaceNav, prefs: NavPrefs | null): WorkspaceNav {
  if (!prefs) return { ...nav, extras: [], pins: [], pinPages: [] };
  const rank = (key: string) => {
    const index = prefs.order.indexOf(key);
    return index === -1 ? prefs.order.length : index;
  };
  const isHidden = (item: WorkspaceNavItem) => !FIXED_NAV_KEYS.includes(item.key) && prefs.hidden.includes(item.key);
  const sorted = (items: WorkspaceNavItem[]) => items.map((item, index) => ({ item, index })).sort((a, b) => rank(a.item.key) - rank(b.item.key) || a.index - b.index).map((entry) => entry.item);
  const hiddenItems = nav.groups.flatMap((group) => group.items.filter(isHidden));
  const groups = nav.groups.map((group) => ({ ...group, items: sorted(group.items.filter((item) => !isHidden(item))) }));
  // Ausgeblendetes landet unter "Mehr" (nicht in einer eigenen Gruppe, sonst ginge es nur dort verloren).
  if (hiddenItems.length > 0) {
    const more = groups.find((group) => group.key === "more" || group.key === "network");
    if (more) more.items = [...more.items, ...hiddenItems.filter((item) => !more.items.some((existing) => existing.key === item.key))];
    else groups.push({ key: "more", items: hiddenItems });
  }
  const everything = [...nav.groups.flatMap((group) => group.items), ...nav.personal, ...nav.extras];
  const pins = (prefs.pinned ?? [])
    .flatMap((key) => {
      const item = everything.find((entry) => entry.key === key);
      return item && (PIN_KEYS as string[]).includes(item.key) ? [item] : [];
    })
    .slice(0, MAX_PINS);
  const pinPages = (prefs.pinnedPages ?? []).slice(0, Math.max(0, MAX_PINS - pins.length));
  return { home: nav.home, groups: groups.filter((group) => group.items.length > 0), personal: nav.personal, extras: [], pins, pinPages, setup: nav.setup };
}

/** Die Stationen je Gruppe in der gewaehlten Reihenfolge - auch die ausgeblendeten (fuer die Einstellungsseite). */
export function orderedGroups(nav: WorkspaceNav, prefs: NavPrefs | null) {
  const order = prefs?.order ?? [];
  const rank = (key: string) => (order.indexOf(key) === -1 ? order.length : order.indexOf(key));
  return nav.groups.map((group) => ({ key: group.key, items: group.items.map((item, index) => ({ item, index })).sort((a, b) => rank(a.item.key) - rank(b.item.key) || a.index - b.index).map((entry) => entry.item) }));
}

/** Alle Eintraege in der Reihenfolge der Leiste (mit den Reitern anderer Seiten) - fuer Suche und die Zuordnung der aktiven Seite. */
export function flattenWorkspaceNav(nav: WorkspaceNav): WorkspaceNavItem[] {
  return [nav.home, ...nav.groups.flatMap((group) => group.items), ...nav.personal, ...nav.extras, ...(nav.setup ? [nav.setup] : [])];
}

/** Die fuenf Reiter unten auf dem Handy; der Rest steht unter "Mehr". Fehlt ein Eintrag (keine Organisation), faellt er weg. */
export const MOBILE_TAB_KEYS: WorkspaceItemKey[] = ["home", "tasks", "calendar", "chat"];

/**
 * "+ Neu": etwas von ueberall anlegen. Nur Ziele, die es gibt; die Formulare oeffnen als Panel auf der Seite
 * (`neu=` im Pfad). Ohne Organisation gibt es nichts anzulegen.
 */
export const QUICK_CREATE = [
  { key: "task", href: `${TEAMRAUM_BASE}/aufgaben?new=1` },
  { key: "event", href: `${CALENDAR_PATH}?neu=termin` },
  { key: "events", href: `${CALENDAR_PATH}?neu=liste` },
  { key: "post", href: `${CALENDAR_PATH}?neu=post` },
  { key: "message", href: `${TEAMRAUM_BASE}/chat` },
] as const;
