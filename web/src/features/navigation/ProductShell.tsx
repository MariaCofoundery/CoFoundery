"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RememberLastPlace } from "@/features/navigation/RememberLastPlace";
import { useLocale, useTranslations } from "next-intl";
import { signOutAction } from "@/app/(product)/dashboard/actions";
import { clearAllInterviewDrafts } from "@/features/interviews/interviewDrafts";
import { DashboardViewSwitch } from "@/features/dashboard/DashboardViewSwitch";
import { ProductFeedbackEntry } from "@/features/feedback/ProductFeedbackEntry";
import { AnnouncementPopup } from "@/features/announcements/AnnouncementPopup";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { isProductChromePath } from "@/features/navigation/productChromePath";
import { alignRoomHref, alignRoomOfPath } from "@/features/align/alignModel";
import { ichPages, teamInView, vorhabenPages, wirPages } from "@/features/navigation/founder/alignNavTree";
import { getConnectAttentionCount, getMessagesAttentionCount } from "@/features/connect/connectPresentation";
import { LOCALE_COOKIE_NAME, SUPPORTED_LOCALES, type AppLocale } from "@/i18n/config";
import { ResearchConsentNotice } from "@/features/research/ResearchConsentNotice";
import { configureResearchConsentState, type ResearchConsentState } from "@/features/research/client";
import {
  resolveActiveView,
  workContextToStore,
  writeWorkContextCookie,
  type WorkContext,
} from "@/features/navigation/workContext";
import { TEAMRAUM_BASE, TEAMRAUM_SECTIONS, teamraumPath, teamraumSectionOfPath, type TeamraumSection } from "@/features/advisor/teamraumRoutes";
import { WorkspaceChrome } from "@/features/navigation/workspace/WorkspaceChrome";
import type { OrgNavTeam, WorkspaceNavChild, WorkspaceNavInput } from "@/features/navigation/workspace/workspaceNav";
import { FounderChrome } from "@/features/navigation/founder/FounderChrome";
import type { FounderAreaKey, FounderNavItem, FounderNavPrefs } from "@/features/navigation/founder/founderNav";
import { getIncomingRequestBadgePresentation } from "@/features/discovery/discoveryIntroTypes";
import { chooseChrome } from "@/features/navigation/chromeChoice";
import type { AdvisorOrgListEntry } from "@/features/dashboard/dashboardRoleData";

type Props = {
  children: React.ReactNode;
  hasFounder: boolean;
  hasAdvisor: boolean;
  /** Eine Organisation: ihr Name steht im Menue. Mehrere oder keine: "Organisation". */
  advisorOrgNames?: string[];
  advisorSoloOrg?: boolean;
  /** Dieselben Organisationen mit Kennung (Programm-Umschalter in der Seitenleiste) und die gewaehlte. */
  advisorOrgList?: AdvisorOrgListEntry[];
  activeOrgId?: string | null;
  /** Die eigene Seitenleiste des Advisor-Arbeitsbereichs (20270331120000), Schnellzugriff je Organisation (20270623120000). */
  advisorNavPrefs?: WorkspaceNavInput | null;
  /** Die eigene Founder-Leiste (20270402120000): ausgeblendet und Reihenfolge. */
  founderNavPrefs?: FounderNavPrefs | null;
  hasConnect: boolean;
  hasConnectAccount: boolean;
  /** Ein eigenes Team ist in einem Programm oder dazu eingeladen - nur dann steht "Programm" im Menue. */
  /** Das zuletzt benutzte Team: dorthin fuehren "Wir" und "Unser Vorhaben" in der zweiten Reihe von Align. */
  alignTeamId?: string | null;
  /** Begleiter-Leiste: je Organisation die Teams mit ihren Reitern (get_org_team_nav). */
  advisorOrgTeams?: Record<string, OrgNavTeam[]>;
  /** Die eigenen Teams (Name zum Anzeigen) - fuer die Teamauswahl unter "Wir" (seit 17.12.2026). */
  founderTeams?: { id: string; name: string | null }[];
  /** Teams, die in einem Programm sind oder dazu eingeladen - nur dann steht "Programm" unter "Wir". */
  programTeamIds?: string[];
  /** Ungelesene Nachrichten im Teamraum-Chat (alle eigenen Chats, stummgeschaltete nicht). */
  advisorChatUnread?: number;
  displayName: string | null;
  avatarId?: string | null;
  avatarImageUrl?: string | null;
  incomingOpenRequestCount: number;
  incomingConnectContactCount: number;
  /** Wie viele Vorschlaege auf eine Entscheidung warten. */
  newConnectSuggestionCount?: number;
  /** Empfehlungen, die auf die Zustimmung dieser Person warten. */
  pendingRecommendationCount?: number;
  unreadConnectMessageCount: number;
  /** Hinweise, die auf eine Antwort warten - siehe inAppNotice.ts. */
  waitingNoticeCount: number;
  researchConsentState: ResearchConsentState;
  /** Die Frage nach der Forschung wurde diesem Konto schon einmal gezeigt - dann kommt sie nicht wieder. */
  researchPromptSeen?: boolean;
  /** Nur Darstellung: ob der Menueeintrag "Admin" erscheint. Der Zugang selbst wird auf /admin serverseitig geprueft. */
  isPlatformAdmin?: boolean;
  /** Neues Feedback plus offene Meldungen - die Zahl am Menuepunkt "Admin". */
  adminAttentionCount?: number;
  /** Nur Darstellung: Moderator:in ohne Admin-Rolle - Menuepunkt "Moderation". Der Zugang wird auf der Seite geprueft. */
  isModerator?: boolean;
  /** Nur Darstellung: Tuer Fachleute offen (Tor offen oder Admin) - Menuepunkt "Unterstuetzung". Seiten pruefen selbst. */
  expertsDoorOpen?: boolean;
  /** Angebote von Made2Found (20270709120000): eigene Tuer, unabhaengig von den Fachleuten. */
  offersDoorOpen?: boolean;
  /** Zuletzt genutzter Arbeitskontext aus dem Cookie - nur Darstellung, siehe workContext.ts. */
  storedWorkContext?: WorkContext | null;
};

/**
 * Der Zaehler an einem Bereich. Zwei Sorten, weil zwei verschiedene Dinge
 * gezaehlt werden - Vorstellungsanfragen bei Find, Kontaktanfragen und
 * ungelesene Nachrichten bei Connect.
 */
type AreaBadge = { kind: "intro" | "attention" | "suggestions" | "chat"; count: number };

type NavigationItem = {
  /** Nur fuer die Founder-Leiste: welcher ihrer Bereiche das ist. */
  key?: FounderAreaKey;
  href: string;
  label: string;
  isActive: (pathname: string) => boolean;
  badge?: AreaBadge;
  /** Eine zweite, ruhigere Zahl neben der ersten - bei Connect: neue Vorschlaege. */
  extraBadge?: AreaBadge;
  /**
   * Seiten INNERHALB dieses Bereichs.
   *
   * Sie stehen in einer zweiten Reihe und nur dann, wenn man in dem Bereich
   * ist - nicht neben den Bereichen. Genau dieses Mischen hatte die Leiste
   * vorher unlesbar gemacht: fuenf Eintraege, die drei verschiedene Sorten
   * waren. Eine eigene Ebene loest das, ohne die Seiten zu verstecken.
   */
  subItems?: {
    href: string;
    label: string;
    isActive: (pathname: string) => boolean;
    /**
     * Eine Zahl neben dem Namen — wenn dort etwas wartet.
     *
     * NICHT ROT, sondern das Lila aus dem Logo. Rot ist fuer das reserviert,
     * wo ein Mensch auf eine Antwort wartet: eine Anfrage, eine Nachricht. Ein
     * Vorschlag wartet nicht, und eine rote Zahl, die auch fuer Unwichtiges
     * leuchtet, verliert ihre Bedeutung fuer das Wichtige.
     */
    count?: { value: number; label: string };
    /** Fester Schluessel fuer den gemerkten Auf/Zu-Zustand in der Founder-Leiste. */
    key?: string;
    /** Dritte Ebene (seit 17.12.2026): die Seiten eines Raums. Nur die Founder-Leiste zeigt sie. */
    children?: { key: string; href: string; label: string; isActive: (pathname: string) => boolean }[];
    /** Auswahl des Teams bei "Wir", wenn es mehrere gibt. */
    teamPicker?: { teams: { id: string; name: string }[]; currentId: string };
  }[];
};

const TEAMRAUM_LABEL: Record<TeamraumSection, "teamraumWeek" | "teamraumTasks" | "teamraumChat" | "teamraumSocial" | "teamraumPages" | "teamraumWho"> = {
  week: "teamraumWeek",
  tasks: "teamraumTasks",
  chat: "teamraumChat",
  social: "teamraumSocial",
  pages: "teamraumPages",
  who: "teamraumWho",
};

type NavigationOverride = {
  matchingHref?: string;
  feedbackInvitationId?: string | null;
  activeView?: "founder" | "advisor";
  contextLabel?: string | null;
} | null;

const ProductNavigationOverrideContext = createContext<
  ((override: NavigationOverride) => void) | null
>(null);


/** Fuer alles, was kein Bereich ist - Profil, Feedback, Konto. */
/** "Mein Profil": die Lese-Ansicht und alle Bearbeitungsschritte gehoeren zu einem Menuepunkt. */
function isProfilePath(pathname: string) {
  return pathname.startsWith("/me/profile") || pathname === "/profile" || pathname.startsWith("/profile/");
}


/**
 * Eine Zeile im aufklappbaren Menue.
 *
 * min-h-11 sind 44 Pixel - die Groesse, unter der ein Ziel mit dem Daumen
 * nicht mehr zuverlaessig zu treffen ist.
 */
const MOBILE_MENU_ROW_CLASS =
  "flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900";

function MobileMenuLink({
  href,
  active,
  onNavigate,
  badge,
  indented = false,
  children,
}: {
  href: string;
  active: boolean;
  onNavigate: () => void;
  badge?: React.ReactNode;
  indented?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      // Der aktive Zustand ist hier ruhiger als die Pillen am Rechner: Eine
      // gefuellte Zeile ueber die ganze Breite waere ein Farbband, und zu
      // praesent war genau die Beschwerde.
      className={`${MOBILE_MENU_ROW_CLASS} ${indented ? "ml-4" : ""} ${
        active ? "bg-slate-100 font-semibold text-slate-900" : ""
      }`}
    >
      <span className="min-w-0 truncate">{children}</span>
      {badge}
    </Link>
  );
}



function ConnectAttentionBadge({ count, label }: { count: number; label: string }) {
  if (count < 1) return null;
  return <span aria-label={label} title={label} className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[.68rem] font-bold leading-none text-white">{Math.min(count, 99)}</span>;
}


/**
 * Das rosa Herz fuer Admins: Im Admin-Bereich wartet etwas (neues Feedback,
 * offene Meldungen). Es sitzt am Bild oben rechts und zaehlt nicht mit - es sagt
 * nur "schau mal nach". Fuer alle anderen gibt es es nicht.
 */
function AdminHeart({ count, label, className = "" }: { count: number; label: string; className?: string }) {
  if (count < 1) return null;
  return (
    <span role="img" aria-label={label} title={label} className={`inline-flex ${className}`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4 drop-shadow-[0_0_0_#fff]" aria-hidden="true">
        <path
          d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.7 5 6 5c1.9 0 3.3 1 4.1 2.3L12 9.6l1.9-2.3C14.7 6 16.1 5 18 5c3.3 0 5.1 3.4 3.6 6.8C19.5 16.4 12 21 12 21z"
          fill="#ec4899"
          stroke="#ffffff"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function normalizeDisplayName(value: string | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function writeLocaleCookie(locale: AppLocale) {
  document.cookie = [
    `${LOCALE_COOKIE_NAME}=${encodeURIComponent(locale)}`,
    "path=/",
    "max-age=31536000",
    "samesite=lax",
  ].join("; ");
}

export function ProductShell({
  children,
  hasFounder,
  hasAdvisor,
  advisorOrgNames = [],
  advisorSoloOrg = false,
  advisorOrgList = [],
  activeOrgId = null,
  advisorNavPrefs = null,
  founderNavPrefs = null,
  hasConnect,
  hasConnectAccount,
  alignTeamId = null,
  founderTeams = [],
  advisorOrgTeams = {},
  programTeamIds = [],
  advisorChatUnread = 0,
  displayName,
  avatarId = null,
  avatarImageUrl = null,
  incomingOpenRequestCount,
  incomingConnectContactCount,
  newConnectSuggestionCount = 0,
  pendingRecommendationCount = 0,
  unreadConnectMessageCount,
  waitingNoticeCount,
  researchConsentState: initialResearchConsentState,
  researchPromptSeen = true,
  isPlatformAdmin = false,
  adminAttentionCount = 0,
  isModerator = false,
  expertsDoorOpen = false,
  offersDoorOpen = false,
  storedWorkContext: initialStoredWorkContext = null,
}: Props) {
  const pathname = usePathname();
  const t = useTranslations("navigation");
  const tConnect = useTranslations("connect");
  const [navigationOverride, setNavigationOverride] = useState<NavigationOverride>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [researchConsentState, setResearchConsentState] = useState(initialResearchConsentState);
  const [researchPromptClosed, setResearchPromptClosed] = useState(false);
  // Als Zustand und nicht nur als Prop: Das Root-Layout rendert bei einem
  // Seitenwechsel im Browser nicht neu, die Prop waere danach veraltet.
  const [storedWorkContext, setStoredWorkContext] = useState<WorkContext | null>(initialStoredWorkContext);

  // "Zuletzt in diesem Kontext gearbeitet": Eindeutige Founder- oder
  // Advisor-Seiten merken sich den Kontext, gemeinsame Seiten lesen ihn nur.
  // Nur bei Doppelrolle - workContextToStore liefert sonst nichts.
  // NUR IM SPEICHER DIESES TABS. Ein Cookie entsteht erst, wenn jemand den
  // Kontext ausdruecklich umschaltet (chooseWorkContext) - nicht beim blossen
  // Oeffnen einer Seite.
  useEffect(() => {
    const next = workContextToStore({ pathname, hasFounder, hasAdvisor });
    if (next && next !== storedWorkContext) setStoredWorkContext(next);
  }, [pathname, hasFounder, hasAdvisor, storedWorkContext]);

  function chooseWorkContext(next: WorkContext) {
    if (!(hasFounder && hasAdvisor)) return;
    writeWorkContextCookie(next);
    setStoredWorkContext(next);
  }

  // Nach jedem Wechsel des Ortes zu. Ohne das bleibt das Menue nach einem
  // Antippen offen stehen und verdeckt die Seite, auf der man gerade
  // angekommen ist - der haeufigste Fehler bei aufklappbaren Menues.
  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);
  configureResearchConsentState(researchConsentState);
  const showResearchNotice = hasFounder && researchConsentState === "undecided" && !researchPromptSeen && !researchPromptClosed;
  const resolvedFeedbackInvitationId = navigationOverride?.feedbackInvitationId ?? null;
  // Reine Darstellung: welcher Baum steht und wohin "Start" fuehrt. Zugang
  // entscheidet jede Seite selbst.
  const resolvedActiveView = resolveActiveView({
    pathname,
    override: navigationOverride?.activeView ?? null,
    hasFounder,
    hasAdvisor,
    stored: storedWorkContext,
  });
  const isConnectOnly = hasConnect && !hasFounder && !hasAdvisor;
  const isSuspendedConnectOnly = hasConnectAccount && !hasConnect && !hasFounder && !hasAdvisor;
  const dashboardHref = isConnectOnly
    ? "/connect"
    : isSuspendedConnectOnly
      ? "/account"
      : resolvedActiveView === "advisor"
        ? "/advisor/dashboard"
        : "/dashboard";
  const connectAttentionCount = getConnectAttentionCount(incomingConnectContactCount, unreadConnectMessageCount);
  // Am Postfach zaehlen ungelesene Nachrichten und wartende Hinweise
  // zusammen: Beide fuehren dorthin, und zwei Punkte waeren zwei Fragen an
  // denselben Ort.
  const messagesAttentionCount = getMessagesAttentionCount(unreadConnectMessageCount, waitingNoticeCount);
  // Die Leiste traegt Bereiche - Orte, in denen man eine Weile arbeitet.
  // Seit dem 20.09.2026 ist diese Liste die EINZIGE Quelle fuer die Bereiche:
  // Die Pillen ab 1280 Pixel und das aufklappbare Menue darunter lesen
  // dieselben Eintraege.
  //
  // ---------------------------------------------------------------------
  // KEIN GLOBALES ALIGN MEHR (Phase 9.4A)
  // ---------------------------------------------------------------------
  //
  // "Align" markierte Dashboard, eigenes Profil und Teams zugleich - ein
  // Sammelbegriff statt eines Ortes. Die Funktionen bleiben, sie stehen jetzt
  // dort, wo sie hingehoeren: das eigene Bild unter Profil, Team Alignment im
  // Team, Advisor-Reviews im Advisor-Kontext. Keine Route hat sich bewegt.
  const isFounderView = resolvedActiveView === "founder";
  // ---------------------------------------------------------------------
  // ALIGN IST WIEDER EIN BEREICH (UX-Neuordnung, Oktober 2026)
  // ---------------------------------------------------------------------
  //
  // Phase 9.4A hatte „Align" als Sammelbegriff abgeschafft, weil es Dashboard,
  // Profil und Teams zugleich markierte. Die Produktentscheidung vom
  // 19.10.2026 ist eine andere Aufteilung: Es gibt DREI Produktbereiche -
  // Align, Find, Connect - und davor „Start" als Uebersicht ueber alle drei.
  // Align traegt in seiner zweiten Reihe den Weg des Alignments:
  //
  //   Fragebögen  ->  Profil  ->  Team  ->  Library
  //
  // Die Seiten selbst haben sich nicht bewegt; nur die Leiste fasst sie
  // zusammen. Wer „Wie du arbeitest" oder „So willst du gründen" sucht, findet
  // sie unter Fragebögen; die Ergebnisse stehen im Profil, der Vergleich im Team.
  const isProfileArea = (currentPathname: string) =>
    currentPathname.startsWith("/me/") ||
    currentPathname === "/profile" ||
    currentPathname.startsWith("/profile/");
  const isQuestionnairesArea = (currentPathname: string) =>
    currentPathname === "/fragebogen" ||
    currentPathname.startsWith("/fragebogen/") ||
    currentPathname.startsWith("/research/workstyle-pretest") ||
    currentPathname.startsWith("/founder-alignment/profil") ||
    currentPathname.startsWith("/founder-alignment/pilot") ||
    currentPathname.startsWith("/founder-alignment/versionen") ||
    // „Was du aufbauen willst" ist die eigene Sicht EINER Person auf ein
    // Vorhaben - jede beantwortet es fuer sich. Der Vergleich bleibt im Team.
    currentPathname.startsWith("/founder-alignment/vorhaben");
  const isTeamsArea = (currentPathname: string) =>
    currentPathname === "/connections" ||
    currentPathname.startsWith("/teams/") ||
    currentPathname === "/invite/new" ||
    currentPathname.startsWith("/report/") ||
    // Vorhaben, Vergleich und fruehere Workbookstaende sind Teamkontext.
    (currentPathname.startsWith("/founder-alignment") && !isQuestionnairesArea(currentPathname));
  const isProgramArea = (currentPathname: string) => currentPathname === "/programm" || currentPathname.startsWith("/programm/");
  const isLibraryArea = (currentPathname: string) => currentPathname.startsWith("/founder-library");

  const navTeamId = teamInView(pathname, alignTeamId, founderTeams.map((team) => team.id));
  const founderItems: NavigationItem[] = isConnectOnly || !isFounderView ? [] : [
    {
      key: "home",
      href: "/dashboard",
      label: t("areaStart"),
      isActive: (currentPathname) => currentPathname === "/dashboard",
    },
    {
      key: "align",
      // Align hat eine eigene Uebersicht (Entwurf vom 12.11.2026): Ich, Wir, Unser Vorhaben.
      href: hasFounder ? "/align" : "/connections",
      label: t("areaAlign"),
      isActive: (currentPathname) =>
        currentPathname === "/align" ||
        isQuestionnairesArea(currentPathname) ||
        isProfileArea(currentPathname) ||
        isTeamsArea(currentPathname) ||
        isLibraryArea(currentPathname) ||
        isProgramArea(currentPathname),
      // DREI RAEUME, EIN WEG: erst das eigene Bild, dann das Team, dann das gemeinsame Vorhaben.
      // Das Programm liegt im Raum "Wir" (die Uebersicht verlinkt es dort); die Fragebögen erreicht man
      // ueber das Profil, die Library ueber Teamseite und Founder Setup.
      // Seit 17.12.2026 (Variante A): Ich, Wir und Unser Vorhaben tragen ihre Seiten als dritte Ebene. Das Team folgt der Seite,
      // auf der man ist (/teams/<id>), sonst dem zuletzt benutzten.
      subItems: hasFounder
        ? [
            {
              href: "/align",
              label: t("alignOverview"),
              isActive: (currentPathname: string) => alignRoomOfPath(currentPathname) === "overview",
            },
            {
              key: "ich",
              href: alignRoomHref("ich", navTeamId),
              label: t("alignMe"),
              isActive: (currentPathname: string) => alignRoomOfPath(currentPathname) === "ich",
              children: ichPages().map((page) => ({ ...page, label: t(`alignPages.ich.${page.key}`) })),
            },
            {
              key: "wir",
              href: alignRoomHref("wir", navTeamId),
              label: t("alignWe"),
              isActive: (currentPathname: string) => currentPathname !== "/invite/new" && alignRoomOfPath(currentPathname) === "wir",
              ...(navTeamId
                ? {
                    children: wirPages(navTeamId, programTeamIds.includes(navTeamId)).map((page) => ({ ...page, label: t(`alignPages.wir.${page.key}`) })),
                    ...(founderTeams.length > 1
                      ? { teamPicker: { teams: founderTeams.map((team, index) => ({ id: team.id, name: team.name ?? t("alignTeamUnnamed", { number: index + 1 }) })), currentId: navTeamId } }
                      : {}),
                  }
                : {}),
            },
            {
              key: "vorhaben",
              href: alignRoomHref("vorhaben", navTeamId),
              label: t("alignVenture"),
              isActive: (currentPathname: string) => alignRoomOfPath(currentPathname) === "vorhaben",
              ...(navTeamId ? { children: vorhabenPages(navTeamId).map((page) => ({ ...page, label: t(`alignPages.vorhaben.${page.key}`) })) } : {}),
            },
            // Einladen ist von ueberall zu finden (17.12.2026, Befund von Maria: sie hat lange gesucht). Ins zuletzt benutzte Team,
            // sonst entsteht beim Einladen ein neues.
            {
              href: navTeamId ? `/invite/new?team=${encodeURIComponent(navTeamId)}` : "/invite/new",
              label: t("alignInvite"),
              isActive: (currentPathname: string) => currentPathname === "/invite/new",
            },
          ]
        : [
            // Das Team gilt auch ohne Founder-Rolle - sonst waere die zweite Reihe leer.
            {
              href: "/connections",
              label: t("alignTeam"),
              isActive: (currentPathname: string) =>
                isTeamsArea(currentPathname) || isLibraryArea(currentPathname) || isProgramArea(currentPathname),
            },
          ],
    },
  ];

  // Der Advisor-Baum: nur bestehende Ziele. Vorher stand hier nur ein Eintrag
  // zum Advisor-Dashboard; Personen, Reviews und Intake erreichte man nur ueber
  // Anker dort, und auf den Unterseiten zeigte die Leiste keinen Ort.
  const advisorOrgLabel =
    advisorOrgNames.length === 0 || (advisorSoloOrg && advisorOrgNames.length === 1)
      ? t("advisorMyProgram")
      : advisorOrgNames.length === 1
      ? advisorOrgNames[0].length > 16
        ? `${advisorOrgNames[0].slice(0, 15).trimEnd()}…`
        : advisorOrgNames[0]
      : t("advisorOrg");
  const isAdvisorFollowArea = (currentPathname: string) =>
    ["/advisor/begleitung", "/advisor/group", "/advisor/person", "/advisor/review", "/advisor/report", "/advisor/snapshot", "/advisor/session"].some(
      (base) => currentPathname === base || currentPathname.startsWith(`${base}/`),
    );
  // Person, Team und Team-Runde (frueher „Intake") an einem Ort.
  const isAdvisorInviteArea = (currentPathname: string) =>
    currentPathname === "/advisor/einladen" ||
    currentPathname === "/team-intake" ||
    currentPathname.startsWith("/team-intake/") ||
    currentPathname.startsWith("/advisor/intake");
  const advisorItems: NavigationItem[] = isConnectOnly || isFounderView || !hasAdvisor ? [] : [
    {
      href: "/advisor/dashboard",
      label: t("areaStart"),
      isActive: (currentPathname) => currentPathname === "/advisor/dashboard" || currentPathname === "/advisor/los-gehts",
    },
    {
      // Alles, was man begleitet: Teams, Personen, Gruppenauswertungen - und
      // die Seiten dazu (Person, Review, Report, Snapshot, Sitzung).
      //
      // EINLADEN STEHT SEIT DEM 05.11.2026 HIER (Wunsch Maria): Eine Einladung ist
      // der Anfang einer Begleitung, kein eigener Ort. Sie hat in der zweiten Reihe
      // ihren Platz behalten - Person, Team-Runde und Team ins Programm an einem Ort.
      href: "/advisor/begleitung",
      label: t("advisorFollow"),
      isActive: (currentPathname) => isAdvisorFollowArea(currentPathname) || isAdvisorInviteArea(currentPathname),
      subItems: [
        { href: "/advisor/begleitung", label: t("advisorFollowList"), isActive: isAdvisorFollowArea },
        { href: "/advisor/einladen", label: t("advisorInvite"), isActive: isAdvisorInviteArea },
      ],
    },
    // DIE TEAMS IM PROGRAMM (Accelerator-Programm, 01.12.2026): ein eigener Bereich - was die Teams erledigt haben, ihre Ergebnisse und
    // Werkzeuge, nur lesend. Nur wer in einer Organisation ist, hat ihn; welche Teams er zeigt, entscheidet die Datenbank (Leitung alle, Coaches ihre).
    ...(advisorOrgNames.length > 0
      ? [
          {
            href: "/advisor/teams",
            label: t("advisorTeams"),
            isActive: (currentPathname: string) => currentPathname === "/advisor/teams" || currentPathname.startsWith("/advisor/teams/"),
          },
        ]
      : []),
    {
      href: "/advisor/organisation",
      label: advisorOrgLabel,
      // Die Seiten eines Teams im Programm erreicht man ueber die Organisation.
      isActive: (currentPathname) =>
        currentPathname === "/advisor/organisation" ||
        currentPathname.startsWith("/advisor/organisation/") ||
        currentPathname.startsWith("/advisor/programm/") ||
        currentPathname === "/advisor/beispiel",
    },
    // ---------------------------------------------------------------------
    // DER TEAMRAUM IST EIN EIGENER BEREICH (05.11.2026)
    // ---------------------------------------------------------------------
    //
    // Vorher eine Reitergruppe der Organisation, drei Klicks tief unter einem
    // grossen Kopf. Maria: "ein eigener Arbeitsraum" - dort arbeitet das Team
    // der Organisation jeden Tag, das ist etwas anderes als die Teams im
    // Programm zu betreuen. Nur wer in einer Organisation ist, hat einen.
    ...(advisorOrgNames.length > 0
      ? [
          {
            href: TEAMRAUM_BASE,
            label: t("advisorTeamraum"),
            badge: advisorChatUnread > 0 ? ({ kind: "chat", count: advisorChatUnread } as const) : undefined,
            isActive: (currentPathname: string) => teamraumSectionOfPath(currentPathname) !== null,
            subItems: TEAMRAUM_SECTIONS.map((section) => ({
              href: teamraumPath(section),
              label: t(TEAMRAUM_LABEL[section]),
              isActive: (currentPathname: string) => teamraumSectionOfPath(currentPathname) === section,
              ...(section === "chat" && advisorChatUnread > 0
                ? { count: { value: advisorChatUnread, label: t("teamraumChatCount", { count: advisorChatUnread }) } }
                : {}),
            })),
          },
        ]
      : []),
  ];

  const findItem: NavigationItem = {
    key: "find",
    href: "/discovery",
    label: t("areaFind"),
    isActive: (currentPathname) => currentPathname.startsWith("/discovery"),
    badge: { kind: "intro", count: incomingOpenRequestCount },
    // ---------------------------------------------------------------------
    // EINE REGEL FUER ALLE DREI BEREICHE
    // ---------------------------------------------------------------------
    //
    // GEWUENSCHT AM 30.09.2026: "Wenn das Menue tatsaechlich einheitlich ist,
    // so wie wir das bei Align gemacht haben, fuer diese anderen beiden
    // Bereiche auch, dann ist das ordentlicher."
    //
    // Die Regel, nach der sich entscheidet, was hier steht und was auf der
    // Seite bleibt:
    //
    //   HIER stehen ZIELE - Orte, an die man geht: das Eigene und das
    //   Aufgehobene. Sie sind von ueberall erreichbar, tragen die Krume und
    //   sagen damit, wo man ist.
    //
    //   AUF DER SEITE bleiben AUSSCHNITTE - welchen Teil derselben Sache man
    //   gerade ansieht. "Fuer dich" und "Suchen & filtern" sind zwei Blicke
    //   auf dieselben Profile, nicht zwei Orte.
    //
    // Vorher war es umgekehrt verteilt: ALIGN hatte seine Ziele hier, FIND
    // und Connect je eine eigene Reihe auf der Seite - drei Bereiche, zwei
    // Muster, und auf den Unterseiten fehlte die Reihe teilweise ganz.
    subItems: [
      {
        href: "/discovery",
        label: t("findDiscover"),
        isActive: (currentPathname: string) =>
          currentPathname === "/discovery" ||
          currentPathname.startsWith("/discovery/saved") ||
          /^\/discovery\/(?!intros|profile|suche|searches)[^/]+/.test(currentPathname),
      },
      {
        href: "/discovery/intros",
        label: t("findIntros"),
        isActive: (currentPathname: string) => currentPathname.startsWith("/discovery/intros"),
        ...(incomingOpenRequestCount > 0
          ? { count: { value: incomingOpenRequestCount, label: t("findIntroCount", { count: incomingOpenRequestCount }) } }
          : {}),
      },
      {
        href: "/discovery/profile",
        label: t("findMyProfile"),
        isActive: (currentPathname: string) =>
          currentPathname.startsWith("/discovery/profile") ||
          currentPathname.startsWith("/discovery/suche") ||
          currentPathname.startsWith("/discovery/searches"),
      },
    ],
  };

  const connectItem: NavigationItem = {
    key: "connect",
    href: "/connect",
    label: t("areaConnect"),
    isActive: (currentPathname) => currentPathname.startsWith("/connect"),
    badge: { kind: "attention", count: connectAttentionCount },
    extraBadge: { kind: "suggestions", count: newConnectSuggestionCount },
    // Eine einzige Leiste: die vier Arten zu entdecken, dann Kontakte und
    // Mein Connect. Es gibt keine zweite Reiterreihe auf den Seiten mehr -
    // vorher stand "Probleme" zweimal da, und "Entdecken" fuehrte auf dieselbe
    // Seite wie "Connect" darueber.
    subItems: [
      {
        href: "/connect",
        label: tConnect("tabs.listings"),
        isActive: (path: string) => path === "/connect" || /^\/connect\/(listings|suggestions)(\/|$)/.test(path),
        // Neue Vorschlaege: lila Zahl. Sie verschwindet, wenn die Liste geoeffnet wurde.
        ...(newConnectSuggestionCount > 0 ? { count: { value: newConnectSuggestionCount, label: tConnect("mine.suggestionCount", { count: newConnectSuggestionCount }) } } : {}),
      },
      { href: "/connect/people", label: tConnect("tabs.people"), isActive: (path: string) => /^\/connect\/people(?:\/|$)/.test(path) },
      // Die Arbeitsraeume gehoeren seit 05.11.2026 zum Bereich "Probleme".
      { href: "/connect/problems", label: tConnect("tabs.problems"), isActive: (path: string) => /^\/connect\/(problems|workspaces)(?:\/|$)/.test(path) },
      { href: "/connect/ventures", label: tConnect("tabs.ventures"), isActive: (path: string) => path.startsWith("/connect/ventures") && !path.startsWith("/connect/ventures/mine") },
      {
        href: "/connect/empfehlungen",
        label: tConnect("tabs.recommendations"),
        isActive: (path: string) => path.startsWith("/connect/empfehlungen"),
        // Eine Person soll erfahren, dass jemand sie empfehlen will - ohne Zahl wuerde es niemand finden.
        ...(pendingRecommendationCount > 0 ? { count: { value: pendingRecommendationCount, label: tConnect("recommendations.pendingCount", { count: pendingRecommendationCount }) } } : {}),
      },
      {
        href: "/connect/contacts",
        label: t("connectContacts"),
        isActive: (path: string) => path.startsWith("/connect/contacts") || path.startsWith("/connect/messages"),
        ...(connectAttentionCount > 0 ? { count: { value: connectAttentionCount, label: t("connectAttentionBadge", { count: connectAttentionCount }) } } : {}),
      },
      { href: "/connect/my", label: t("connectMine"), isActive: (path: string) => ["/connect/my", "/connect/profile", "/connect/searches", "/connect/ventures/mine"].some((prefix) => path.startsWith(prefix)) },
    ],
  };

  // Events (20270323120000): Programm-Termine und das Startup-Oekosystem - fuer Gruendende und Advisor gleich,
  // deshalb ein eigener Bereich am Ende. Nicht fuer reine Connect-Konten.
  const eventsItem: NavigationItem = {
    key: "events",
    href: "/events",
    label: t("areaEvents"),
    isActive: (currentPathname) => currentPathname === "/events" || currentPathname.startsWith("/events/"),
  };
  // Tuer Fachleute (Etappe 2, Schritt 4): "Unterstuetzung" mit der Frage, allen Fachleuten, den eigenen Anfragen und dem
  // Netzwerk. Erst sichtbar, wenn das Tor offen ist (Admins frueher). Nur in der Founder-Sicht.
  // Etappe C: Die Workshops von Made2Found haben eine eigene Tuer. Der Bereich erscheint, wenn eine der beiden offen ist,
  // und zeigt nur, was offen ist.
  const supportItem: NavigationItem = {
    key: "support",
    href: expertsDoorOpen ? "/unterstuetzung" : "/unterstuetzung/angebote",
    label: t("areaSupport"),
    isActive: (currentPathname) => currentPathname === "/unterstuetzung" || currentPathname.startsWith("/unterstuetzung/") || currentPathname.startsWith("/fachleute/"),
    subItems: [
      ...(expertsDoorOpen
        ? [
            { href: "/unterstuetzung", label: t("supportAsk"), isActive: (path: string) => path === "/unterstuetzung" },
            { href: "/unterstuetzung/fachleute", label: t("supportExperts"), isActive: (path: string) => path.startsWith("/unterstuetzung/fachleute") || path.startsWith("/fachleute/") },
          ]
        : []),
      ...(offersDoorOpen ? [{ href: "/unterstuetzung/angebote", label: t("supportOffers"), isActive: (path: string) => path.startsWith("/unterstuetzung/angebote") }] : []),
      { href: "/unterstuetzung/anfragen", label: t("supportRequests"), isActive: (path: string) => path.startsWith("/unterstuetzung/anfragen") },
    ],
  };
  const navigationItems: NavigationItem[] = [
    ...founderItems,
    ...advisorItems,
    ...(isFounderView && hasFounder ? [findItem] : []),
    ...(hasConnect ? [connectItem] : []),
    ...(isFounderView && !isConnectOnly && (expertsDoorOpen || offersDoorOpen) ? [supportItem] : []),
    ...((hasFounder || hasAdvisor) && !isConnectOnly ? [eventsItem] : []),
  ];
  if (!isProductChromePath(pathname)) {
    return <>{children}</>;
  }

  // Die Werkzeuge rechts oben und unter "Mehr" - fuer beide Seitenleisten (Advisor und Founder) dieselben.
  const chromeSlots = {
            profile: (
              <ProfileMenu
                displayName={displayName}
                avatarId={avatarId}
                avatarImageUrl={avatarImageUrl}
                accountOnly={isSuspendedConnectOnly}
                isPlatformAdmin={isPlatformAdmin}
                adminAttentionCount={adminAttentionCount}
                isModerator={isModerator}
                showName={false}
              />
            ),
            language: <LanguageSwitcher compact />,
            viewSwitch: <DashboardViewSwitch activeView={resolvedActiveView} hasFounder={hasFounder} hasAdvisor={hasAdvisor} onSelect={chooseWorkContext} compact />,
            feedback: (
              <ProductFeedbackEntry
                source="nav"
                invitationId={resolvedFeedbackInvitationId}
                variant="nav"
                triggerClassName="shrink-0 whitespace-nowrap rounded-full border border-violet-300 px-3 py-1.5 text-[13px] font-semibold text-violet-700 transition hover:bg-violet-50"
              />
            ),
            moreExtras: (
              <>
                <div className="flex min-h-11 items-center gap-3 px-3 py-2">
                  <ProfileAvatar
                    displayName={normalizeDisplayName(displayName) || t("profileFallback")}
                    avatarId={avatarId}
                    imageUrl={avatarImageUrl}
                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                    fallbackClassName="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700"
                  />
                  <span className="min-w-0 truncate text-sm font-semibold text-slate-900">{normalizeDisplayName(displayName) || t("profileFallback")}</span>
                </div>
                <MobileMenuLink
                  href="/messages"
                  active={pathname.startsWith("/messages")}
                  onNavigate={closeMenu}
                  badge={<ConnectAttentionBadge count={messagesAttentionCount} label={t("messagesAttentionBadge", { count: messagesAttentionCount })} />}
                >
                  {t("messages")}
                </MobileMenuLink>
                {/* Ein gesperrtes Connect-Konto hat nur das Konto - wie frueher in der Kopfleiste. */}
                {!isSuspendedConnectOnly ? (
                  <MobileMenuLink href="/me/profile" active={isProfilePath(pathname)} onNavigate={closeMenu}>
                    {t("myProfile")}
                  </MobileMenuLink>
                ) : null}
                <MobileMenuLink href="/account" active={pathname.startsWith("/account")} onNavigate={closeMenu}>
                  {t("account")}
                </MobileMenuLink>
                {isPlatformAdmin ? (
                  <MobileMenuLink href="/admin" active={pathname === "/admin" || pathname.startsWith("/admin/")} onNavigate={closeMenu}>
                    {t("admin")}{adminAttentionCount > 0 ? ` (${Math.min(adminAttentionCount, 99)})` : ""}
                  </MobileMenuLink>
                ) : null}
                {isModerator && !isPlatformAdmin ? (
                  <MobileMenuLink href="/admin/moderation" active={pathname === "/admin/moderation"} onNavigate={closeMenu}>
                    {t("moderation")}
                  </MobileMenuLink>
                ) : null}
                <ProductFeedbackEntry source="nav" invitationId={resolvedFeedbackInvitationId} variant="nav" triggerClassName={MOBILE_MENU_ROW_CLASS} />
                <form action={signOutAction} onSubmit={() => clearAllInterviewDrafts()}>
                  <button type="submit" className={`${MOBILE_MENU_ROW_CLASS} w-full text-left`}>
                    {t("logout")}
                  </button>
                </form>
                <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-3">
                  <LanguageSwitcher />
                  <DashboardViewSwitch activeView={resolvedActiveView} hasFounder={hasFounder} hasAdvisor={hasAdvisor} onSelect={chooseWorkContext} />
                </div>
              </>
            ),
  };

  // ---------------------------------------------------------------------
  // ADVISOR-ARBEITSBEREICH MIT SEITENLEISTE (Entwurf vom 05.11.2026, freigegeben; seit 18.12.2026 auf jeder Seite der Advisor-Ansicht)
  // ---------------------------------------------------------------------
  //
  // Teamraum und Programm waren zwei getrennte Bereiche mit je eigener Reihe: man kam schwer hin und her.
  // In der Advisor-Ansicht steht jetzt EINE Seitenleiste mit allen Stationen und oben eine schlanke Leiste
  // (Organisation, Suche, "+ Neu", Nachrichten, Profil); auf dem Handy fuenf Reiter unten. Die Founder-Ansicht
  // und Connect behalten die Leiste oben. Reine Darstellung - jede Seite prueft ihren Zugang selbst.
  const chrome = chooseChrome({ hasFounder, hasAdvisor, hasConnect, hasConnectAccount, activeView: resolvedActiveView, pathname });
  // Connect in der Begleiter-Leiste: dieselben Unterpunkte wie in der Founder-Leiste, aus derselben Quelle.
  const connectNavChildren: WorkspaceNavChild[] = (connectItem.subItems ?? []).map((subItem) => ({
    key: `connect:${subItem.href}`,
    href: subItem.href,
    label: subItem.label,
    match: (path: string) => subItem.isActive(path),
    ...(subItem.count ? { count: subItem.count.value, countLabel: subItem.count.label } : {}),
  }));
  const useWorkspace = chrome === "workspace";
  if (useWorkspace) {
    return (
      <ProductNavigationOverrideContext.Provider value={setNavigationOverride}>
        <RememberLastPlace />
        <WorkspaceChrome
          hasOrg={advisorOrgNames.length > 0}
          orgLabel={advisorOrgLabel}
          orgs={advisorOrgList}
          activeOrgId={activeOrgId}
          navPrefs={advisorNavPrefs}
          orgTeams={advisorOrgTeams}
          connect={hasConnect ? connectNavChildren : null}
          chatUnread={advisorChatUnread}
          messagesCount={messagesAttentionCount}
          slots={chromeSlots}
        >
          {children}
          {showResearchNotice ? <ResearchConsentNotice onDecision={setResearchConsentState} onLater={() => setResearchPromptClosed(true)} /> : null}
          <AnnouncementPopup />
        </WorkspaceChrome>
      </ProductNavigationOverrideContext.Provider>
    );
  }

  // ---------------------------------------------------------------------
  // FOUNDER-ANSICHT MIT SEITENLEISTE (Entwurf vom 08.11.2026, Variante A, freigegeben)
  // ---------------------------------------------------------------------
  //
  // Dieselbe Bauart wie der Advisor-Arbeitsbereich: links die Bereiche, der aktive klappt auf und zeigt seine
  // Unterpunkte; oben Ort, Suche, Nachrichten, Profil; auf dem Handy vier Reiter und "Mehr". Fuer die Founder-Ansicht
  // und fuer Konten nur mit Connect (dort sind die Unterpunkte die Leiste). Die Eintraege kommen aus
  // `navigationItems` - es gibt weiter nur EINE Quelle fuer die Bereiche. Reine Darstellung: jede Seite prueft ihren
  // Zugang selbst. Wer nur Advisor ist, behaelt die Leiste oben auf den Seiten ausserhalb des Arbeitsbereichs.
  // Alle uebrigen - Founder, nur Connect, gesperrte Connect-Konten und Konten ohne Rolle - bekommen die Founder-Leiste
  // mit genau den Bereichen, die sie haben (bei gesperrten Konten und ohne Rolle: keine; Postfach, Profil und Konto stehen
  // in der Leiste selbst). Die fruehere helle Kopfleiste ist entfallen (Stilregeln v2: eine Leiste ueberall).
  if (chrome === "founder") {
    const areaBadgeOf = (badge: AreaBadge | undefined): FounderNavItem["badge"] => {
      if (!badge || badge.count < 1) return undefined;
      if (badge.kind === "intro") {
        const presentation = getIncomingRequestBadgePresentation(badge.count);
        return presentation ? { value: badge.count, label: t(presentation.messageKey, { count: badge.count }) } : undefined;
      }
      return { value: badge.count, label: t("connectAttentionBadge", { count: badge.count }) };
    };
    const childIcons: Record<string, string> = {
      "/connect": "discover",
      "/connect/people": "people",
      "/connect/problems": "problems",
      "/connect/ventures": "ventures",
      "/connect/contacts": "contacts",
      "/connect/my": "mine",
    };
    const founderNavItems: FounderNavItem[] = navigationItems.flatMap((item) =>
      item.key
        ? [
            {
              key: item.key,
              href: item.href,
              label: item.label,
              active: item.isActive(pathname),
              badge: areaBadgeOf(item.badge),
              children: (item.subItems ?? []).map((subItem) => ({
                key: subItem.key,
                href: subItem.href,
                label: subItem.label,
                active: subItem.isActive(pathname),
                icon: childIcons[subItem.href],
                count: subItem.count,
                ...(subItem.children ? { children: subItem.children.map((page) => ({ key: page.key, href: page.href, label: page.label, active: page.isActive(pathname) })) } : {}),
                ...(subItem.teamPicker ? { teamPicker: subItem.teamPicker } : {}),
              })),
            },
          ]
        : [],
    );
    return (
      <ProductNavigationOverrideContext.Provider value={setNavigationOverride}>
        <RememberLastPlace />
        <FounderChrome
          items={founderNavItems}
          connectOnly={isConnectOnly}
          prefs={founderNavPrefs}
          dashboardHref={dashboardHref}
          messagesCount={messagesAttentionCount}
          slots={chromeSlots}
        >
          {children}
          {showResearchNotice ? <ResearchConsentNotice onDecision={setResearchConsentState} onLater={() => setResearchPromptClosed(true)} /> : null}
          <AnnouncementPopup />
        </FounderChrome>
      </ProductNavigationOverrideContext.Provider>
    );
  }

  // Die alte helle Kopfleiste gibt es seit 18.12.2026 nicht mehr: chooseChrome liefert nur noch "workspace" oder "founder".
  return null;
}

export function ProductNavigationOverride({
  matchingHref,
  feedbackInvitationId,
  activeView,
  contextLabel,
}: {
  matchingHref?: string | null;
  feedbackInvitationId?: string | null;
  activeView?: "founder" | "advisor";
  contextLabel?: string | null;
}) {
  const setOverride = useContext(ProductNavigationOverrideContext);

  useEffect(() => {
    if (!setOverride) return;

    setOverride({
      matchingHref: matchingHref ?? undefined,
      feedbackInvitationId: feedbackInvitationId ?? undefined,
      activeView: activeView ?? undefined,
      contextLabel: contextLabel ?? undefined,
    });

    return () => {
      setOverride(null);
    };
  }, [activeView, contextLabel, feedbackInvitationId, matchingHref, setOverride]);

  return null;
}

function ProfileMenu({
  displayName,
  avatarId,
  avatarImageUrl,
  accountOnly,
  isPlatformAdmin = false,
  adminAttentionCount = 0,
  isModerator = false,
  showName = true,
}: {
  displayName: string | null;
  avatarId: string | null;
  avatarImageUrl: string | null;
  accountOnly: boolean;
  isPlatformAdmin?: boolean;
  adminAttentionCount?: number;
  isModerator?: boolean;
  showName?: boolean;
}) {
  const t = useTranslations("navigation");
  const normalizedName = normalizeDisplayName(displayName) || t("profileFallback");
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const onScroll = () => setIsOpen(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="flex min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-1.5 py-1 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        <span className="relative inline-flex shrink-0">
          <ProfileAvatar
            displayName={normalizedName}
            avatarId={avatarId}
            imageUrl={avatarImageUrl}
            className="h-8 w-8 shrink-0 rounded-full object-cover"
            fallbackClassName="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700"
          />
          {isPlatformAdmin ? (
            <AdminHeart count={adminAttentionCount} label={t("adminAttention", { count: adminAttentionCount })} className="absolute -right-1.5 -top-1.5" />
          ) : null}
        </span>
        {/* Der Name ist das Erste, was weicht: kuerzer (truncate), und bei
            vollem Kopf gar nicht - nie die Bereiche links. */}
        <span className={showName ? "hidden min-w-0 max-w-28 truncate xl:inline" : "sr-only"}>{normalizedName}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="h-4 w-4 shrink-0 text-slate-500"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5.5 8l4.5 4 4.5-4" />
        </svg>
      </button>

      {isOpen ? (
        <div
          className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200/90 bg-white/96 p-2 shadow-[0_18px_40px_rgba(15,23,42,0.1)] backdrop-blur-xl"
          role="menu"
        >
          {/* Erst pflegen, dann ansehen - dieselbe Reihenfolge wie im
              Mobilmenue. "Das bist du" steht hier, weil es fuer jeden
              funktioniert, der ein Konto hat: Es liest Faehigkeiten,
              Staerken und Richtung, nicht nur Align. */}
          {!accountOnly ? (
            <>
              <Link
                href="/me/profile"
                onClick={() => setIsOpen(false)}
                className="block rounded-xl px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
                role="menuitem"
              >
                {t("myProfile")}
              </Link>
            </>
          ) : null}
          <Link
            href="/account"
            onClick={() => setIsOpen(false)}
            className="block rounded-xl px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
            role="menuitem"
          >
            {t("account")}
          </Link>
          {isPlatformAdmin ? (
            <Link
              href="/admin"
              onClick={() => setIsOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
              role="menuitem"
            >
              <span className="flex flex-wrap items-center gap-2">
                {t("admin")}
                {adminAttentionCount > 0 ? <span aria-label={t("adminAttention", { count: adminAttentionCount })} className="rounded-full bg-[#6d49e0] px-2 py-0.5 text-center text-[12px] font-bold text-white">{Math.min(adminAttentionCount, 99)}</span> : null}
              </span>
            </Link>
          ) : null}
          {isModerator && !isPlatformAdmin ? (
            <Link
              href="/admin/moderation"
              onClick={() => setIsOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
              role="menuitem"
            >
              {t("moderation")}
            </Link>
          ) : null}
          <form action={signOutAction} onSubmit={() => clearAllInterviewDrafts()}>
            <button
              type="submit"
              className="block w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
              role="menuitem"
            >
              {t("logout")}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

/** compact: am Rechner im Kopf ohne Fahnen - die Leiste ist sonst zu voll. */
function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const t = useTranslations("common");

  function selectLocale(nextLocale: AppLocale) {
    if (nextLocale === locale) return;

    writeLocaleCookie(nextLocale);
    router.refresh();
  }

  return (
    <div
      className="flex shrink-0 items-center rounded-full border border-slate-200/80 bg-white p-0.5 text-[11px] font-medium text-slate-500"
      aria-label={t("language.switchLabel")}
    >
      {SUPPORTED_LOCALES.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => selectLocale(item)}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 transition ${
            locale === item ? "bg-slate-100 font-semibold text-slate-900" : "hover:bg-slate-50 hover:text-slate-900"
          }`}
          aria-pressed={locale === item}
          // Die Fahne ist Schmuck - der volle Name steht im Titel, damit eine
          // Vorlesesoftware nicht "DE Fahne" vorliest.
          title={t(`language.${item}`)}
        >
          <span>{t(`language.short.${item}`)}</span>
          <span aria-hidden className={compact ? "hidden 2xl:inline" : undefined}>{t(`language.flag.${item}`)}</span>
        </button>
      ))}
    </div>
  );
}
