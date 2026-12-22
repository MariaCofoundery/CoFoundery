import { loadTeamJourneyStatus } from "@/features/teams/TeamJourneyStatus";
import { testProjectHref } from "@/features/testProject/testProjectModel";
import { getCheckInCardState } from "@/features/checkIn/checkInData";
import { checkInHref } from "@/features/checkIn/checkInModel";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getPresentationLocale } from "@/i18n/presentationLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { ReadMyMindHomebaseCard } from "@/features/collaborationLab/ReadMyMindHomebaseCard";
import { FounderInTheWildHomebaseCard } from "@/features/founderInTheWild/FounderInTheWildHomebaseCard";
import { FounderLibraryHomebaseCard } from "@/features/founderLibrary/FounderLibraryHomebaseCard";
import { TeamPageHeader } from "@/features/teams/TeamPageHeader";
import { TeamOverview } from "@/features/teams/TeamOverview";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listTeamInviteLinks } from "@/features/teams/inviteLinks/inviteLinkData";
import { TeamInviteLinks } from "@/features/teams/inviteLinks/TeamInviteLinks";
import { TeamGlance } from "@/features/teams/TeamGlance";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import { loadTeamGlance } from "@/features/teams/teamGlanceData";
import type { AppLocale } from "@/i18n/config";
import { IconTile } from "@/features/ui/Icons";
import { TeamShareCard } from "@/features/teams/TeamShareCard";
import { TradeoffsTeamCard } from "@/features/modules/ui/TradeoffsTeamCard";
import { LeaveTeamSection } from "@/features/teams/LeaveTeamSection";
import { financingHref } from "@/features/financing/financingModel";
import { TeamDepartureCard } from "@/features/teams/TeamDepartureCard";
import { getOpenTeamDepartures } from "@/features/teams/teamDepartureData";
import { parseTeamReadiness } from "@/features/reporting/workstyle/teamReadiness";
import { FounderRelationshipAdvisorPanel } from "@/features/teams/FounderRelationshipAdvisorPanel";
import { ProgramConsentPending } from "@/features/advisor/ProgramConsentPending";
import { OpenSetupHints } from "@/features/teams/OpenSetupHints";
import { TeamConversationNotes } from "@/features/teams/TeamConversationNotes";
import { getTeamProgramNotes } from "@/features/advisor/programNotesData";
import { getTeamSetupHints } from "@/features/teams/programSetupHintsData";
import { getMyTeamPrograms } from "@/features/advisor/teamProgramData";
import {
  getFounderTeamHomebase,
  type FounderTeamHomebase,
} from "@/features/teams/founderTeamHomebaseData";
import { getFounderSetup } from "@/features/teams/founderSetupData";
import { countFounderSetupStatuses } from "@/features/teams/founderSetupModel";
import { getFounderSetupAdvisorAccess } from "@/features/teams/founderSetupAdvisorAccessData";

type TeamHomebasePageProps = {
  params: Promise<{ teamId: string }>;
  searchParams?: Promise<{ teamfreigabe?: string; verlassen?: string; austritt?: string; link?: string }>;
};

const SECTION_CLASS =
  "rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_30px_rgba(15,23,42,0.04)] sm:p-6";
const CARD_CLASS = "flex h-full flex-col rounded-[24px] border border-[#e4e2f0] bg-white p-6";
const CARD_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] focus-visible:ring-offset-2";
const GROUP_TITLE_CLASS = "text-2xl font-semibold tracking-tight text-[#0b1f3a]";
const GROUP_TEXT_CLASS = "mt-1 max-w-3xl text-sm leading-6 text-slate-600";
const LINK_CLASS =
  "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2";

function memberNames(
  team: FounderTeamHomebase,
  fallback: (index: number) => string
) {
  return new Map(
    team.members.map((member, index) => [
      member.userId,
      member.displayName ?? fallback(index + 1),
    ])
  );
}

function pairName(
  userIds: [string, string],
  names: Map<string, string>,
  fallback: (index: number) => string
) {
  return userIds
    .map((userId, index) => names.get(userId) ?? fallback(index + 1))
    .join(" & ");
}

export default async function TeamHomebasePage({ params, searchParams }: TeamHomebasePageProps) {
  const { teamId } = await params;
  const query = (await searchParams) ?? {};
  const supabase = await createClient();
  const {
    data: { user },
  } = await getRequestUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/teams/${teamId}`)}`);
  }

  const team = await getFounderTeamHomebase(teamId, user.id, supabase);
  if (!team) return <TeamUnavailable teamId={teamId} />;
  // EINE WELLE statt zwoelf Wartestellen (07.12.2026): Vorher wartete die Seite nacheinander auf Programme, Setup, Labor, Testprojekte, Austritte,
  // Check-in, Texte und die Uebersicht - gemessen 19 Stufen. Nichts davon haengt vom anderen ab ausser dem, was hier verkettet ist.
  const homebaseTranslations = getTranslations("teams.homebase");
  const localePromise = getLocale();
  const setupPromise = getFounderSetup(teamId, user.id, supabase).catch(() => null);
  const labStatePromise = Promise.resolve(
    team.alignment.length
      ? supabase.from("commitment_labs").select("relationship_id").in("relationship_id", team.alignment.map((entry) => entry.relationshipId))
      : { data: [], error: null },
  );
  // Offene Hinweise der Begleitung (09.12.2026): auch auf der Teamseite, nicht erst im Founder Setup. Startet neben der Welle unten.
  const openHintKeysPromise = getTeamSetupHints(supabase, teamId)
    .then((hints) => Array.from(new Set(hints.filter((hint) => !hint.resolved).map((hint) => hint.itemKey))))
    .catch(() => [] as string[]);
  // Zettel, die die Begleitung fuers Team sichtbar gemacht hat (09.12.2026).
  const conversationNotesPromise = getTeamProgramNotes(supabase, teamId).catch(() => []);
  // Einladungslinks des Teams (20270624120000): offen, eingeloest, zurueckziehen.
  const inviteLinksPromise = listTeamInviteLinks(supabase as unknown as SupabaseClient, teamId).catch(() => []);
  // Gesperrte oder ausgeschlossene Mitglieder (20270702120000): nur "gerade nicht verfuegbar", ohne Grund oder Dauer.
  const unavailablePromise = Promise.resolve(supabase.rpc("get_team_unavailable_members", { p_team_id: teamId }))
    .then(({ data, error }) => new Set(!error && Array.isArray(data) ? data.filter((id): id is string => typeof id === "string") : []))
    .catch(() => new Set<string>());
  const [
    myTeamPrograms,
    setup,
    setupAdvisorAccess,
    labStateResult,
    shareReadinessResult,
    labCompletionResults,
    testProjectResult,
    openDepartures,
    locale,
    [t, commitmentT, testProjectT, checkInT, setupT, departureT, financingT],
    checkInCard,
    journey,
    glance,
  ] = await Promise.all([
    getMyTeamPrograms(supabase).catch(() => [] as Awaited<ReturnType<typeof getMyTeamPrograms>>),
    // Das bestehende Setup-Readmodel - dieselbe Quelle wie die Setup-Seite.
    // Nicht lesbar heisst "Status nicht verfuegbar", nicht "offen".
    setupPromise,
    getFounderSetupAdvisorAccess(teamId, supabase),
    labStatePromise,
    // Phase 11.7B: eigene Teamfreigabe (und Bestand) - nur Wahrheitswerte.
    supabase.rpc("get_workstyle_team_share_readiness", { p_team_id: teamId }),
    labStatePromise.then(async (labState) => {
      const rows = labState.error ? [] : ((labState.data ?? []) as Array<{ relationship_id: string }>);
      return Promise.all(
        rows.map(async (row) => ({
          relationshipId: row.relationship_id,
          result: await supabase.rpc("is_commitment_lab_complete", { p_relationship_id: row.relationship_id }),
        })),
      );
    }),
    // Testprojekt je Paar: nur laufend oder im Entwurf. Fehlt die Tabelle noch
    // (Migration nicht angewendet), bleibt die Karte beim Start-Knopf stehen.
    Promise.resolve(
      team.alignment.length
        ? supabase
            .from("relationship_test_projects")
            .select("relationship_id, status")
            .in("relationship_id", team.alignment.map((entry) => entry.relationshipId))
            .in("status", ["draft", "active"])
        : { data: [], error: null },
    ),
    getOpenTeamDepartures(team.id, supabase).catch(() => []),
    localePromise,
    Promise.all([
      homebaseTranslations,
      getTranslations("teams.commitmentLab"),
      getTranslations("teams.testProject"),
      getTranslations("teams.checkIn"),
      getTranslations("teams.setup"),
      getTranslations("teams.departure"),
      getTranslations("teams.financing"),
    ]),
    setupPromise.then((loaded) => (loaded ? getCheckInCardState(teamId, loaded.items, supabase).catch(() => null) : null)),
    setupPromise.then((loaded) => loadTeamJourneyStatus({ teamId: team.id, userId: user.id, client: supabase, setup: loaded })),
    Promise.all([homebaseTranslations, localePromise]).then(([homebaseT, loadedLocale]) =>
      loadTeamGlance({ client: supabase, teamId: team.id, userId: user.id, locale: loadedLocale as AppLocale, unnamed: homebaseT("glance.unnamed") }),
    ),
  ]);
  const shareReadiness = parseTeamReadiness(shareReadinessResult.data);
  const viewerShare = shareReadiness?.members.find((member) => member.is_viewer);
  const teamShareActive = Boolean(shareReadiness?.viewer_team_share);
  const labRows = labStateResult.error
    ? []
    : ((labStateResult.data ?? []) as Array<{ relationship_id: string }>);
  const startedLabRelationships = new Set(labRows.map((row) => row.relationship_id));
  const completedLabRelationships = new Set(
    labCompletionResults.flatMap(({ relationshipId, result }) =>
      !result.error && result.data ? [relationshipId] : []
    )
  );
  const openTestProjects = new Map(
    testProjectResult.error
      ? []
      : ((testProjectResult.data ?? []) as Array<{ relationship_id: string; status: string }>).map(
          (row) => [row.relationship_id, row.status] as const
        )
  );

  /**
   * Ein Paar, das gerade erst zusammengefunden hat.
   *
   * Absichtlich nur aus dem, was diese Seite ohnehin weiss: kein Report, kein
   * Setup begonnen, kein Lab gestartet. Eine feinere Empfehlung waere geraten -
   * und ein falscher Rat ist schlechter als keiner.
   */
  const isNewPair =
    team.members.length === 2 &&
    team.alignment.every((entry) => !entry.matchingReport && !entry.classicReport) &&
    !setup?.started &&
    startedLabRelationships.size === 0;

  const fallback = (index: number) => t("founders.fallback", { index });
  const names = memberNames(team, fallback);
  const founderNames = team.members.map(
    (member, index) => names.get(member.userId) ?? fallback(index + 1)
  );
  const title = team.name ?? founderNames.join(" + ");
  const context =
    team.teamContext === "existing_team"
      ? t("context.existingTeam")
      : t("context.preFounder");
  const pendingSetupAdvisorTask = setupAdvisorAccess.find(
    (entry) => Boolean(entry.grantId) && !entry.accessActive && !entry.consentedFounderUserIds.includes(user.id)
  );
  // Dieselbe Zaehlung wie auf der Setup-Seite - keine eigene Ableitung, kein
  // Nenner, kein Prozentwert.
  const setupCounts = setup?.started ? countFounderSetupStatuses(setup) : null;
  const rosterChanged = Boolean(setup?.items.some((item) => item.rosterConfirmationMissing));
  const isPairTeam = team.members.length === 2;
  // Nur verbundene Begleitung aus dem bestehenden Paar-Reader - keine neue
  // Advisor-Abfrage, keine Ableitung aus Rollen.
  const linkedAdvisors = [
    ...new Set(
      team.advisors
        .filter((advisor) => advisor.status === "linked")
        .flatMap((advisor) => (advisor.advisorName?.trim() ? [advisor.advisorName.trim()] : []))
    ),
  ];

  const team64 = encodeURIComponent(team.id);
  const waitingCount = (teamShareActive ? 0 : 1) + (pendingSetupAdvisorTask ? 1 : 0) + (rosterChanged ? 1 : 0);
  const QUIET_LINK =
    "mt-auto inline-flex min-h-11 items-center justify-center self-start rounded-xl bg-[#f1f0f7] px-[18px] text-[15px] font-semibold text-[#0b1f3a] transition hover:bg-[#e9e7f4]";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
      {/* -----------------------------------------------------------------
          SEIT 04.11.2026: KERN, ERGAENZUNG, HINTERGRUND (Entwurf "Teamseite, Profil, Menü").

          Oben der Teamkopf mit dem naechsten Schritt und "Euer Weg". Darunter, nur wenn etwas offen
          ist, "Wartet auf euch". Dann die drei Grundlagen (Zusammenspiel, Vorhaben, Founder Setup)
          als grosse Karten, "Im Alltag" (Testprojekt, Check-in), "Wenn ihr mögt" als kleine Karten
          und ganz unten eingeklappt: Uebungen zu zweit, fruehere Auswertungen, Teamfreigabe.
          ----------------------------------------------------------------- */}
      <TeamPageHeader teamId={teamId} active="overview" title={title} eyebrow={t("eyebrow")} hideTitle />
      {/* Programm-Zustimmung, die noch fehlt (05.12.2026) - nur fuer dieses Team. */}
      <div className="mt-3 empty:hidden"><ProgramConsentPending programs={myTeamPrograms} teamId={teamId} /></div>
      <OpenSetupHints teamId={teamId} itemKeys={await openHintKeysPromise} />
      <TeamConversationNotes notes={await conversationNotesPromise} locale={locale as AppLocale} teamId={teamId} topicLabel={(key) => setupT(`items.${key}.title`)} />

      <TeamOverview
        teamId={team.id}
        title={title}
        teamName={team.name}
        teamDescription={team.description ?? null}
        nameChange={team.nameChange ?? null}
        members={await unavailablePromise.then((unavailable) =>
          team.members.map((member, index) => ({
            userId: member.userId,
            displayName: founderNames[index],
            avatarId: member.avatarId,
            avatarUrl: member.avatarUrl,
            unavailable: unavailable.has(member.userId),
          })),
        )}
        journey={journey}
        canInvite={team.members.length < 4}
      />
      {/* Nach einem Austritt: die Verbleibenden entscheiden gemeinsam, wie es weitergeht. */}
      <TeamDepartureCard
        teamId={team.id}
        currentUserId={user.id}
        members={team.members.map((member, index) => ({ userId: member.userId, displayName: founderNames[index] }))}
        departures={openDepartures}
      />
      {query.austritt ? (
        <p role="status" className="mt-3 rounded-control bg-page px-4 py-3 text-small text-ink-soft">
          {departureT(query.austritt === "aufgeloest" ? "dissolvedFeedback" : query.austritt === "weiter" ? "continueFeedback" : query.austritt === "gespeichert" ? "savedFeedback" : "error")}
        </p>
      ) : null}
      {linkedAdvisors.length > 0 ? (
        <p className="mt-3 text-body text-muted">{t("header.advisors", { names: linkedAdvisors.join(", ") })}</p>
      ) : null}
      <TeamInviteLinks
        teamId={team.id}
        links={await inviteLinksPromise}
        memberNames={Object.fromEntries(team.members.map((member, index) => [member.userId, founderNames[index]]))}
        locale={locale === "en" ? "en" : "de"}
        canInvite={team.members.length < 4}
        error={query.link === "fehler"}
      />

      {/* WARTET AUF EUCH: nur, wenn jemand etwas tun muss. Die Teamfreigabe steht hier, solange sie
          fehlt - ohne sie gibt es kein Zusammenspiel. Steht sie, liegt sie eingeklappt unten. */}
      {waitingCount > 0 ? (
        <section aria-labelledby="team-waiting-title" className="mt-5 rounded-card border border-wait/20 bg-wait-soft p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <IconTile name="bell" tone="amber" />
            <h2 id="team-waiting-title" className="text-body font-semibold text-wait">{t("groups.waiting.title")}</h2>
          </div>
          <div className="mt-4 grid gap-3">
            {!teamShareActive ? (
              <TeamShareCard
                teamId={team.id}
                active={teamShareActive}
                legacyShared={Boolean(viewerShare?.shared_with_team && !viewerShare.team_share_active)}
                returnTo={`/teams/${team64}#teamfreigabe`}
                status={query.teamfreigabe ?? null}
              />
            ) : null}
            {pendingSetupAdvisorTask ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4">
                <div className="min-w-0">
                  <p className="text-body font-semibold text-ink">{t("setup.advisorTask.title")}</p>
                  <p className="mt-1 text-body text-muted">{t("setup.advisorTask.description")}</p>
                </div>
                <Link href={`/teams/${teamId}/setup#advisor-setup-access`} className={CARD_LINK_CLASS}>{t("setup.advisorTask.cta")}</Link>
              </div>
            ) : null}
            {rosterChanged ? (
              <p className="rounded-card bg-surface p-4 text-body text-ink-soft">{setupT("rosterChanged")}</p>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="mt-10 grid gap-12">
        {/* WIR AUF EINEN BLICK (30.11.2026): die Kurzfassung des Teams im Kartenstil des Ich-Profils; ersetzt die drei Grundlagen-Karten und das
            frühere Gesamtbild. Zusammenspiel, Fähigkeiten, Vorhaben, Werte, Stärken und Founder Setup - nur was alle geteilt haben. */}
        <section aria-labelledby="team-glance-title">
          <h2 id="team-glance-title" className={GROUP_TITLE_CLASS}>{t("glance.title")}</h2>
          <p className={GROUP_TEXT_CLASS}>{t("glance.text")}</p>
          <div className="mt-4">
            <TeamDepthNav teamId={team.id} current="short" locale={locale as AppLocale} />
          </div>
          <div className="mt-5">
            <TeamGlance
              data={glance}
              locale={locale as AppLocale}
              teamId={team.id}
              teamName={title}
              nextHref="#teamfreigabe"
              setup={{
                started: Boolean(setup?.started),
                summary: setupCounts
                  ? setupT("summary", {
                      clarified: setupCounts.clarified + setupCounts.documented + setupCounts.not_relevant,
                      discussing: setupCounts.discussing,
                      open: setupCounts.open,
                      pending: setupCounts.confirmation_pending,
                    })
                  : null,
                documentHref: setup?.started ? `/teams/${teamId}/setup/document` : null,
              }}
            />
          </div>
        </section>

        {/* IM ALLTAG: ausprobieren und dranbleiben. Das Testprojekt ist der konkreteste Weg, die
            Zusammenarbeit zu erproben; der Check-in haelt Vereinbarungen lebendig. */}
        <section id="im-alltag" aria-labelledby="team-everyday-title" className="scroll-mt-24">
          <h2 id="team-everyday-title" className={GROUP_TITLE_CLASS}>{t("groups.everyday.title")}</h2>
          <p className={GROUP_TEXT_CLASS}>{t("groups.everyday.text")}</p>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {team.alignment.length > 0 ? (
              <article className="card-lift flex flex-col gap-3 rounded-card border border-line bg-surface p-6" aria-labelledby="test-project-title">
                <div className="flex items-center justify-between gap-2"><IconTile name="flask" tone="amber" /></div>
                <h3 id="test-project-title" className="text-xl font-semibold leading-tight text-ink">{testProjectT("card.title")}</h3>
                <p className="text-body text-ink-soft">{testProjectT("card.description")}</p>
                <ul className="mt-auto grid gap-3">
                  {team.alignment.map((entry) => {
                    const state = openTestProjects.get(entry.relationshipId);
                    return (
                      <li key={entry.relationshipId} className={isPairTeam ? "flex flex-wrap items-center gap-3" : "flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"}>
                        <div>
                          {!isPairTeam ? (
                            <p className="text-small font-semibold text-ink">{commitmentT("pair", { names: pairName(entry.participantUserIds, names, fallback) })}</p>
                          ) : null}
                          {state ? <p className="mt-1 text-xs font-medium text-muted">{testProjectT(state === "active" ? "card.active" : "card.draft")}</p> : null}
                        </div>
                        <Link href={testProjectHref(teamId, entry.relationshipId)} className={QUIET_LINK.replace("mt-auto ", "")}>
                          {testProjectT(state ? "card.continue" : "card.start")}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </article>
            ) : null}
            <article className="card-lift flex flex-col gap-3 rounded-card border border-line bg-surface p-6" aria-labelledby="team-check-in-title">
              <div className="flex items-center justify-between gap-2"><IconTile name="clock" tone={checkInCard?.state === "due" ? "amber" : "blue"} /></div>
              <h3 id="team-check-in-title" className="text-xl font-semibold leading-tight text-ink">{checkInT("card.title")}</h3>
              <p className="text-body text-ink-soft">
                {checkInCard?.state === "open"
                  ? checkInT("card.running")
                  : checkInCard?.state === "due"
                    ? checkInT("card.dueNow")
                    : checkInCard?.state === "scheduled" && checkInCard.due
                      ? checkInT("card.dueOn", { date: new Intl.DateTimeFormat(getPresentationLocale(locale), { dateStyle: "medium" }).format(checkInCard.due) })
                      : checkInT("card.none")}
              </p>
              <Link href={checkInHref(teamId)} className={QUIET_LINK}>
                {checkInT(checkInCard?.state === "open" ? "card.open" : "card.start")}
              </Link>
            </article>
          </div>
        </section>

        {/* ERGAENZUNG: kleine Karten. Helfen bei einzelnen Fragen, sind aber kein Schritt. */}
        <section aria-labelledby="team-extras-title">
          <h2 id="team-extras-title" className={GROUP_TITLE_CLASS}>{t("groups.extras.title")}</h2>
          <p className={GROUP_TEXT_CLASS}>{t("groups.extras.text")}</p>
          {/* Durchsicht 30.11.2026: Werte, Stärken, Fähigkeiten und das Vorhaben stehen schon oben in "Wir auf einen Blick" - hier nicht ein
              zweites Mal (und das Vorhaben ist Kern, keine Ergänzung). Übrig bleiben die echten Ergänzungen, ohne Aufklapper. */}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <TradeoffsTeamCard client={supabase} teamId={teamId} memberCount={team.members.length} />
            <article className="card-lift flex flex-col gap-3 rounded-card border border-line bg-surface p-6" aria-labelledby="team-financing-title">
              <div className="flex items-center justify-between gap-2"><IconTile name="chart" tone="green" /></div>
              <h3 id="team-financing-title" className="text-xl font-semibold leading-tight text-ink">{financingT("card.title")}</h3>
              <p className="text-body text-ink-soft">{financingT("card.text")}</p>
              <Link href={financingHref(teamId)} className={QUIET_LINK}>{financingT("card.open")}</Link>
            </article>
            <FounderLibraryHomebaseCard teamId={teamId} />
            <article className="card-lift flex flex-col gap-3 rounded-card border border-line bg-surface p-6" aria-labelledby="team-ai-start-title">
              <div className="flex items-center justify-between gap-2"><IconTile name="flask" tone="teal" /></div>
              <h3 id="team-ai-start-title" className="text-xl font-semibold leading-tight text-ink">{t("extras.aiStart.title")}</h3>
              <p className="text-body text-ink-soft">{t("extras.aiStart.text")}</p>
              <Link href={`/teams/${team64}/ki-start`} className={QUIET_LINK}>{t("extras.aiStart.open")}</Link>
            </article>
            {/* Freiwillige Ergaenzung seit 02.12.2026, Beta: eigene Freigabe je Bereich, gegenseitig. Die Karte verlinkt nur, sie liest nichts. */}
            <article className="card-lift flex flex-col gap-3 rounded-card border border-line bg-surface p-6" aria-labelledby="team-emotional-title">
              <div className="flex items-center justify-between gap-2"><IconTile name="heart" tone="violet" /><span className="rounded-full bg-amber-100 px-2.5 py-[3px] text-micro font-semibold text-amber-900">{t("extras.emotional.beta")}</span></div>
              <h3 id="team-emotional-title" className="text-xl font-semibold leading-tight text-ink">{t("extras.emotional.title")}</h3>
              <p className="text-body text-ink-soft">{t("extras.emotional.text")}</p>
              <Link href={`/teams/${encodeURIComponent(teamId)}/emotionale-kompetenzen`} className={QUIET_LINK}>{t("extras.emotional.open")}</Link>
            </article>
            <article className="card-lift flex flex-col gap-3 rounded-card border border-line bg-surface p-6" aria-labelledby="team-program-title">
              <div className="flex items-center justify-between gap-2"><IconTile name="globe" tone="blue" /></div>
              <h3 id="team-program-title" className="text-xl font-semibold leading-tight text-ink">{t("extras.program.title")}</h3>
              <p className="text-body text-ink-soft">{t("extras.program.text")}</p>
              <Link href="/programm" className={QUIET_LINK}>{t("extras.program.open")}</Link>
            </article>
          </div>
        </section>

        {/* HINTERGRUND: eingeklappt, nie weg. */}
        <div className="grid gap-4">
          {/* VERTIEFEN: ausdruecklich zu zweit. Nur tatsaechlich vorhandene
              Paare - keine erfundenen Paarungen, keine neuen Relationships. */}
          <details id="team-deep-dives" className="scroll-mt-24 rounded-card border border-dashed border-line-strong bg-surface px-5 py-3">
            <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 [&::-webkit-details-marker]:hidden">
              <span className="flex">
                <IconTile name="chat" tone="pink" size="sm" />
                <span className="-ml-1.5 rounded-control ring-2 ring-white"><IconTile name="globe" tone="teal" size="sm" /></span>
                <span className="-ml-1.5 rounded-control ring-2 ring-white"><IconTile name="heart" tone="violet" size="sm" /></span>
              </span>
              <span className="text-base font-semibold text-ink">{t("deepen.summary")}</span>
              <span className="text-small text-muted">{t("deepen.summaryHint")}</span>
            </summary>
            <section className="mt-4 pb-3" aria-labelledby="team-deepen-title">
              <h2 id="team-deepen-title" className="sr-only">{t("groups.discover.title")}</h2>
              <p className="max-w-3xl text-body text-muted">{t("groups.discover.text")}</p>
              {isNewPair ? (
                <p className="mt-4 rounded-card border border-line bg-page px-5 py-4 text-body text-ink-soft">
                  {t("groups.whereToStart")}
                </p>
              ) : null}
              {isPairTeam ? (
                <p className="mt-4 text-small font-semibold text-ink">
                  {t("deepen.pair", { names: founderNames.join(" & ") })}
                </p>
              ) : (
                <p className="mt-4 max-w-3xl text-body text-muted">{t("deepen.twoOnly")}</p>
              )}

              <div className="mt-4 grid gap-4">
                {team.alignment.length > 0 ? (
                  <section className={CARD_CLASS} aria-labelledby="commitment-lab-title">
                    <h3 id="commitment-lab-title" className="text-base font-semibold text-ink">{commitmentT("title")}</h3>
                    <p className="mt-2 max-w-3xl text-body text-muted">{commitmentT("description")}</p>
                    <ul className="mt-4 grid gap-3">
                      {team.alignment.map((entry) => {
                        const participants = pairName(entry.participantUserIds, names, fallback);
                        const started = startedLabRelationships.has(entry.relationshipId);
                        const completed = completedLabRelationships.has(entry.relationshipId);
                        return (
                          <li
                            key={entry.relationshipId}
                            className={
                              // Im Zweierteam steht das Paar schon oben - dann
                              // keine leere umrandete Zeile, nur Zustand und Aktion.
                              isPairTeam
                                ? "flex flex-wrap items-center gap-3"
                                : "flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                            }
                          >
                            <div>
                              {/* Im Zweierteam ist das Paar oben genannt; ab drei steht es an jeder Zeile. */}
                              {!isPairTeam ? (
                                <p className="text-small font-semibold text-ink">{commitmentT("pair", { names: participants })}</p>
                              ) : null}
                              {completed ? <p className="mt-1 text-xs font-medium text-muted">{commitmentT("completed")}</p> : null}
                            </div>
                            <Link
                              href={`/teams/${encodeURIComponent(teamId)}/commitment-lab/${encodeURIComponent(entry.relationshipId)}`}
                              className={CARD_LINK_CLASS}
                            >
                              {commitmentT(completed ? "view" : started ? "continue" : "start")}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ) : null}
                <div className="grid gap-4 lg:grid-cols-2">
                  <ReadMyMindHomebaseCard
                    currentUserId={user.id}
                    team={{
                      id: team.id,
                      name: team.name,
                      members: team.members.map((member) => ({
                        userId: member.userId,
                        displayName: member.displayName,
                        avatarId: member.avatarId,
                        avatarUrl: member.avatarUrl,
                      })),
                    }}
                  />
                  <FounderInTheWildHomebaseCard
                    currentUserId={user.id}
                    team={{
                      id: team.id,
                      name: team.name,
                      members: team.members.map((member) => ({ userId: member.userId, displayName: member.displayName, avatarId: member.avatarId, avatarUrl: member.avatarUrl })),
                    }}
                  />
                </div>
              </div>
            </section>
          </details>

          {/* Rueckblick: eingeklappt, am Ende, nicht gleichrangig. */}
          <details id="team-alignment" className="scroll-mt-24 rounded-card border border-dashed border-line-strong bg-surface px-5 py-3">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-control text-base font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
              <IconTile name="book" tone="violet" size="sm" />
              {t("alignment.history")}
            </summary>
        <section
          className={`${SECTION_CLASS} scroll-mt-32`}
          aria-labelledby="team-alignment-title"
        >
          <h2 id="team-alignment-title" className="text-xl font-semibold text-ink">
            {t("alignment.title")}
          </h2>
          <p className="mt-2 text-body text-muted">
            {t("alignment.description")}
          </p>

          {team.alignment.length === 0 ? (
            <p className="mt-5 rounded-control bg-page px-4 py-3 text-small text-muted">
              {t("alignment.empty")}
            </p>
          ) : (
            <div className="mt-5 grid gap-4">
              {team.alignment.map((entry) => {
                const participants = pairName(entry.participantUserIds, names, fallback);
                // All links here are historical and never create new drafts.
                const hasLinks = Boolean(
                  entry.workbook ||
                    entry.matchingWorkspace ||
                    entry.classicReport ||
                    entry.matchingReport
                );
                return (
                  <article
                    key={entry.relationshipId}
                    className="rounded-control border border-line bg-page p-4"
                  >
                    <h3 className="text-small font-semibold text-ink">
                      {t("alignment.pair", { names: participants })}
                    </h3>
                    {hasLinks ? (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {entry.matchingReport ? (
                          <Link href={entry.matchingReport.href} className={LINK_CLASS}>
                            {t("alignment.matchingReport")}
                          </Link>
                        ) : null}
                        {entry.workbook ? (
                          <Link href={entry.workbook.href} className={LINK_CLASS}>
                            {t("alignment.workbook")}
                          </Link>
                        ) : null}
                        {entry.matchingWorkspace ? (
                          <Link href={entry.matchingWorkspace.href} className={LINK_CLASS}>
                            {t("alignment.workspace")}
                          </Link>
                        ) : null}
                        {entry.classicReport ? (
                          <Link
                            href={entry.classicReport.href}
                            className="inline-flex min-h-11 items-center text-small text-muted underline underline-offset-2 hover:text-ink-soft"
                          >
                            {t("alignment.report")}
                          </Link>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-3 text-body text-muted">
                        {t("alignment.noArtifacts")}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <section className={SECTION_CLASS} aria-labelledby="team-agreements-title">
          <h2 id="team-agreements-title" className="text-xl font-semibold text-ink">
            {t("agreements.title")}
          </h2>
          <p className="mt-2 text-body text-muted">
            {t("agreements.description")}
          </p>
          {team.agreements.length === 0 ? (
            <p className="mt-5 rounded-control bg-page px-4 py-3 text-small text-muted">
              {t("agreements.empty")}
            </p>
          ) : (
            <ul className="mt-5 grid gap-3">
              {team.agreements.map((agreement) => {
                const participants = pairName(agreement.participantUserIds, names, fallback);
                return (
                  <li
                    key={`${agreement.source}:${agreement.relationshipId}`}
                    className="flex flex-col gap-3 rounded-control border border-line bg-page p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-small font-semibold text-ink">
                        {agreement.source === "workbook"
                          ? t("agreements.workbook")
                          : t("agreements.workspace")}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {t("agreements.pair", { names: participants })}
                      </p>
                    </div>
                    <Link href={agreement.href} className={LINK_CLASS}>
                      {t("agreements.open")}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

          </details>

          {/* Die Teamfreigabe, wenn sie steht: hier zum Nachlesen und Zuruecknehmen. */}
          {teamShareActive ? (
            <details className="scroll-mt-24 rounded-card border border-dashed border-line-strong bg-surface px-5 py-3" open={Boolean(query.teamfreigabe)}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <IconTile name="shield" tone="green" size="sm" />
                {t("shareDetails")}
              </summary>
              <div className="mt-3 pb-3">
                <TeamShareCard
                  teamId={team.id}
                  active={teamShareActive}
                  legacyShared={Boolean(viewerShare?.shared_with_team && !viewerShare.team_share_active)}
                  returnTo={`/teams/${team64}#teamfreigabe`}
                  status={query.teamfreigabe ?? null}
                />
              </div>
            </details>
          ) : null}
        </div>

        <FounderRelationshipAdvisorPanel team={team} currentUserId={user.id} names={names} />

        <LeaveTeamSection teamId={team.id} memberCount={team.members.length} failed={query.verlassen === "fehler"} />
      </div>
    </main>
  );
}
