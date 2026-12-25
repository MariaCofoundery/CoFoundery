import type { Metadata, Viewport } from "next";
import "./globals.css";
import localFont from "next/font/local";
import { getDashboardRoleViews } from "@/features/dashboard/dashboardRoleData";
import { getIncomingOpenDiscoveryIntroRequestCount } from "@/features/discovery/discoveryIntroData";
import { getIncomingPendingConnectContactCount, getUnreadConnectMessageCount } from "@/features/connect/connectData";
import { countNewConnectSuggestions } from "@/features/connect/connectSuggestionData";
import { countPendingRecommendationConsents } from "@/features/recommendations/recommendationsData";
import { getPersonCore } from "@/features/profile/personCoreData";
import { getOwnProfileImage } from "@/features/profile/profileData";
import { getWaitingInAppNoticeCount } from "@/features/notifications/inAppNoticeData";
import { AppBadgeSync } from "@/features/notifications/AppBadgeSync";
import { WelcomeLetterGate } from "@/features/profile/WelcomeLetterGate";
import { ProductShell } from "@/features/navigation/ProductShell";
import { teamIdFromPath } from "@/features/align/alignModel";
import { LAST_PLACE_COOKIE } from "@/features/navigation/lastPlace";
import { getResearchConsentState } from "@/features/research/consent";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { ACTIVE_ORG_COOKIE, parseActiveOrg } from "@/features/advisor/activeOrg";
import { loadAllOrgPins, loadNavLayout } from "@/features/navigation/workspace/navPrefsData";
import type { OrgNavTeam, WorkspaceNavInput } from "@/features/navigation/workspace/workspaceNav";
import { loadOrgNavTeams } from "@/features/navigation/workspace/orgTeamNavData";
import { parseWorkContext, WORK_CONTEXT_COOKIE } from "@/features/navigation/workContext";
import { getRequestLocale } from "@/i18n/getLocale";
import { I18nProvider } from "@/i18n/I18nProvider";
import { getMessages } from "@/i18n/messages";
import { DEFAULT_PUBLIC_APP_ORIGIN, getPublicAppOrigin } from "@/lib/publicAppOrigin";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { PRODUCT_FULL_NAME, PRODUCT_NAME } from "@/features/brand";
import { redirect } from "next/navigation";
import { gateRedirect, isGatedPath, parseAccessGate, REQUEST_PATH_HEADER } from "@/features/moderation/accessGate";

// Eine Schrift fuer das ganze Tool (Designbefund 18.12.2026, Variante A): Schibsted Grotesk
// (SIL Open Font License 1.1, aus @fontsource-variable/schibsted-grotesk 5.3.1). Variabel 400-900,
// lokal ausgeliefert wie vorher - kein Aufruf an einen Schriftendienst. Spectral, Unbounded und Inter
// laedt nur noch die oeffentliche Startseite (src/app/(marketing)/layout.tsx), bis sie ihr eigenes Paket bekommt.
const schibsted = localFont({
  src: [
    { path: "./fonts/schibsted-grotesk-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "./fonts/schibsted-grotesk-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-schibsted",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getPublicAppOrigin() || DEFAULT_PUBLIC_APP_ORIGIN),
  title: `${PRODUCT_FULL_NAME} | Menschen, Fähigkeiten und Vorhaben zusammenbringen`,
  description:
    `${PRODUCT_FULL_NAME} hilft Mitgründer:innen, früh offen über Arbeitsweise, Erwartungen und Absprachen zu sprechen, bevor aus Reibung ein Problem wird. Ohne Score, ohne Typen.`,
  applicationName: PRODUCT_FULL_NAME,
  // Auf dem Startbildschirm eines iPhones ist unter dem Symbol nach etwa
  // zwoelf Zeichen Schluss. Ohne `title` stand dort der Seitentitel bis zum
  // ersten Abschneiden - also "CoFoundery Al...".
  appleWebApp: {
    capable: true,
    title: PRODUCT_NAME,
    statusBarStyle: "default",
  },
  // Die Symbole selbst liegen als Dateien: `src/app/icon.png` fuer den
  // Browser-Tab und `src/app/apple-icon.png` fuer den Startbildschirm. Next
  // verlinkt sie von dort aus selbst - hier nichts eintragen, sonst stehen
  // beide Wege im Kopf der Seite.
};

export const viewport: Viewport = {
  // Sobald diese Angabe existiert, ersetzt sie die Voreinstellung von Next
  // vollstaendig - width und initialScale muessen deshalb mit dabei stehen.
  width: "device-width",
  initialScale: 1,
  // Kein maximumScale und kein userScalable: false. Das Wegnehmen der
  // Zwei-Finger-Vergroesserung ist auf Telefonen eine verbreitete Unsitte und
  // schliesst Menschen aus, die vergroessern muessen.
  themeColor: "#eef3f9",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Der oeffentliche Blog (Hinweis aus der Middleware): ohne App-Huelle - kein Menue, keine Konto-Abfragen, keine App-Texte im Quelltext.
  // Das macht die Seiten schnell und klein, und sie sehen fuer Besucher:innen und Suchmaschinen gleich aus.
  if ((await headers()).get("x-blog-request") === "1") {
    const blogLocale = await getRequestLocale();
    return (
      <html lang={blogLocale} className={schibsted.variable}>
        <body>
          <I18nProvider locale={blogLocale} messages={{}}>{children}</I18nProvider>
        </body>
      </html>
    );
  }

  // Sprache, Cookie und Anmeldung sind voneinander unabhaengig und laufen
  // gleichzeitig. `getRequestUser` oeffnet seinen Client selbst; der Netzwerkgang
  // zum Auth-Server ist der laengste Schritt und soll nicht hinter den beiden
  // anderen warten.
  const [locale, cookieStore, userResult] = await Promise.all([
    getRequestLocale(),
    cookies(),
    getRequestUser(),
  ]);
  const messages = getMessages(locale);
  // Nur die Leiste liest diesen Wert - zuletzt genutzter Arbeitskontext, keine Berechtigung.
  const storedWorkContext = parseWorkContext(cookieStore.get(WORK_CONTEXT_COOKIE)?.value);
  const supabase = await createClient();
  const {
    data: { user },
  } = userResult;

  // Nur fuer die Darstellung des Menueeintrags "Admin". Wer es nicht ist oder wenn die
  // Abfrage scheitert, sieht ihn nicht; der Zugang selbst liegt auf den Admin-Seiten.
  // Die Zahl am Menuepunkt (neues Feedback plus offene Meldungen) wird nur fuer
  // Admins gefragt. BEIDE LAUFEN NEBEN DEN UEBRIGEN ABFRAGEN UNTEN: Bis zum
  // 29.10.2026 standen sie davor und liessen jede Seite eines Admins auf zwei
  // Datenbankgaenge nacheinander warten, bevor irgendetwas anderes begann.
  // Moderator:innen ohne Admin-Rolle (20270628120000) bekommen einen eigenen Menuepunkt "Moderation"; gefragt wird nur,
  // wer kein Admin ist, und erst danach.
  const adminState: Promise<{ isPlatformAdmin: boolean; adminAttentionCount: number; isModerator: boolean }> = user?.id
    ? Promise.resolve(supabase.rpc("is_platform_admin"))
        .then(({ data }) => data === true)
        .catch(() => false)
        .then(async (isPlatformAdmin) => ({
          isPlatformAdmin,
          adminAttentionCount: isPlatformAdmin
            ? await Promise.resolve(supabase.rpc("admin_attention_count"))
                .then(({ data }) => (typeof data === "number" ? data : 0))
                .catch(() => 0)
            : 0,
          isModerator: isPlatformAdmin
            ? false
            : await Promise.resolve(supabase.rpc("is_platform_moderator"))
                .then(({ data }) => data === true)
                .catch(() => false),
        }))
    : Promise.resolve({ isPlatformAdmin: false, adminAttentionCount: 0, isModerator: false });

  // Tuer Fachleute (20270701120000): Der Menuepunkt "Unterstuetzung" erscheint erst, wenn das Tor offen ist (Admins frueher,
  // fuer den Probelauf). Laeuft neben den anderen Abfragen.
  const expertsDoorPromise: Promise<boolean> = user?.id
    ? Promise.resolve(supabase.rpc("get_experts_door_open")).then(({ data }) => data === true).catch(() => false)
    : Promise.resolve(false);
  // Angebote von Made2Found (20270709120000): eigene Tuer, laeuft ebenfalls daneben.
  const offersDoorPromise: Promise<boolean> = user?.id
    ? Promise.resolve(supabase.rpc("get_offers_door_open")).then(({ data }) => data === true).catch(() => false)
    : Promise.resolve(false);

  // Kodex-Pflicht und Sperre (20270628120000): Auf den Seiten der App fragt der Aufbau einmal, ob das Konto gesperrt ist und
  // ob es den Kodex in der geltenden Fassung bestaetigt hat. Laeuft neben allem anderen; ausgewertet wird unten, bevor
  // etwas gezeichnet wird.
  const requestPath = (await headers()).get(REQUEST_PATH_HEADER) ?? "";
  const accessGatePromise = user && isGatedPath(requestPath)
    ? Promise.resolve(supabase.rpc("get_my_access_gate")).then(({ data, error }) => (error ? null : parseAccessGate(data))).catch(() => null)
    : Promise.resolve(null);

  // Zahl am App-Symbol (20270510120000): ob die Person sie will. Keine Zeile heisst ja. Startet vor dem grossen
  // Warten, damit es nebenher laeuft.
  const badgeEnabledPromise: Promise<boolean> = user
    ? Promise.resolve(supabase.from("notification_delivery_prefs").select("badge").maybeSingle())
        .then(({ data }) => (data as { badge?: boolean } | null)?.badge !== false)
        .catch(() => true)
    : Promise.resolve(true);

  // ALLES LAEUFT GLEICHZEITIG (07.12.2026): Frueher standen sechs Abfragen NACH der grossen Gruppe und wurden einzeln abgewartet - jede ein
  // eigener Netzwerkweg zur Datenbank, bei jeder Seite. Gemessen: Die Startseite wartete rund 33 Mal hintereinander. Jetzt starten die Abfragen,
  // die von Rolle, Forschungsstand oder Connect abhaengen, sobald ihre Voraussetzung da ist, und laufen neben allem anderen.
  const emptyRoleViews = {
    hasFounder: false,
    hasAdvisor: false,
    roles: [],
    advisorOrgNames: [] as string[],
    advisorSoloOrg: false,
    advisorOrgList: [] as { id: string; name: string }[],
  };
  const roleViewsPromise = user ? getDashboardRoleViews(user.id).catch(() => emptyRoleViews) : Promise.resolve(emptyRoleViews);
  // NICHT "undecided": Ein Lesefehler ist keine fehlende Entscheidung.
  const researchConsentPromise = !user
    ? Promise.resolve("undecided" as const)
    : getResearchConsentState(supabase as unknown as SupabaseClient, user.id).catch(() => "unknown" as const);
  const hasConnectPromise: Promise<boolean> = user
    ? Promise.resolve(supabase.rpc("is_network_member")).then(({ data }) => data === true).catch(() => false)
    : Promise.resolve(false);

  // "Programm" steht im Menue nur, wenn ein eigenes Team in einem Programm ist oder dazu eingeladen
  // wurde (seit 04.11.2026). Den Programmcode traegt man sonst ueber die Teamseite ein.
  // Teamraum-Chat (20270321120000): ungelesene Nachrichten fuer den Menuepunkt "Organisation".
  const advisorChatUnreadPromise: Promise<number> = roleViewsPromise.then((views) =>
    user && views.hasAdvisor
      ? Promise.resolve(supabase.rpc("count_my_unread_org_chats"))
          .then(({ data }) => (typeof data === "number" ? data : 0))
          .catch(() => 0)
      : 0,
  );
  // Die eigene Seitenleiste (20270331120000): ausgeblendet und Reihenfolge je Person, nur fuer den Advisor-Arbeitsbereich.
  // Der Schnellzugriff gehoert je Organisation dazu (20270623120000): alle eigenen, die Leiste zeigt nur den der gewaehlten Organisation.
  const advisorNavPrefsPromise: Promise<WorkspaceNavInput | null> = roleViewsPromise.then((views) =>
    user && views.hasAdvisor
      ? Promise.all([loadNavLayout(supabase), loadAllOrgPins(supabase)])
          .then(([layout, orgPins]) => (layout || Object.keys(orgPins).length > 0 ? { hidden: layout?.hidden ?? [], order: layout?.order ?? [], orgPins } : null))
          .catch(() => null)
      : null,
  );
  // Die Frage nach der Forschung kommt hoechstens EINMAL je Konto (20270403120000): Wurde sie schon gezeigt, bleibt das
  // Fenster zu - auch ohne Antwort. Ein Lesefehler zaehlt als "schon gefragt": nicht fragen ist der harmlosere Fehler.
  const researchPromptSeenPromise: Promise<boolean> = researchConsentPromise.then((state) =>
    user && state === "undecided"
      ? Promise.resolve(supabase.from("research_consent_prompt_seen").select("user_id").maybeSingle())
          .then(({ data, error }) => (error ? true : Boolean(data)))
          .catch(() => true)
      : true,
  );
  // Dasselbe fuer die Founder-Ansicht (20270402120000): die eigene Leiste fuer Start, Align, Find, Connect, Events.
  const founderNavPrefsPromise = roleViewsPromise.then((views) =>
    user && views.hasFounder
      ? Promise.resolve(supabase.from("founder_nav_prefs").select("hidden, item_order").maybeSingle())
          .then(({ data }) => (data ? { hidden: (data.hidden as string[]) ?? [], order: (data.item_order as string[]) ?? [] } : null))
          .catch(() => null)
      : null,
  );
  // Das zuletzt benutzte Team fuer "Wir" und "Unser Vorhaben" in der zweiten Reihe von Align: der gemerkte Ort der
  // App, sonst die juengste Mitgliedschaft. Ohne Team fuehren beide zur Teamliste.
  const alignTeamIdPromise: Promise<string | null> = roleViewsPromise.then((views) =>
    user && views.hasFounder
      ? (teamIdFromPath(cookieStore.get(LAST_PLACE_COOKIE)?.value) ??
          Promise.resolve(
            supabase.from("founder_team_members").select("team_id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
          )
            .then(({ data }) => (data?.[0]?.team_id as string | undefined) ?? null)
            .catch(() => null))
      : null,
  );
  // Begleiter-Leiste (17.12.2026): je Organisation die Teams mit ihren Reitern, parallel zu allem anderen.
  const advisorOrgTeamsPromise: Promise<Record<string, OrgNavTeam[]>> = roleViewsPromise.then((views) =>
    user && views.hasAdvisor && (views.advisorOrgList ?? []).length > 0 ? loadOrgNavTeams(supabase, views.advisorOrgList ?? []).catch(() => ({})) : {},
  );
  // Die eigenen Teams fuer die Teamauswahl unter "Wir" und welche davon in einem Programm sind (Founder-Leiste, seit 17.12.2026).
  // Starten sofort mit der Rolle und laufen neben allem anderen.
  const founderTeamsPromise: Promise<{ id: string; name: string | null }[]> = roleViewsPromise.then((views) =>
    user && views.hasFounder
      ? Promise.resolve(supabase.from("founder_team_members").select("team_id").eq("user_id", user.id))
          .then(async ({ data }) => {
            const ids = ((data ?? []) as { team_id: string }[]).map((row) => row.team_id);
            if (ids.length === 0) return [];
            const { data: teams } = await supabase.from("founder_teams").select("id, name, created_at").in("id", ids).order("created_at", { ascending: true });
            return ((teams ?? []) as { id: string; name: string | null }[]).map((team) => ({ id: team.id, name: team.name?.trim() || null }));
          })
          .catch(() => [])
      : [],
  );
  const programTeamIdsPromise: Promise<string[]> = roleViewsPromise.then((views) =>
    user && views.hasFounder
      ? Promise.resolve(supabase.rpc("get_my_team_programs"))
          .then(({ data }) => [...new Set(((data ?? []) as { team_id?: string }[]).map((row) => row.team_id).filter((id): id is string => typeof id === "string"))])
          .catch(() => [])
      : [],
  );
  // Empfehlungen, die auf die Zustimmung dieser Person warten (nur mit Connect-Zugang).
  const pendingRecommendationCountPromise: Promise<number> = hasConnectPromise.then((connected) =>
    user && connected ? countPendingRecommendationConsents(supabase as unknown as SupabaseClient, user.id).catch(() => 0) : 0,
  );

  const [
    roleViews,
    personCore,
    profileImage,
    hasConnect,
    hasConnectAccount,
    incomingOpenRequestCount,
    incomingConnectContactCount,
    unreadConnectMessageCount,
    waitingNoticeCount,
    researchConsentState,
    newConnectSuggestionCount,
    advisorChatUnread,
    advisorNavPrefs,
    researchPromptSeen,
    founderNavPrefs,
    alignTeamId,
    pendingRecommendationCount,
  ] = user
    ? await Promise.all([
        roleViewsPromise,
        getPersonCore(supabase, user.id).catch(() => null),
        getOwnProfileImage(supabase, user.id).catch(() => ({ avatarId: null, imageUrl: null })),
        hasConnectPromise,
        Promise.resolve(supabase.rpc("has_network_account")).then(({ data }) => data === true).catch(() => false),
        getIncomingOpenDiscoveryIntroRequestCount(user.id).catch(() => 0),
        getIncomingPendingConnectContactCount(supabase, user.id).catch(() => 0),
        getUnreadConnectMessageCount(supabase).catch(() => 0),
        getWaitingInAppNoticeCount(supabase).catch(() => 0),
        researchConsentPromise,
        // DIE EINZIGE STELLE, AN DER EIN VORSCHLAG SICH BEMERKBAR MACHEN
        // KANN: Es geht ausdruecklich nichts per Mail hinaus. Die Zahl stand
        // bis zum 30.09.2026 an der eigenen Reihe in Connect; seit die Ziele
        // in der Leiste stehen, steht sie dort.
        countNewConnectSuggestions(supabase as unknown as SupabaseClient).catch(() => 0),
        advisorChatUnreadPromise,
        advisorNavPrefsPromise,
        researchPromptSeenPromise,
        founderNavPrefsPromise,
        alignTeamIdPromise,
        pendingRecommendationCountPromise,
      ])
    : [
        emptyRoleViews,
        null,
        { avatarId: null, imageUrl: null },
        false,
        false,
        0,
        0,
        0,
        0,
        "undecided" as const,
        0,
        0,
        null,
        true,
        null,
        null,
        0,
      ];
  const gateTarget = gateRedirect(requestPath, await accessGatePromise);
  if (gateTarget) redirect(gateTarget);
  const { isPlatformAdmin, adminAttentionCount, isModerator } = await adminState;
  const expertsDoorOpen = await expertsDoorPromise;
  const offersDoorOpen = await offersDoorPromise;
  const [founderTeams, programTeamIds, advisorOrgTeams] = await Promise.all([founderTeamsPromise, programTeamIdsPromise, advisorOrgTeamsPromise]);
  // Der Kern ist die einzige Datenquelle fuer den Namen; vorher konkurrierten
  // hier profiles und network_profiles. Die beiden Auth-Metadaten-Stufen und
  // das E-Mail-Praefix bleiben als reine Anzeige-Rueckfaelle fuer Menschen,
  // die noch nichts eingetragen haben - sie werden nie in den Kern geschrieben.
  const displayName =
    personCore?.display_name?.trim() ||
    user?.user_metadata?.display_name?.trim() ||
    user?.user_metadata?.full_name?.trim() ||
    user?.email?.split("@")[0] ||
    null;

  return (
    <html lang={locale} className={schibsted.variable}>
      <body>
        <I18nProvider locale={locale} messages={messages}>
          <ProductShell
            hasFounder={roleViews.hasFounder}
            hasAdvisor={roleViews.hasAdvisor}
            advisorOrgNames={roleViews.advisorOrgNames ?? []}
            advisorSoloOrg={roleViews.advisorSoloOrg ?? false}
            advisorOrgList={roleViews.advisorOrgList ?? []}
            activeOrgId={parseActiveOrg(cookieStore.get(ACTIVE_ORG_COOKIE)?.value)}
            advisorNavPrefs={advisorNavPrefs}
            founderNavPrefs={founderNavPrefs}
            hasConnect={hasConnect}
            hasConnectAccount={hasConnectAccount}
            alignTeamId={alignTeamId}
            founderTeams={founderTeams}
            advisorOrgTeams={advisorOrgTeams}
            programTeamIds={programTeamIds}
            advisorChatUnread={advisorChatUnread}
            displayName={displayName}
            avatarId={profileImage.avatarId}
            avatarImageUrl={profileImage.imageUrl}
            incomingOpenRequestCount={incomingOpenRequestCount}
            incomingConnectContactCount={incomingConnectContactCount}
            newConnectSuggestionCount={newConnectSuggestionCount}
            pendingRecommendationCount={pendingRecommendationCount}
            unreadConnectMessageCount={unreadConnectMessageCount}
            waitingNoticeCount={waitingNoticeCount}
            researchConsentState={researchConsentState}
            researchPromptSeen={researchPromptSeen}
            isPlatformAdmin={isPlatformAdmin}
            isModerator={isModerator}
            expertsDoorOpen={expertsDoorOpen}
            offersDoorOpen={offersDoorOpen}
            adminAttentionCount={adminAttentionCount}
            storedWorkContext={storedWorkContext}
          >
            {children}
          </ProductShell>
          {user?.id ? <AppBadgeSync count={waitingNoticeCount} enabled={await badgeEnabledPromise} /> : null}
          {user?.id ? <WelcomeLetterGate client={supabase as unknown as SupabaseClient} userId={user.id} /> : null}
        </I18nProvider>
      </body>
    </html>
  );
}
