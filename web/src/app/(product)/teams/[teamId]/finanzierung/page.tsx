import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getPresentationLocale } from "@/i18n/presentationLocale";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { TeamPageHeader, getTeamLabel } from "@/features/teams/TeamPageHeader";
import { getFounderSetup } from "@/features/teams/founderSetupData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { getFinancingNotes, getFinancingStatuses } from "@/features/financing/financingData";
import { FinancingNote } from "@/features/financing/FinancingNote";
import { getFinancingAlignment } from "@/features/financing/financingAlignmentData";
import { FinancingAlignmentForm, FinancingAlignmentStart } from "@/features/financing/FinancingAlignmentControls";
import { FINANCING_ALIGNMENT_SETUP_TOPIC, compareFinancingAlignment } from "@/features/financing/financingAlignmentModel";
import { FinancingStatusButton } from "@/features/financing/FinancingStatusButton";
import {
  FINANCING_AGREEMENT_TOPICS,
  FINANCING_AREAS,
  FINANCING_ITEMS,
  FINANCING_PREP_QUESTIONS,
  FINANCING_STATUSES,
  financingHref,
  financingViewFrom,
  type FinancingView,
} from "@/features/financing/financingModel";
import { FounderSetupStatusChip } from "@/features/teams/FounderSetupStatusChip";

type Props = {
  params: Promise<{ teamId: string }>;
  searchParams?: Promise<{ view?: string }>;
};

const CARD = "rounded-3xl border border-[#e4e2f0] bg-white p-5 shadow-[0_10px_25px_rgba(15,23,42,0.035)] sm:p-6";

/**
 * Finanzierungs-Wegweiser. Keine Summe, kein Balken, keine Empfehlung von Investoren.
 * Der Status gehoert dem Team; die Ansicht "Eure Vereinbarungen" liest nur das Founder Setup.
 */
export default async function FinancingPage({ params, searchParams }: Props) {
  const { teamId } = await params;
  const view: FinancingView = financingViewFrom((await searchParams)?.view);
  const supabase = await createClient();
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(financingHref(teamId, view))}`);
  const setup = await getFounderSetup(teamId, user.id, supabase);
  if (!setup) return <TeamUnavailable teamId={teamId} />;

  const [t, setupT, teamLabel, statuses, notes, alignment, locale] = await Promise.all([
    getTranslations("teams.financing"),
    getTranslations("teams.setup"),
    getTeamLabel(supabase, teamId),
    getFinancingStatuses(teamId, supabase),
    view === "prep" ? getFinancingNotes(teamId, supabase) : Promise.resolve(new Map()),
    view === "prep" ? getFinancingAlignment(teamId, supabase) : Promise.resolve({ open: null, lastClosed: null }),
    getLocale(),
  ]);
  const setupItem = (key: string) => setup.items.find((item) => item.key === key);
  const nameOf = (userId: string | null) => {
    if (!userId) return null;
    const index = setup.members.findIndex((member) => member.userId === userId);
    return index >= 0 ? setup.members[index].displayName ?? setupT("founderFallback", { index: index + 1 }) : setupT("formerMember");
  };
  const labels = Object.fromEntries(FINANCING_STATUSES.map((status) => [status, t(`statuses.${status}`)])) as Record<(typeof FINANCING_STATUSES)[number], string>;
  const stageLabel = (key: string) => {
    const item = setupItem(key);
    return t(`stages.${item?.stage ?? "open"}`);
  };

  const alignT = (key: string, values?: Record<string, string>) => t(`alignment.${key}`, values);
  const answerLabel = (question: string, answer: string) =>
    answer === "unsure" ? alignT("unsure") : alignT(`questions.${question}.${answer}`);
  const memberCount = setup.members.length;
  const mySubmitted = alignment.open?.submittedUserIds.includes(user.id) ?? false;
  const missingNames = alignment.open
    ? setup.members
        .filter((member) => !alignment.open!.submittedUserIds.includes(member.userId))
        .map((member) => nameOf(member.userId) ?? "")
    : [];
  const comparison = alignment.lastClosed ? compareFinancingAlignment(alignment.lastClosed.answers) : [];

  const tab = (which: FinancingView) => (
    <Link
      key={which}
      href={financingHref(teamId, which)}
      aria-current={view === which ? "page" : undefined}
      className={`inline-flex min-h-10 items-center rounded-full border px-4 text-small font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d49e0] ${view === which ? "border-[#0b1f3a] bg-[#0b1f3a] text-white" : "border-line bg-surface text-ink hover:bg-[#f7f6fb]"}`}
    >
      {t(`tabs.${which}`)}
    </Link>
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
      <TeamPageHeader teamId={teamId} active="financing" title={t("title")} teamLabel={teamLabel} hideTitle />

      <section className="brand-panel mt-5 rounded-panel p-6 sm:p-8" aria-labelledby="financing-title">
        <h1 id="financing-title" className="mt-2 text-title font-bold text-balance md:text-display">{t(`hero.${view}.title`)}</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-white">{t(`hero.${view}.intro`)}</p>
      </section>

      <nav aria-label={t("tabs.label")} className="mt-5 flex flex-wrap gap-2">
        {(["guide", "agreements", "prep"] as const).map(tab)}
      </nav>

      {view === "guide" ? (
        <div className="mt-5 grid gap-4">
          <p className="rounded-card border border-line bg-[#f7f6fb] px-4 py-3 text-body text-muted">{t("guideNote")}</p>
          {FINANCING_AREAS.map((area) => (
            <section key={area} className={CARD} aria-labelledby={`financing-area-${area}`}>
              <h2 id={`financing-area-${area}`} className="text-xl font-semibold text-ink">{t(`areas.${area}.title`)}</h2>
              <p className="mt-1 text-small text-muted">{t(`areas.${area}.text`)}</p>
              <ul className="mt-4 grid gap-2">
                {FINANCING_ITEMS.filter((item) => item.area === area).map((item) => {
                  const entry = statuses.get(item.key);
                  const hint = t(`items.${item.key}.hint`);
                  const editor = nameOf(entry?.updatedByUserId ?? null);
                  return (
                    <li key={item.key} className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface px-4 py-3">
                      <div className="min-w-0 flex-1 basis-72">
                        <p className="font-medium text-ink">{t(`items.${item.key}.title`)}</p>
                        {hint ? <p className="mt-0.5 text-small text-muted">{hint}</p> : null}
                        {item.setupTopic ? (
                          <p className="mt-1 text-small text-muted">
                            {t("setupHint", { state: stageLabel(item.setupTopic) })} ·{" "}
                            <Link href={`/teams/${encodeURIComponent(teamId)}/setup/${item.setupTopic}`} className="font-semibold text-[#6d49e0] underline underline-offset-2">{t("setupLink")}</Link>
                          </p>
                        ) : null}
                        {editor && entry && entry.status !== "open" ? <p className="mt-0.5 text-xs text-muted">{t("lastChanged", { name: editor })}</p> : null}
                      </div>
                      <FinancingStatusButton
                        teamId={teamId}
                        itemKey={item.key}
                        initial={entry?.status ?? "open"}
                        labels={labels}
                        itemTitle={t(`items.${item.key}.title`)}
                        errorText={t("statusError")}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      {view === "agreements" ? (
        <div className="mt-5 grid gap-4">
          <p className="rounded-card border border-line bg-[#f7f6fb] px-4 py-3 text-body text-muted">{t("agreementsNote")}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {FINANCING_AGREEMENT_TOPICS.map((key) => {
              const item = setupItem(key);
              const questions = (["q1", "q2"] as const).map((q) => t(`topicQuestions.${key}.${q}`));
              return (
                <article key={key} className={`${CARD} flex flex-col gap-3`}>
                  <div>
                    <FounderSetupStatusChip
                      stage={item?.stage ?? "open"}
                      outcome={item?.outcome ?? null}
                      label={t(`stages.${item?.stage ?? "open"}`)}
                    />
                  </div>
                  <h2 className="text-lg font-semibold text-ink">{setupT(`items.${key}.title`)}</h2>
                  <details className="border-t border-line pt-2">
                    <summary className="inline-flex min-h-10 cursor-pointer items-center text-small font-semibold text-ink">{t("questionsToggle")}</summary>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-body text-muted">
                      {questions.map((question) => <li key={question}>{question}</li>)}
                    </ul>
                  </details>
                  <Link href={`/teams/${encodeURIComponent(teamId)}/setup/${key}`} className="mt-auto text-small font-semibold text-[#6d49e0] underline underline-offset-2">{t("setupLink")}</Link>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {view === "prep" ? (
        <div className="mt-5 grid gap-4">
          <p className="rounded-card border border-line bg-[#f7f6fb] px-4 py-3 text-body text-muted">{t("prepNote")}</p>
          <section className={CARD} aria-labelledby="financing-alignment-title">
            <h2 id="financing-alignment-title" className="text-xl font-semibold text-ink">{alignT("title")}</h2>
            <p className="mt-1 max-w-3xl text-body text-muted">{alignT("intro")}</p>
            <p className="mt-1 text-xs leading-5 text-muted">{alignT("privacy")}</p>

            {memberCount < 2 ? (
              <p className="mt-4 rounded-card bg-[#f7f6fb] px-4 py-3 text-small text-muted">{alignT("needTwo")}</p>
            ) : alignment.open && !mySubmitted ? (
              <div className="mt-4">
                <FinancingAlignmentForm
                  teamId={teamId}
                  alignmentId={alignment.open.id}
                  copy={{
                    questions: Object.fromEntries(
                      (["pace", "control", "dilution", "exit", "horizon", "involvement", "time"] as const).map((question) => [
                        question,
                        { title: alignT(`questions.${question}.title`), a: alignT(`questions.${question}.a`), b: alignT(`questions.${question}.b`), c: alignT(`questions.${question}.c`) },
                      ])
                    ) as never,
                    unsure: alignT("unsure"),
                    submit: alignT("submit"),
                    submitting: alignT("submitting"),
                    error: alignT("submitError"),
                    incomplete: alignT("incomplete"),
                  }}
                />
              </div>
            ) : alignment.open ? (
              <div className="mt-4 rounded-card bg-[#f7f6fb] px-4 py-3 text-body text-ink-soft">
                <p className="font-semibold text-ink">{alignT("youSubmitted")}</p>
                {missingNames.length > 0 ? <p className="mt-1">{alignT("waitingFor", { names: missingNames.join(", ") })}</p> : null}
              </div>
            ) : (
              <div className="mt-4">
                <FinancingAlignmentStart
                  teamId={teamId}
                  label={alignment.lastClosed ? alignT("startNew") : alignT("start")}
                  pendingLabel={alignT("starting")}
                  errorText={alignT("startError")}
                />
              </div>
            )}

            {alignment.lastClosed ? (
              <div className="mt-6 border-t border-line pt-4">
                <h3 className="text-base font-semibold text-ink">{alignT("resultsTitle")}</h3>
                {alignment.lastClosed.closedAt ? (
                  <p className="mt-0.5 text-xs text-muted">
                    {alignT("closedOn", { date: new Intl.DateTimeFormat(getPresentationLocale(locale), { dateStyle: "medium" }).format(new Date(alignment.lastClosed.closedAt)) })}
                  </p>
                ) : null}
                {(["differ", "open", "same"] as const).map((state) => {
                  const entries = comparison.filter((entry) => entry.state === state);
                  if (entries.length === 0) return null;
                  return (
                    <div key={state} className="mt-4">
                      <h4 className="text-xs font-bold text-muted">
                        {alignT(state === "differ" ? "differTitle" : state === "open" ? "unsureTitle" : "sameTitle")}
                      </h4>
                      <ul className="mt-2 grid gap-2">
                        {entries.map((entry) => (
                          <li key={entry.question} className="rounded-card border border-line bg-surface px-4 py-3">
                            <p className="font-medium text-ink">{alignT(`questions.${entry.question}.title`)}</p>
                            {state === "same" ? (
                              <p className="mt-1 text-small text-ink-soft">{answerLabel(entry.question, entry.answers[0]?.answer ?? "unsure")}</p>
                            ) : (
                              <ul className="mt-2 grid gap-1.5">
                                {entry.answers.map((answer) => (
                                  <li key={answer.userId} className="flex flex-wrap gap-x-2 text-small text-ink-soft">
                                    <span className="font-semibold text-ink">{nameOf(answer.userId) ?? setupT("formerMember")}:</span>
                                    <span>{answerLabel(entry.question, answer.answer)}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {state !== "same" ? (
                              <Link href={`/teams/${encodeURIComponent(teamId)}/setup/${FINANCING_ALIGNMENT_SETUP_TOPIC[entry.question]}`} className="mt-2 inline-block text-small font-semibold text-[#6d49e0] underline underline-offset-2">
                                {alignT("talk")}
                              </Link>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </section>
          <section className={CARD} aria-labelledby="financing-prep-title">
            <h2 id="financing-prep-title" className="text-xl font-semibold text-ink">{t("prepTitle")}</h2>
            <ul className="mt-4 grid gap-3">
              {FINANCING_PREP_QUESTIONS.map((key) => (
                <li key={key}>
                  <FinancingNote
                    teamId={teamId}
                    questionKey={key}
                    question={t(`prep.${key}`)}
                    initial={notes.get(key)?.note ?? ""}
                    labels={{
                      placeholder: t("notes.placeholder"),
                      save: t("notes.save"),
                      saved: t("notes.saved"),
                      saving: t("notes.saving"),
                      error: t("notes.error"),
                      unsaved: t("notes.unsaved"),
                    }}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      <p className="mt-6 text-xs leading-6 text-muted">{t("disclaimer")}</p>
      <details className="mt-3 rounded-card border border-line bg-surface p-4">
        <summary className="inline-flex min-h-10 cursor-pointer items-center text-small font-semibold text-ink">{t("sourcesTitle")}</summary>
        <p className="mt-2 max-w-3xl text-body text-muted">{t("sources")}</p>
      </details>
    </main>
  );
}
