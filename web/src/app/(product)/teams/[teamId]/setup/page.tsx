import Link from "next/link";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { redirect } from "next/navigation";
import { isFounderSetupItemKey } from "@/features/teams/founderSetupCatalog";
import { getTranslations } from "next-intl/server";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { FOUNDER_SETUP_CONFLICT_PRONE, FOUNDER_SETUP_PHASE_KEYS, getFounderSetupCatalogItem } from "@/features/teams/founderSetupCatalog";
import { getFounderSetup } from "@/features/teams/founderSetupData";
import { countFounderSetupStatuses } from "@/features/teams/founderSetupModel";
import { founderSetupRailState } from "@/features/teams/founderSetupTopicNav";
import { FounderSetupStatusChip } from "@/features/teams/FounderSetupStatusChip";
import { FounderSetupAdvisorAccessPanel } from "@/features/teams/FounderSetupAdvisorAccessPanel";
import { getFounderSetupAdvisorAccess } from "@/features/teams/founderSetupAdvisorAccessData";
import { TeamPageHeader, getTeamLabel } from "@/features/teams/TeamPageHeader";
import { getTeamSetupHints } from "@/features/teams/programSetupHintsData";
import { getCollaborationConversationPointCounts } from "@/features/collaborationLab/collaborationConversationPoints";
import { button } from "@/features/ui/design";

type Props = { params: Promise<{ teamId: string }>; searchParams: Promise<{ filter?: string; notiz?: string; thema?: string }> };

const FILTERS = ["all", "waiting_for_you", "working", "open", "settled"] as const;
type Filter = (typeof FILTERS)[number];

const DOT = {
  open: "border-2 border-slate-400",
  discussing: "border-2 border-violet-500 bg-violet-100",
  waiting_for_you: "border-2 border-amber-500 bg-amber-100",
  awaiting_others: "border-2 border-sky-500 bg-sky-100",
  settled: "border-2 border-teal-600 bg-teal-600",
} as const;

export default async function FounderSetupPage({ params, searchParams }: Props) {
  const { teamId } = await params;
  const { filter: rawFilter, notiz, thema } = await searchParams;
  // „Ins Founder Setup übernehmen“ (09.12.2026): ein Zettel der Begleitung als Entwurf im gewaehlten Thema - nur weiterleiten, nichts speichern.
  if (notiz && /^[0-9a-f-]{36}$/.test(notiz) && thema && isFounderSetupItemKey(thema)) redirect(`/teams/${encodeURIComponent(teamId)}/setup/${thema}?notiz=${notiz}#discussion`);
  const filter: Filter = (FILTERS as readonly string[]).includes(rawFilter ?? "") ? (rawFilter as Filter) : "all";
  const supabase = await createClient();
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/teams/${teamId}/setup`)}`);
  const setup = await getFounderSetup(teamId, user.id, supabase);
  if (!setup) return <TeamUnavailable teamId={teamId} />;
  const advisorAccess = await getFounderSetupAdvisorAccess(teamId, supabase);
  // Offene Hinweise der Programm-Begleitung (02.12.2026): oben als Liste der Themen, der Hinweis selbst steht am Thema.
  const openHintKeys = Array.from(new Set((await getTeamSetupHints(supabase, teamId)).filter((h) => !h.resolved).map((h) => h.itemKey)));
  const tHints = await getTranslations("teams.programHints");
  // Der Hinweis MUSS in der Liste stehen, nicht nur auf der Themenseite:
  // Sonst findet man ihn nur, wenn man das richtige Thema ohnehin schon
  // aufmacht - und dann braucht man ihn nicht mehr.
  const conversationPointCounts = await getCollaborationConversationPointCounts(
    teamId,
    user.id,
    supabase
  );
  const [t, teamLabel] = await Promise.all([
    getTranslations("teams.setup"),
    getTeamLabel(supabase, teamId),
  ]);
  const counts = countFounderSetupStatuses(setup);
  const railState = (item: (typeof setup.items)[number]) => founderSetupRailState(item, user.id);
  const matches = (item: (typeof setup.items)[number], which: Filter) => {
    const state = railState(item);
    if (which === "all") return true;
    if (which === "waiting_for_you") return state === "waiting_for_you";
    if (which === "working") return state === "discussing" || state === "awaiting_others" || state === "waiting_for_you";
    if (which === "open") return state === "open";
    return state === "settled";
  };
  const filterCounts = Object.fromEntries(FILTERS.map((which) => [which, setup.items.filter((item) => matches(item, which)).length])) as Record<Filter, number>;
  // Das naechste Thema: zuerst ein wichtiges, noch offenes; sonst eines, das gerade geklaert wird oder
  // auf Bestaetigung wartet; sonst das erste offene. Keine Rangfolge der Personen, nur der Reihenfolge der Seite.
  const unsettled = FOUNDER_SETUP_PHASE_KEYS.flatMap((phase) =>
    setup.items.filter((item) => getFounderSetupCatalogItem(item.key)?.phase === phase && item.stage !== "settled")
  );
  // Was auf DICH wartet, kommt vor allem anderen: ein Vorschlag, dem nur deine Zustimmung fehlt.
  const nextItem =
    unsettled.find((item) => railState(item) === "waiting_for_you") ??
    unsettled.find((item) => getFounderSetupCatalogItem(item.key)?.weight === "critical" && item.stage === "open") ??
    unsettled.find((item) => item.stage === "discussing" || item.stage === "awaiting_confirmation") ??
    unsettled[0] ??
    null;
  const settledCount = counts.clarified + counts.documented + counts.not_relevant;
  const chips = [
    { key: "settled", count: settledCount, dot: "bg-teal-600" },
    { key: "discussing", count: counts.discussing, dot: "bg-violet-600" },
    { key: "pending", count: counts.confirmation_pending, dot: "bg-sky-600" },
    { key: "open", count: counts.open, dot: "border-2 border-white" },
  ] as const;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
      <TeamPageHeader teamId={teamId} active="setup" title={t("title")} teamLabel={teamLabel} hideTitle />
      {openHintKeys.length > 0 ? (
        <section className="mt-4 rounded-card border border-amber-200 bg-amber-50 px-4 py-3" aria-labelledby="setup-hints-title" data-setup-open-hints>
          <h2 id="setup-hints-title" className="text-small font-semibold text-amber-950">{tHints("overviewTitle")}</h2>
          <p className="mt-0.5 text-small text-amber-950">{tHints("overviewText")}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {openHintKeys.map((key) => (
              <li key={key}><Link href={`/teams/${teamId}/setup/${key}#program-hints-title`} className="inline-flex min-h-9 items-center rounded-full bg-surface px-3 text-small font-medium text-amber-950 ring-1 ring-amber-200 hover:bg-amber-100">{t(`items.${key}.title`)}</Link></li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="brand-panel mt-5 rounded-panel p-6 sm:p-8" aria-labelledby="setup-title">
        <p className="text-small font-medium text-night-label">{teamLabel}</p>
        <h1 id="setup-title" className="mt-2 text-title font-bold text-balance md:text-display">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-body text-white">{t("subtitle")}</p>
        {setup.started ? (
          <ul className="mt-5 flex flex-wrap gap-2" aria-label={t("hero.stateLabel")}>
            {chips.map((chip) => (
              <li key={chip.key} className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1.5 text-small font-semibold">
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${chip.dot === "border-2 border-white" ? "border-2 border-white" : chip.dot}`} />
                {t(`hero.chips.${chip.key}`, { count: chip.count })}
              </li>
            ))}
          </ul>
        ) : null}
        {setup.started ? (
          <div className="mt-5" role="img" aria-label={t("list.progressLabel", { done: settledCount, total: setup.items.length })}>
            <div className="h-2 max-w-md overflow-hidden rounded-full bg-white/25"><div className="brand-moment h-full rounded-full" style={{ width: `${Math.round((settledCount / Math.max(setup.items.length, 1)) * 100)}%` }} /></div>
            <p className="mt-1.5 text-small font-semibold text-white">{t("list.progressLabel", { done: settledCount, total: setup.items.length })}</p>
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-white/15 pt-5">
          <div className="min-w-0 flex-1">
            <p className="text-small font-medium text-night-label">{t("hero.nextEyebrow")}</p>
            <p className="mt-1 text-heading font-semibold">{nextItem ? t(`items.${nextItem.key}.title`) : t("hero.allDone")}</p>
          </div>
          {nextItem ? (
            <Link
              href={`/teams/${teamId}/setup/${nextItem.key}`}
              className={button("primary", "md", "px-5")}
            >
              {t("hero.openTopic")}
            </Link>
          ) : null}
          <Link href={`/teams/${teamId}/setup/document`} className="text-small text-white underline underline-offset-4">
            {t("document.open")}
          </Link>
        </div>
      </section>

      {setup.items.some(item => item.rosterConfirmationMissing) ? <p className="mt-5 rounded-control border border-line p-4 text-body">{t("rosterChanged")}</p> : null}

      {/* Ein Blick auf alles Offene oder alles, was auf dich wartet - ohne
          jedes Thema aufzumachen. Reine Links mit ?filter=, kein Zustand. */}
      <nav aria-label={t("list.filterLabel")} className="mt-6 flex flex-wrap gap-2">
        {FILTERS.map((which) => (
          <Link
            key={which}
            href={which === "all" ? `/teams/${teamId}/setup` : `/teams/${teamId}/setup?filter=${which}`}
            aria-current={filter === which ? "true" : undefined}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-small font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] ${filter === which ? "border-[#0b1f3a] bg-[#0b1f3a] text-white" : "border-line bg-surface text-ink hover:bg-[#f7f6fb]"}`}
          >
            {t(`list.filters.${which}`)} <span className={filter === which ? "text-white/80" : "text-[#5f5e7a]"}>{filterCounts[which]}</span>
          </Link>
        ))}
      </nav>

      {/* ---------------------------------------------------------------
          Phasen statt einer Liste von zwanzig.

          Vorher standen alle Themen gleichzeitig da, geordnet nach
          Kategorien - und etwa ein Drittel davon ist erst sinnvoll, wenn es
          eine Gesellschaft gibt. "Ausscheiden" anzubieten, bevor die
          Rechtsform steht, ist Laerm.

          Die Kategorie bleibt am Thema stehen, sie ordnet jetzt nur nicht
          mehr die Seite.
          --------------------------------------------------------------- */}
      <div className="mt-7 grid gap-8">
        {FOUNDER_SETUP_PHASE_KEYS.map((phase) => {
          const phaseItems = setup.items.filter(
            (item) => getFounderSetupCatalogItem(item.key)?.phase === phase
          );
          const items = phaseItems.filter((item) => matches(item, filter));
          if (items.length === 0) return null;
          const openCritical = items.filter(
            (item) =>
              getFounderSetupCatalogItem(item.key)?.weight === "critical" &&
              item.stage === "open"
          ).length;

          return (
            <section key={phase} aria-labelledby={`setup-phase-${phase}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={`setup-phase-${phase}`} className="text-xl font-semibold text-ink">
                  {t(`phases.${phase}.title`)}
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  {openCritical > 0 ? (
                    <span className="text-small font-medium text-amber-800">
                      {t("phases.openCritical", { count: openCritical })}
                    </span>
                  ) : null}
                  <span className="text-small text-muted">{t("list.phaseProgress", { done: phaseItems.filter((item) => item.stage === "settled").length, total: phaseItems.length })}</span>
                  <span aria-hidden="true" className="h-1.5 w-28 overflow-hidden rounded-full bg-[#e4e2f0]"><span className="block h-full rounded-full bg-gradient-to-r from-[#6d49e0] to-[#0a80b8]" style={{ width: `${Math.round((phaseItems.filter((item) => item.stage === "settled").length / phaseItems.length) * 100)}%` }} /></span>
                </div>
              </div>
              <p className="mt-1 max-w-3xl text-body text-muted">
                {t(`phases.${phase}.text`)}
              </p>
              <ul className="mt-4 grid gap-3 md:grid-cols-2">
                {items.map((item) => {
                  const catalogItem = getFounderSetupCatalogItem(item.key);
                  return (
                    <li key={item.key}>
                      <Link
                        href={`/teams/${teamId}/setup/${item.key}`}
                        className="group flex h-full min-h-16 w-full items-start gap-3 rounded-card border border-line bg-surface px-4 py-3 transition hover:border-violet-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] sm:px-5"
                      >
                        <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[railState(item)]}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-ink">
                            {t(`items.${item.key}.title`)}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted">
                            {t(`categories.${item.category}`)}
                            {conversationPointCounts.get(item.key)
                              ? ` · ${t("conversationPoints.listHint", { count: conversationPointCounts.get(item.key)! })}`
                              : ""}
                          </span>
                          <span className="mt-2 flex flex-wrap items-center gap-1.5">
                        {/* Hier gehen die Meinungen oft auseinander - ein Hinweis am Thema,
                            kein Urteil ueber euch. Bewusst nicht rot und nicht "wichtig". */}
                        {FOUNDER_SETUP_CONFLICT_PRONE.has(item.key) ? (
                          <span title={t("list.conflictHelp")} className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 ring-1 ring-inset ring-rose-200  inline-flex">{t("list.conflict")}</span>
                        ) : null}
                        {/* Die Stufe traegt das Zeichen, das Ergebnis nur die Beschriftung
                            des letzten Schritts. Jedes Thema traegt eines - auch "Offen",
                            damit man den Stand an der Liste ablesen kann. Was auf DICH
                            wartet, ist hervorgehoben. */}
                        {railState(item) === "waiting_for_you" ? (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">{t("topic.railState.waiting_for_you")}</span>
                        ) : (
                          <FounderSetupStatusChip
                            stage={item.stage}
                            outcome={item.outcome}
                            label={
                              item.stage === "settled" && item.outcome
                                ? t(`outcomes.${item.outcome}`)
                                : t(`stages.${item.stage}`)
                            }
                          />
                        )}
                          </span>
                        </span>
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 20 20"
                          className="mt-0.5 h-5 w-5 shrink-0 fill-none stroke-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:stroke-slate-600"
                          strokeWidth="1.8"
                        >
                          <path d="m7.5 4.5 5 5.5-5 5.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {/* Eine Legende, weil der Unterschied sonst geraten werden muss.
          "Dokumentiert" ist staerker als "Geklaert" - das sah man den
          Zeichen nicht an. */}
      <details className="mt-8 rounded-card border border-line bg-surface p-5">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-small font-semibold text-ink-soft">
          {t("legendTitle")}
        </summary>
        <p className="mt-3 text-body text-muted">{t("legendStages")}</p>
        <p className="mt-2 text-body text-muted">{t("legendOutcomes")}</p>
        <p className="mt-2 text-body text-muted"><span className="font-semibold text-rose-800">{t("list.conflict")}</span>: {t("list.conflictHelp")} <Link href="/founder-library?view=research" className="font-semibold underline underline-offset-2">{t("list.conflictSources")}</Link></p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          {(["clarified", "documented", "not_relevant"] as const).map((outcome) => (
            <div key={outcome} className="rounded-control bg-page px-4 py-3">
              <dt className="text-small font-semibold text-ink">{t(`outcomes.${outcome}`)}</dt>
              <dd className="mt-1 text-xs leading-6 text-muted">{t(`outcomeHelp.${outcome}`)}</dd>
            </div>
          ))}
        </dl>
      </details>

      {/* Der Weg zu dem, was herauskommt. Ohne ihn bliebe das Dokument eine
          Seite, die niemand findet. */}
      <section className="mt-8 flex flex-col gap-3 rounded-card border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-ink">{t("document.title")}</p>
          <p className="mt-1 text-body text-muted">{t("document.openHelp")}</p>
        </div>
        <Link
          href={`/teams/${teamId}/setup/document`}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-line px-5 text-small font-semibold text-ink-soft transition hover:bg-page"
        >
          {t("document.open")}
        </Link>
      </section>

      <FounderSetupAdvisorAccessPanel
        teamId={teamId}
        currentUserId={user.id}
        members={setup.members}
        access={advisorAccess}
      />
      <p className="mt-8 rounded-control bg-page px-4 py-3 text-xs leading-6 text-muted">{t("legalGeneral")}</p>
    </main>
  );
}
