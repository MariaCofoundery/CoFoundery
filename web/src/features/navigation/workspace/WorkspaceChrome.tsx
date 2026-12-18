"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { ACTIVE_ORG_COOKIE, orgColor } from "@/features/advisor/activeOrg";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { SetupBar } from "@/features/advisor/setup/SetupSessionClient";
import { useFocusTrap } from "@/features/ui/useFocusTrap";
import { railWidthClass, useRailMode } from "@/features/navigation/useRailMode";
import { WorkspaceIcon } from "@/features/navigation/workspace/WorkspaceIcon";
import { togglePinAction } from "@/features/navigation/workspace/navPrefsActions";
import { PinContext, PinIcon } from "@/features/navigation/workspace/PinStar";
import { isOpenIn, parseOpenState } from "@/features/navigation/founder/alignNavTree";

/** Was die Begleiter-Leiste aufgeklappt hat (reine Darstellung, im Browser). */
const WORKSPACE_NAV_OPEN_KEY = "m2f_workspace_nav_open";
import { normalizePinHref } from "@/features/navigation/workspace/pinHref";
import { togglePagePinAction } from "@/features/navigation/workspace/navPrefsActions";
import {
  MAX_PINS,
  MOBILE_TAB_KEYS,
  PIN_KEYS,
  QUICK_CREATE,
  applyNavPrefs,
  buildWorkspaceNav,
  flattenWorkspaceNav,
  limitNavByRights,
  type WorkspaceNavInput,
  type WorkspaceNavChild,
  type OrgNavTeam,
  type WorkspaceItemKey,
  withOrgPins,
  type PinPage,
  type WorkspaceNavItem,
} from "@/features/navigation/workspace/workspaceNav";
import type { AdvisorOrgListEntry } from "@/features/dashboard/dashboardRoleData";

type Slots = {
  /** Bild mit Menue (Profil, Konto, Abmelden). */
  profile: React.ReactNode;
  language: React.ReactNode;
  /** Wechsel Founder/Advisor - nur bei beiden Rollen gefuellt. */
  viewSwitch: React.ReactNode;
  feedback: React.ReactNode;
  /** Unter "Mehr" auf dem Handy: Postfach, Profil, Konto, Admin, Feedback, Abmelden, Sprache, Wechsel. */
  moreExtras: React.ReactNode;
};

const COUNT = "inline-flex min-w-5 items-center justify-center rounded-full bg-[#6d49e0] px-1.5 py-0.5 text-[.68rem] font-bold leading-none text-white";

export function Count({ value, label }: { value: number; label: string }) {
  if (value <= 0) return null;
  return (
    <span aria-label={label} className={COUNT}>
      {Math.min(value, 99)}
    </span>
  );
}

/**
 * Der Arbeitsbereich fuer die Advisor-Ansicht (Entwurf vom 05.11.2026): links eine Seitenleiste mit allen Stationen,
 * oben eine schlanke Leiste mit Organisation, Suche, "+ Neu", Nachrichten und Profil. Auf dem Handy statt der
 * Seitenleiste fuenf Reiter unten und "Mehr". Reine Darstellung - jede Seite prueft ihren Zugang selbst.
 */
export function WorkspaceChrome({
  children,
  hasOrg,
  orgLabel,
  orgs,
  activeOrgId,
  chatUnread,
  messagesCount,
  navPrefs: basePrefs,
  orgTeams = {},
  connect = null,
  slots,
}: {
  children: React.ReactNode;
  hasOrg: boolean;
  orgLabel: string;
  /** Alle Programme der Person (nach Namen) und das gewaehlte - der Umschalter oben in der Seitenleiste. */
  orgs: AdvisorOrgListEntry[];
  activeOrgId: string | null;
  chatUnread: number;
  messagesCount: number;
  /** Die eigene Seitenleiste: ausgeblendet und Reihenfolge (null: Voreinstellung). */
  navPrefs: WorkspaceNavInput | null;
  /** Die Teams je Organisation fuer die Leiste (get_org_team_nav): unter "Teams" jedes Team mit seinen Reitern. */
  orgTeams?: Record<string, OrgNavTeam[]>;
  /** Connect mit seinen Unterpunkten, wenn die Person Connect hat (seit 18.12.2026 steht die Leiste auf jeder Seite). */
  connect?: WorkspaceNavChild[] | null;
  slots: Slots;
}) {
  const t = useTranslations("navigation");
  const tw = useTranslations("navigation.workspace");
  const pathname = usePathname();
  const rail = useRailMode();
  const compact = rail.compact;
  const params = useSearchParams();
  const tab = params.get("tab");
  const view = params.get("ansicht");
  const router = useRouter();
  const queryOrg = params.get("org");
  const activeIndex = Math.max(0, orgs.findIndex((entry) => entry.id === (orgs.some((o) => o.id === queryOrg) ? queryOrg : activeOrgId)));
  const active = orgs[activeIndex] ?? null;
  // Termine legt an, wer das Recht "Termine pflegen" hat: Wer nur mitarbeitet, bekommt "Termin" und "Mehrere Termine" gar nicht erst angeboten.
  const canPlan = active?.rights ? active.rights.plan : active?.isOwner !== false;
  const creates = QUICK_CREATE.filter((entry) => canPlan || (entry.key !== "event" && entry.key !== "events"));
  const color = orgColor(activeIndex);
  const writeActive = (id: string) => {
    document.cookie = `${ACTIVE_ORG_COOKIE}=${id}; path=/; samesite=lax`;
  };
  // Eine Adresse mit ?org= gilt: das Programm wird gemerkt, damit Seiten ohne ?org= im selben Programm bleiben.
  useEffect(() => {
    if (active && queryOrg === active.id && activeOrgId !== active.id) {
      writeActive(active.id);
      router.refresh();
    }
  }, [active, queryOrg, activeOrgId, router]);
  // Schnellzugriff je Organisation (15.12.2026): nur der der gewaehlten Organisation, nie der einer anderen.
  const pinOrgId = hasOrg && active ? active.id : null;
  const navPrefs = useMemo(() => (pinOrgId ? withOrgPins(basePrefs, basePrefs?.orgPins?.[pinOrgId]) : withOrgPins(basePrefs, null)), [basePrefs, pinOrgId]);
  const activeTeams = active ? orgTeams[active.id] : undefined;
  const fullNav = useMemo(
    () => limitNavByRights(buildWorkspaceNav({ hasOrg, chatUnread, teams: activeTeams ?? [], connect }), active?.role, active?.rights, active?.features),
    [hasOrg, chatUnread, activeTeams, connect, active?.role, active?.rights, active?.features],
  );
  // Auf- und zugeklappt (17.12.2026, wie die Founder-Leiste): gemerkt im Browser, ohne eigene Wahl ist offen, was aktiv ist.
  const [openState, setOpenState] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try {
      setOpenState(parseOpenState(window.localStorage.getItem(WORKSPACE_NAV_OPEN_KEY)));
    } catch {
      // Ohne Speicher: offen ist, was aktiv ist.
    }
  }, []);
  const remember = (next: Record<string, boolean>) => {
    setOpenState(next);
    try {
      window.localStorage.setItem(WORKSPACE_NAV_OPEN_KEY, JSON.stringify(next));
    } catch {
      // Nicht gemerkt - die Leiste funktioniert trotzdem.
    }
  };
  const toggleOpen = (key: string, open: boolean) => remember({ ...openState, [key]: !open });
  // Die eigene Leiste (ausgeblendet/sortiert); Suche und aktive Seite kennen immer alle Stationen.
  const nav = useMemo(() => applyNavPrefs(fullNav, navPrefs), [fullNav, navPrefs]);
  const all = useMemo(() => flattenWorkspaceNav(nav), [nav]);
  const allStations = useMemo(() => flattenWorkspaceNav(fullNav), [fullNav]);
  // Angeheftet (Schnellzugriff): das Pin-Zeichen sitzt am Eintrag selbst, Reiter ohne eigenen Eintrag haben einen Stern am Seitentitel (PinStar).
  const pinnedKeys = navPrefs?.pinned ?? [];
  const pinnedPages = navPrefs?.pinnedPages ?? [];
  const pinsFull = pinnedKeys.length + pinnedPages.length >= MAX_PINS;
  const here = `${pathname}${params.toString() ? `?${params.toString()}` : ""}`;
  // Welche gekuerzte Adresse gehoert genau zu welchem Eintrag der Leiste? (Der Stern am Titel heftet dann den Eintrag statt der Seite an.)
  const keyByHref = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of [...fullNav.extras, ...fullNav.groups.flatMap((group) => group.items), ...fullNav.personal]) {
      const href = normalizePinHref(item.href);
      if (href && (PIN_KEYS as string[]).includes(item.key) && !map.has(href)) map.set(href, item.key);
    }
    return map;
  }, [fullNav]);
  const pinState = useMemo(
    () => ({ enabled: Boolean(pinOrgId), orgId: pinOrgId, pinned: pinnedKeys, pages: pinnedPages, keyFor: (href: string) => keyByHref.get(href) ?? null }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pinOrgId, pinnedKeys.join(","), JSON.stringify(pinnedPages), keyByHref],
  );
  const pinnable = (item: WorkspaceNavItem) => Boolean(pinOrgId) && (PIN_KEYS as string[]).includes(item.key);
  const pinButton = (item: WorkspaceNavItem, className: string) => {
    const on = pinnedKeys.includes(item.key);
    const full = !on && pinsFull;
    const text = full ? tw("pin.full") : on ? tw("pin.unpin") : tw("pin.pin");
    return (
      <form action={togglePinAction} className={className}>
        <input type="hidden" name="key" value={item.key} />
        <input type="hidden" name="backPath" value={here} />
            <input type="hidden" name="orgId" value={pinOrgId ?? ""} />
        <button type="submit" disabled={full} aria-pressed={on} title={text} aria-label={`${text}: ${label(item.key)}`} className={`grid h-9 w-9 place-items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF] disabled:opacity-40 ${on ? "text-[#B9A6FF]" : "text-[#9A9DC4] hover:bg-white/[0.08] hover:text-white"}`}>
          <PinIcon filled={on} size={15} />
        </button>
      </form>
    );
  };
  const [moreOpen, setMoreOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const createRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  // Das Blatt "Mehr" ist ein Dialog: Fokus hinein, Tab kreist darin, Fokus kehrt zurueck.
  useFocusTrap(moreOpen, moreRef);

  // Nach jedem Wechsel des Ortes alles zu - sonst verdeckt ein offenes Panel die Seite, auf der man ankam.
  useEffect(() => {
    setMoreOpen(false);
    setCreateOpen(false);
    setSearchOpen(false);
  }, [pathname, tab, view, params.toString()]);

  // Ein Tipp auf einen Eintrag schliesst das Menue sofort. Der Ortswechsel allein reicht nicht: "Neue Aufgabe" oeffnet
  // dieselbe Seite nur mit ?new=1 - dann aendern sich Pfad, Reiter und Ansicht nicht, und das Menue bliebe offen.
  const closeOnLink = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest("a[href]")) {
      setMoreOpen(false);
      setCreateOpen(false);
    }
  };
  // "Mehr" laesst sich nach unten wegwischen (am Griff und der Kopfzeile) - wie jedes Blatt am Telefon.
  const swipeStart = useRef<number | null>(null);

  // Escape schliesst nur, was dieses Geruest selbst offen hat - und sagt es (preventDefault), damit ein offenes Seitenpanel
  // (EscapeCloses) nicht im selben Atemzug mit zugeht. Capture: Wir sind vor ihm dran.
  const anyOpen = useRef(false);
  anyOpen.current = moreOpen || createOpen || searchOpen;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      } else if (event.key === "Escape" && anyOpen.current) {
        event.preventDefault();
        setMoreOpen(false);
        setCreateOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    if (!createOpen) return;
    const onDown = (event: PointerEvent) => {
      if (createRef.current && !createRef.current.contains(event.target as Node)) setCreateOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [createOpen]);

  const isActive = (item: WorkspaceNavItem) => item.match(pathname, tab, view);
  const label = (key: WorkspaceItemKey) => tw(`items.${key}`);
  // Programm wechseln: Wahl merken und zur selben Station im anderen Programm. Seiten zu einzelnen Dingen
  // (ein Chat, ein Team) gehoeren zum alten Programm und fuehren auf die Station zurueck.
  const switchTo = (id: string) => {
    writeActive(id);
    const here = allStations.find((item) => item.match(pathname, tab, view));
    const href = here ? here.href : "/advisor/dashboard";
    const [path, query = ""] = href.split("?");
    const next = new URLSearchParams(query);
    next.set("org", id);
    router.push(`${path}?${next.toString()}`);
    router.refresh();
  };
  const badgeLabel = (item: WorkspaceNavItem) => (item.key === "chat" ? t("teamraumChatCount", { count: item.badge ?? 0 }) : "");

  // Eine angeheftete einzelne Seite: Name vom Anheften, Pin-Zeichen immer sichtbar (loesen); aktiv, wenn die Adresse die der Seite ist.
  const currentHref = normalizePinHref(here);
  const pagePinLink = (page: PinPage, tone: "dark" | "light") => {
    const active = currentHref === page.href;
    const text = tw("pin.unpin");
    const dark = tone === "dark";
    return (
      <div className="relative">
        <Link
          href={page.href}
          aria-current={active ? "page" : undefined}
          title={compact ? page.label : undefined}
          aria-label={compact ? page.label : undefined}
          className={`relative flex ${dark ? "min-h-[42px] rounded-[10px] text-[14.5px] focus-visible:ring-[#B9A6FF]" : "min-h-12 rounded-xl text-[15px]"} items-center gap-3 px-3 ${compact ? "justify-center px-0" : "pr-11"} focus-visible:outline-none focus-visible:ring-2 ${
            dark ? (active ? "bg-white/[0.11] font-semibold text-white" : "font-medium text-[#C8CAE8] hover:bg-white/[0.07] hover:text-white") : active ? "bg-violet-50 font-semibold text-violet-900" : "font-medium text-slate-900 hover:bg-slate-50"
          }`}
        >
          <span className={dark ? (active ? "text-[#B9A6FF]" : undefined) : "text-violet-700"}><PinIcon filled size={dark ? 16 : 18} /></span>
          {compact ? null : <span className="min-w-0 flex-1 truncate">{page.label}</span>}
        </Link>
        {compact ? null : (
          <form action={togglePagePinAction} className={dark ? "absolute right-1 top-[3px]" : "absolute right-0 top-0"}>
            <input type="hidden" name="href" value={page.href} />
            <input type="hidden" name="backPath" value={here} />
            <input type="hidden" name="orgId" value={pinOrgId ?? ""} />
            <button type="submit" title={text} aria-label={`${text}: ${page.label}`} aria-pressed className={`grid ${dark ? "h-9 w-9 rounded-lg text-[#B9A6FF] hover:bg-white/[0.08] focus-visible:ring-[#B9A6FF]" : "h-12 w-12 rounded-xl text-violet-700"} place-items-center focus-visible:outline-none focus-visible:ring-2`}>
              <PinIcon filled size={15} />
            </button>
          </form>
        )}
      </div>
    );
  };

  const chevron = (open: boolean) => (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`}>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
  const foldButton = (key: string, open: boolean, name: string, tone: "dark" | "light", small = false) => (
    <button
      type="button"
      aria-expanded={open}
      aria-label={tw("toggle", { name })}
      onClick={() => toggleOpen(key, open)}
      className={`grid shrink-0 place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF] ${
        tone === "dark" ? `${small ? "h-8 w-7" : "h-[42px] w-8"} rounded-[10px] text-[#9A9DC4] hover:bg-white/[0.07] hover:text-white` : `${small ? "h-10 w-10" : "h-12 w-11"} rounded-xl text-slate-500 hover:bg-slate-100`
      }`}
    >
      {chevron(open)}
    </button>
  );
  const childLabel = (child: WorkspaceNavChild) => child.label ?? (child.labelKey ? tw(`children.${child.labelKey}`) : child.key);
  const childActive = (child: WorkspaceNavChild): boolean => Boolean(child.match?.(pathname, tab, view)) || (child.children ?? []).some(childActive);
  /** Die Unterpunkte als Baum: Zwischenueberschriften, Links, aufklappbare Teams und "Weitere Teams". Dieselbe Darstellung in Leiste und "Mehr". */
  const childTree = (children: WorkspaceNavChild[], parentKey: string, tone: "dark" | "light", depth = 1): React.ReactNode => {
    const dark = tone === "dark";
    return (
      <div className={`flex flex-col gap-px border-l ${dark ? "border-white/10" : "border-slate-200"} ${depth === 1 ? (dark ? "ml-[30px] pl-2.5" : "ml-6 pl-2.5") : "ml-3 pl-2"}`}>
        {children.map((child) => {
          const key = `${parentKey}/${child.key}`;
          if (child.heading) {
            return <p key={key} className={`mx-2.5 mb-0.5 mt-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] ${dark ? "text-[#9A9DC4]" : "text-slate-500"}`}>{childLabel(child)}</p>;
          }
          const on = childActive(child);
          const hasKids = Boolean(child.children?.length);
          const open = hasKids && isOpenIn(openState, key, on);
          const exact = Boolean(child.match?.(pathname, tab, view)) && !(child.children ?? []).some(childActive);
          const text = depth >= 2 ? "text-[13px]" : "text-[13.5px]";
          const look = dark
            ? exact ? "bg-[#2E2F62] font-semibold text-white" : on ? "font-semibold text-white" : depth >= 2 ? "text-[#9A9DC4] hover:text-white" : "text-[#C8CAE8] hover:bg-white/[0.07] hover:text-white"
            : exact ? "bg-violet-100 font-semibold text-violet-950" : on ? "font-semibold text-violet-900" : "text-slate-700 hover:bg-slate-50";
          const row = child.href ? (
            <Link href={child.href} aria-current={exact ? "page" : undefined} className={`flex ${dark ? "min-h-9" : "min-h-11"} min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 ${text} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF] ${look}`}>
              <span className="min-w-0 flex-1 truncate">{childLabel(child)}</span>
              {child.count ? <Count value={child.count} label={child.countLabel ?? String(child.count)} /> : null}
            </Link>
          ) : (
            <button type="button" aria-expanded={open} onClick={() => toggleOpen(key, open)} className={`flex ${dark ? "min-h-9" : "min-h-11"} min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left ${text} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF] ${look}`}>
              <span className="min-w-0 flex-1 truncate">{childLabel(child)}</span>
              {child.count ? <span aria-label={child.countLabel} className={`text-[11px] font-semibold ${dark ? "text-[#9A9DC4]" : "text-slate-500"}`}>{child.count}</span> : null}
            </button>
          );
          return (
            <div key={key} className="flex flex-col gap-px">
              <div className="flex items-center gap-0.5">
                {row}
                {hasKids ? foldButton(key, open, childLabel(child), tone, true) : null}
              </div>
              {open && child.children ? childTree(child.children, key, tone, depth + 1) : null}
            </div>
          );
        })}
      </div>
    );
  };
  // "Alles auf" / "Alles zu": jeder Eintrag mit Unterpunkten und "Weitere Teams" - einzelne Teams bleiben, wie sie sind (sonst wird die Leiste sehr lang).
  const setAll = (open: boolean) => {
    const next: Record<string, boolean> = { ...openState };
    const walk = (children: WorkspaceNavChild[], parentKey: string) => {
      for (const child of children) {
        const key = `${parentKey}/${child.key}`;
        if (!child.children?.length) continue;
        if (!child.key.startsWith("team:") || !open) next[key] = open;
        walk(child.children, key);
      }
    };
    for (const item of [...nav.groups.flatMap((group) => group.items), ...nav.personal, ...(nav.setup ? [nav.setup] : [])]) {
      if (!item.children?.length) continue;
      next[item.key] = open;
      walk(item.children, item.key);
    }
    remember(next);
  };

  const sideLink = (item: WorkspaceNavItem, withChildren = true) => {
    const active = isActive(item);
    const foldable = Boolean(item.children?.length) && !compact && withChildren;
    const open = foldable && isOpenIn(openState, item.key, active);
    const withPin = pinnable(item) && !compact;
    const pinned = pinnedKeys.includes(item.key);
    return (
      <div className="flex flex-col gap-0.5">
        {/* Das Pin-Zeichen liegt neben dem Link (ein Knopf gehoert nicht in einen Link): beim Darueberfahren oder Tabben sichtbar, angeheftet immer, am Touch-Geraet immer. */}
        <div className="flex items-center gap-0.5">
        <div className="group/pin relative min-w-0 flex-1">
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          title={compact ? label(item.key) : undefined}
          aria-label={compact ? label(item.key) : undefined}
          className={`relative flex min-h-[42px] items-center gap-3 rounded-[10px] px-3 text-[14.5px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF] ${compact ? "justify-center px-0" : ""} ${withPin ? "pr-11" : ""} ${
            active ? "bg-white/[0.11] font-semibold text-white" : "font-medium text-[#C8CAE8] hover:bg-white/[0.07] hover:text-white"
          }`}
        >
          <WorkspaceIcon name={item.icon} className={active ? "text-[#B9A6FF]" : undefined} />
          {compact ? null : <span className="min-w-0 flex-1 truncate">{label(item.key)}</span>}
          {item.badge ? (compact ? <span aria-label={badgeLabel(item)} className="absolute right-2 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#17173A] bg-[#B9A6FF]" /> : <Count value={item.badge} label={badgeLabel(item)} />) : null}
        </Link>
        {withPin ? pinButton(item, `absolute right-1 top-[3px] transition-opacity focus-within:opacity-100 group-hover/pin:opacity-100 [@media(hover:none)]:opacity-100 ${pinned ? "opacity-100" : "opacity-0"}`) : null}
        </div>
        {foldable ? foldButton(item.key, open, label(item.key), "dark") : null}
        </div>
        {item.children && !compact && withChildren && isOpenIn(openState, item.key, active) ? childTree(item.children, item.key, "dark") : null}
      </div>
    );
  };


  const programSwitcher = (tone: "dark" | "light", compactTrigger = false) =>
    active ? (
      <ProgramSwitcher orgs={orgs} activeId={active.id} color={color} onSwitch={switchTo} tone={tone} label={tw("program")} compact={compactTrigger} />
    ) : null;

  const phoneTabs = hasOrg
    ? all.filter((item) => (MOBILE_TAB_KEYS as string[]).includes(item.key))
    : all.filter((item) => ["home", "follow", "events"].includes(item.key));

  const searchEntries = [
    ...allStations.map((item) => ({ key: `s-${item.key}`, group: "stations" as const, label: label(item.key), href: item.href })),
    // Unterpunkte und Teams mit ihren Reitern (17.12.2026): "Nachtschicht" oder "Förderauflagen" direkt finden.
    ...allStations.flatMap((item) => {
      const flat = (children: WorkspaceNavChild[], parent: string, prefix: string): { key: string; group: "stations"; label: string; href: string; hint: string }[] =>
        children.flatMap((child) => [
          ...(child.href && !child.heading ? [{ key: `s-${prefix}/${child.key}`, group: "stations" as const, label: childLabel(child), href: child.href, hint: parent }] : []),
          ...(child.children ? flat(child.children, child.href ? `${parent} › ${childLabel(child)}` : parent, `${prefix}/${child.key}`) : []),
        ]);
      return item.children ? flat(item.children, label(item.key), item.key) : [];
    }),
    ...(hasOrg ? creates.map((entry) => ({ key: `c-${entry.key}`, group: "actions" as const, label: tw(`create.${entry.key}.label`), href: entry.href, hint: tw(`create.${entry.key}.hint`) })) : []),
  ];

  return (
    <div className="work-ui min-h-screen bg-[#F4F5FB] min-[700px]:flex">
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-950">
        {tw("skip")}
      </a>

      <aside aria-label={tw("navLabel")} data-rail={compact ? "compact" : "full"} className={`hidden bg-[#17173A] print:hidden min-[700px]:sticky min-[700px]:top-0 min-[700px]:flex min-[700px]:h-screen min-[700px]:shrink-0 min-[700px]:flex-col min-[700px]:overflow-y-auto min-[700px]:overflow-x-hidden ${railWidthClass(rail.expanded, "w-[248px]")}`}>
        <Link href="/advisor/dashboard" aria-label={t("logoLabel")} className={`flex h-16 shrink-0 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF] ${compact ? "justify-center" : "px-5"}`}>
          {compact ? <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-xl bg-[#6D49E0] text-lg font-bold text-white">M</span> : <BrandLogo tone="onDark" className="h-8" priority sizes="144px" />}
        </Link>
        {orgs.length > 0 && !compact ? <div className="px-3 pb-2">{programSwitcher("dark")}</div> : null}
        <div className={compact ? "flex justify-center px-3 pb-2" : "px-3 pb-2"}>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={compact ? tw("search.open") : undefined}
            data-rail-search
            className={`flex min-h-10 w-full items-center gap-2.5 rounded-[10px] border border-white/[0.08] bg-white/[0.07] text-left text-[13.5px] text-[#9A9DC4] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF] ${compact ? "justify-center px-0" : "px-3"}`}
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            {compact ? null : <span className="min-w-0 flex-1 truncate">{tw("search.placeholder")}</span>}
            {compact ? null : <kbd className="rounded-md border border-white/20 px-1.5 text-[11px] font-semibold">⌘K</kbd>}
          </button>
        </div>
        <nav aria-label={tw("navLabel")} className="flex flex-1 flex-col gap-0.5 px-3 pb-5 pt-1">
          {sideLink(nav.home)}
          {nav.pins.length + nav.pinPages.length > 0 ? (
            <div className="flex flex-col gap-0.5" data-nav-pins>
              {compact ? <span aria-hidden="true" className="mx-3 my-2 h-px bg-white/10" /> : <p className="mx-3 mb-1.5 mt-[18px] text-[11px] font-semibold uppercase tracking-[0.09em] text-[#9A9DC4]">{tw("groups.pins")}</p>}
              {nav.pins.map((item) => (
                <div key={`pin-${item.key}`}>{sideLink(item, false)}</div>
              ))}
              {nav.pinPages.map((page) => (
                <div key={`page-${page.href}`}>{pagePinLink(page, "dark")}</div>
              ))}
            </div>
          ) : null}
          {nav.groups.map((group) => (
            <div key={group.key} className="flex flex-col gap-0.5">
              {compact ? <span aria-hidden="true" className="mx-3 my-2 h-px bg-white/10" /> : <p className="mx-3 mb-1.5 mt-[18px] text-[11px] font-semibold uppercase tracking-[0.09em] text-[#9A9DC4]">{tw(`groups.${group.key}`)}</p>}
              {group.items.map((item) => (
                <div key={item.key}>{sideLink(item)}</div>
              ))}
            </div>
          ))}
          {compact ? null : (
            <div className="mt-3 flex gap-1.5 px-1" data-nav-fold-all>
              <button type="button" onClick={() => setAll(true)} className="min-h-8 flex-1 rounded-lg border border-white/[0.08] bg-white/[0.05] px-2 text-[12px] font-semibold text-[#9A9DC4] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF]">{tw("openAll")}</button>
              <button type="button" onClick={() => setAll(false)} className="min-h-8 flex-1 rounded-lg border border-white/[0.08] bg-white/[0.05] px-2 text-[12px] font-semibold text-[#9A9DC4] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF]">{tw("closeAll")}</button>
            </div>
          )}
          <span className="min-h-5 flex-1" />
          {nav.setup ? sideLink(nav.setup) : null}
          {/* "Nur fuer dich": gehoert zum Konto, nicht zum Programm - farblich abgesetzt, damit man es nicht fuer die Arbeit der Organisation haelt. */}
          <div data-nav-personal className={`mt-3 flex flex-col gap-0.5 rounded-xl border border-[#B9A6FF]/30 bg-[#B9A6FF]/10 ${compact ? "p-1" : "px-1.5 pb-1.5 pt-2.5"}`}>
            {compact ? null : (
              <>
                <p className="mx-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#CFC2FF]">{tw("groups.personal")}</p>
                <p className="mx-2 mb-1.5 text-xs leading-[1.45] text-[#B4B7DA]">{tw("personalHint")}</p>
              </>
            )}
            {nav.personal.map((item) => (
              <div key={item.key}>{sideLink(item)}</div>
            ))}
            {compact ? null : <Link href="/advisor/seitenleiste" className="flex min-h-10 items-center rounded-[10px] px-3 text-[14px] font-medium text-[#C8CAE8] hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF]">{tw("customize")}</Link>}
          </div>
          {/* Nur zwischen 700 und 1099 Pixeln: die Leiste aus- und einklappen. */}
          <button
            type="button"
            onClick={rail.toggle}
            aria-expanded={rail.expanded}
            aria-label={rail.expanded ? tw("railCollapse") : tw("railExpand")}
            title={rail.expanded ? tw("railCollapse") : tw("railExpand")}
            className="mt-1 hidden min-h-[42px] items-center justify-center rounded-[10px] text-[#C8CAE8] hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6FF] min-[700px]:max-[1099px]:flex"
          >
            <span aria-hidden="true" className="text-lg font-bold">{rail.expanded ? "«" : "»"}</span>
          </button>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex min-h-16 items-center gap-2 border-b border-t-4 border-slate-200 bg-white px-3 py-2 print:hidden sm:gap-3 sm:px-5 min-[700px]:px-6" style={orgs.length > 1 && active ? { borderTopColor: color.dot } : { borderTopColor: "transparent" }}>
          <Link href="/advisor/dashboard" aria-label={t("logoLabel")} className="mr-1 shrink-0 min-[700px]:hidden">
            <BrandLogo className="h-7" priority sizes="112px" />
          </Link>
          {hasOrg && active ? (
            <Link
              href="/advisor/organisation"
              title={tw("org")}
              className={`${orgs.length > 1 ? "max-[699px]:hidden " : ""}inline-flex min-h-11 min-w-0 max-w-[40%] items-center gap-2 rounded-xl border px-3 text-[14px] font-semibold hover:brightness-95 sm:max-w-[16rem]`}
              style={{ background: color.soft, borderColor: color.dot, color: color.text }}
            >
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color.dot }} />
              <span className="min-w-0 truncate">{active.name}</span>
            </Link>
          ) : hasOrg ? (
            <Link href="/advisor/organisation" title={tw("org")} className="inline-flex min-h-11 min-w-0 max-w-[40%] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[14px] font-semibold text-slate-950 hover:bg-slate-50 sm:max-w-[16rem]">
              <span className="min-w-0 truncate">{orgLabel}</span>
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={tw("search.open")}
            className="ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 min-[1100px]:hidden"
          >
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="ml-2 hidden min-h-11 max-w-[28rem] flex-1 items-center gap-2.5 rounded-xl bg-[#F4F5FB] px-3.5 text-left text-[14.5px] text-slate-600 hover:bg-slate-100 min-[1100px]:flex"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="min-w-0 flex-1 truncate">{tw("search.placeholder")}</span>
            <kbd className="rounded-md border border-slate-300 px-1.5 text-xs font-semibold text-slate-600">⌘K</kbd>
          </button>
          <span className="hidden flex-1 min-[1100px]:block" />

          {hasOrg ? (
            <div ref={createRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setCreateOpen((open) => !open)}
                aria-expanded={createOpen}
                aria-haspopup="menu"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#6D49E0] px-3.5 text-[14.5px] font-semibold text-white hover:bg-[#5B36D6] sm:px-[18px]"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                <span className="hidden sm:inline">{tw("create.button")}</span>
                <span className="sr-only sm:hidden">{tw("create.button")}</span>
              </button>
              {createOpen ? (
                <div role="menu" aria-label={tw("create.menuLabel")} onClick={closeOnLink} className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_18px_40px_rgba(23,23,58,0.16)]">
                  <p className="mx-2.5 mb-1.5 mt-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-slate-600">{tw("create.title")}</p>
                  {creates.map((entry) => (
                    <Link key={entry.key} href={entry.href} role="menuitem" className="flex min-h-12 items-center gap-3 rounded-[10px] px-2.5 hover:bg-slate-50">
                      <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-violet-100 text-[13px] font-bold text-violet-800">{tw(`create.${entry.key}.label`).slice(0, 1)}</span>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-[14.5px] font-semibold text-slate-950">{tw(`create.${entry.key}.label`)}</span>
                        <span className="text-[12.5px] text-slate-600">{tw(`create.${entry.key}.hint`)}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <Link
            href="/messages"
            aria-label={`${tw("notifications")}${messagesCount > 0 ? ` (${messagesCount})` : ""}`}
            title={tw("notifications")}
            className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 ${pathname.startsWith("/messages") ? "bg-slate-100" : ""}`}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></svg>
            {messagesCount > 0 ? <span aria-hidden="true" className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-500" /> : null}
          </Link>
          <div className="hidden items-center gap-2 min-[700px]:flex">
            {slots.feedback}
            {slots.viewSwitch}
            {slots.language}
            {slots.profile}
          </div>
        </header>
        {/* Handy: wer in mehreren Programmen ist, wechselt hier direkt - eine eigene Zeile, in der Leiste ist kein Platz (am Rechner steht der Umschalter in der Seitenleiste). */}
        {hasOrg && active && orgs.length > 1 ? <div className="border-b border-slate-200 bg-white px-3 pb-2 min-[700px]:hidden">{programSwitcher("light")}</div> : null}

        <div id="workspace-content" className="min-w-0 flex-1 pb-24 min-[700px]:pb-0">
          <PinContext.Provider value={pinState}>{children}</PinContext.Provider>
          <SetupBar />
        </div>
      </div>

      <nav aria-label={tw("tabsLabel")} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white pb-[max(0.5rem,env(safe-area-inset-bottom))] print:hidden min-[700px]:hidden" style={{ gridTemplateColumns: `repeat(${phoneTabs.length + 1}, minmax(0, 1fr))` }}>
        {phoneTabs.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 text-[11.5px] ${active ? "font-bold text-[#5B36D6]" : "font-semibold text-slate-700"}`}
            >
              <WorkspaceIcon name={item.icon} size={22} />
              {label(item.key)}
              {item.badge ? <span aria-label={badgeLabel(item)} className="absolute right-[calc(50%-1.6rem)] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#6d49e0]" /> : null}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          className="flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold text-slate-700"
        >
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          {tw("more")}
        </button>
      </nav>

      {moreOpen ? (
        <div className="fixed inset-0 z-50 min-[700px]:hidden">
          <button type="button" aria-label={tw("moreClose")} onClick={() => setMoreOpen(false)} className="absolute inset-0 bg-[#14152B]/45" />
          <div ref={moreRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={tw("more")} className="absolute inset-x-0 bottom-0 top-16 flex flex-col overflow-hidden rounded-t-[26px] bg-white outline-none">
            <div
              className="relative flex touch-none items-center justify-center px-5 pb-2 pt-3"
              onTouchStart={(event) => { swipeStart.current = event.touches[0]?.clientY ?? null; }}
              onTouchEnd={(event) => {
                const start = swipeStart.current;
                swipeStart.current = null;
                if (start !== null && (event.changedTouches[0]?.clientY ?? start) - start > 50) setMoreOpen(false);
              }}
            >
              <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-slate-300" />
              <button type="button" onClick={() => setMoreOpen(false)} aria-label={tw("moreClose")} className="absolute right-2 top-1 grid h-11 w-11 place-items-center rounded-full text-slate-700 hover:bg-slate-100">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-8" onClick={closeOnLink}>
              {orgs.length > 1 ? <div className="mb-3 px-1">{programSwitcher("light")}</div> : null}
              <nav aria-label={tw("navLabel")} className="flex flex-col gap-0.5">
                {[nav.home, ...nav.pins, ...nav.groups.flatMap((group) => group.items), ...nav.personal, ...(nav.setup ? [nav.setup] : [])].filter((item, index, list) => list.findIndex((other) => other.key === item.key) === index).map((item) => {
                  const active = isActive(item);
                  const on = pinnedKeys.includes(item.key);
                  const full = !on && pinsFull;
                  const text = full ? tw("pin.full") : on ? tw("pin.unpin") : tw("pin.pin");
                  const mobileOpen = Boolean(item.children?.length) && isOpenIn(openState, `m:${item.key}`, active);
                  return (
                    <div key={item.key} className="flex flex-col gap-0.5">
                    <div className="flex items-center">
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-3 text-[15px] ${active ? "bg-violet-50 font-semibold text-violet-900" : "font-medium text-slate-900 hover:bg-slate-50"}`}
                      >
                        <WorkspaceIcon name={item.icon} size={20} />
                        <span className="flex-1">{label(item.key)}</span>
                        {item.badge ? <Count value={item.badge} label={badgeLabel(item)} /> : null}
                      </Link>
                      {item.children?.length ? foldButton(`m:${item.key}`, mobileOpen, label(item.key), "light") : null}
                      {pinnable(item) ? (
                        <form action={togglePinAction}>
                          <input type="hidden" name="key" value={item.key} />
                          <input type="hidden" name="backPath" value={here} />
            <input type="hidden" name="orgId" value={pinOrgId ?? ""} />
                          <button type="submit" disabled={full} aria-pressed={on} title={text} aria-label={`${text}: ${label(item.key)}`} className={`grid h-12 w-12 place-items-center rounded-xl disabled:opacity-40 ${on ? "text-violet-700" : "text-slate-500"}`}>
                            <PinIcon filled={on} size={18} />
                          </button>
                        </form>
                      ) : null}
                    </div>
                    {/* Am Handy derselbe Baum wie in der Leiste (17.12.2026). */}
                    {mobileOpen && item.children ? childTree(item.children, `m:${item.key}`, "light") : null}
                    </div>
                  );
                })}
                {nav.pinPages.map((page) => (
                  <div key={`mehr-page-${page.href}`}>{pagePinLink(page, "light")}</div>
                ))}
              </nav>
              <div className="mt-3 flex flex-col gap-1 border-t border-slate-200 pt-3">
                <Link href="/advisor/seitenleiste" className="flex min-h-12 items-center rounded-xl px-3 text-[15px] font-medium text-slate-900 hover:bg-slate-50">{tw("customize")}</Link>
                {slots.moreExtras}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {searchOpen ? <Palette entries={searchEntries} onClose={() => setSearchOpen(false)} /> : null}
    </div>
  );
}

type OrgColor = ReturnType<typeof orgColor>;

/** Das Programm, in dem man arbeitet: Name mit Farbpunkt; bei mehreren Programmen ein Umschalter. */
function ProgramSwitcher({ orgs, activeId, color, onSwitch, tone, label, compact = false }: { orgs: { id: string; name: string }[]; activeId: string; color: OrgColor; onSwitch: (id: string) => void; tone: "dark" | "light"; label: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const active = orgs.find((entry) => entry.id === activeId) ?? orgs[0];
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  // Tastatur im Menue: beim Oeffnen auf das gewaehlte Programm, Pfeile wechseln, Escape schliesst und kehrt zurueck.
  useEffect(() => {
    if (!open) return;
    const items = ref.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]');
    (ref.current?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ?? items?.[0])?.focus();
  }, [open]);
  const onMenuKey = (event: React.KeyboardEvent) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
      if (items.length === 0) return;
      event.preventDefault();
      const at = items.indexOf(document.activeElement as HTMLElement);
      items[(at + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
    }
  };
  const dark = tone === "dark";
  const body = (
    <>
      <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: color.dot }} />
      <span className="flex min-w-0 flex-1 flex-col text-left">
        {compact ? <span className="sr-only">{label}</span> : <span className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${dark ? "text-[#9A9DC4]" : "text-slate-600"}`}>{label}</span>}
        <span className="truncate text-[14.5px] font-semibold">{active.name}</span>
      </span>
    </>
  );
  const frame = `flex ${compact ? "min-h-11" : "min-h-12"} w-full items-center gap-2.5 rounded-xl px-3 ${dark ? "bg-white/[0.08] text-white" : "border border-slate-200 bg-white text-slate-950"}`;
  if (orgs.length < 2) return <div className={frame}>{body}</div>;
  return (
    <div ref={ref} className="relative" onKeyDown={onMenuKey}>
      <button ref={triggerRef} type="button" onClick={() => setOpen((current) => !current)} aria-haspopup="menu" aria-expanded={open} className={`${frame} ${dark ? "hover:bg-white/[0.12]" : "hover:bg-slate-50"}`}>
        {body}
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open ? (
        <div role="menu" className={`absolute z-50 mt-1.5 rounded-xl ${compact ? "left-0 w-[min(18rem,calc(100vw-1.5rem))]" : "inset-x-0"} border border-slate-200 bg-white p-1.5 text-slate-950 shadow-[0_18px_40px_rgba(23,23,58,0.2)]`}>
          {orgs.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              role="menuitemradio"
              aria-checked={entry.id === activeId}
              onClick={() => {
                setOpen(false);
                if (entry.id !== activeId) onSwitch(entry.id);
              }}
              className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[14.5px] ${entry.id === activeId ? "bg-slate-100 font-semibold" : "hover:bg-slate-50"}`}
            >
              <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: orgColor(index).dot }} />
              <span className="min-w-0 flex-1 truncate">{entry.name}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Suche ueber die Bereiche und das, was man anlegen kann (⌘K). Keine Inhalte - das steht im Hinweis. */
export function Palette({ entries, onClose, ns = "navigation.workspace" }: { entries: { key: string; group: "stations" | "actions"; label: string; href: string; hint?: string }[]; onClose: () => void; ns?: "navigation.workspace" | "navigation.founder" }) {
  const tw = useTranslations(ns);
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(true, panelRef);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const needle = query.trim().toLowerCase();
  const hits = entries.filter((entry) => !needle || entry.label.toLowerCase().includes(needle) || (entry.hint ?? "").toLowerCase().includes(needle));
  const go = (href: string) => {
    onClose();
    router.push(href);
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh] print:hidden">
      <button type="button" aria-label={tw("search.close")} onClick={onClose} className="absolute inset-0 bg-[#14152B]/45" />
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={tw("search.label")} className="relative w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-[0_24px_60px_rgba(20,21,43,0.3)]">
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, hits.length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && hits[active]) {
              event.preventDefault();
              go(hits[active].href);
            }
          }}
          placeholder={tw("search.placeholder")}
          aria-label={tw("search.label")}
          className="min-h-14 w-full border-0 border-b border-slate-200 px-5 text-[16px] text-slate-950 outline-none"
        />
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {hits.length === 0 ? <li className="px-3 py-4 text-[14.5px] text-slate-700">{tw("search.none")}</li> : null}
          {hits.map((entry, index) => (
            <li key={entry.key}>
              <button
                type="button"
                onClick={() => go(entry.href)}
                onMouseEnter={() => setActive(index)}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] ${index === active ? "bg-violet-50 text-violet-950" : "text-slate-900"}`}
              >
                <span className="min-w-0 flex-1 truncate font-medium">{entry.label}</span>
                <span className="text-xs font-semibold uppercase tracking-[0.06em] text-slate-600">{tw(`search.${entry.group}`)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="border-t border-slate-100 px-5 py-2.5 text-[12.5px] text-slate-600">{tw("search.hint")}</p>
      </div>
    </div>
  );
}
