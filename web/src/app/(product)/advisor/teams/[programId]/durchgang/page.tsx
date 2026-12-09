import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { DurchgangLayout } from "@/features/advisor/DurchgangLayout";
import { DurchgangTools } from "@/features/advisor/DurchgangTools";
import { WorkstyleScale } from "@/features/profile/WorkstyleScale";
import { HoursGrid } from "@/features/reporting/langbericht/HoursGrid";
import "@/features/profile/profile-cards.css";
import "@/features/reporting/langbericht/langbericht.css";
import {
  capabilityStep, groupTitle, hoursStep, missingSteps, neighbours, withOpenNames, orderSteps, setupStep, strengthsStep, toneWord, valuesStep, ventureSteps, workstyleSteps, GROUP_ORDER,
  type DurchgangStep, type StepGroup,
} from "@/features/advisor/durchgangModel";
import { getLiveTools } from "@/features/advisor/LiveSession";
import { ProgramSetupBoard } from "@/features/advisor/ProgramSetupBoard";
import { getProgramSetupBoard } from "@/features/teams/programSetupHintsData";
import { getProgramLongReportData } from "@/features/advisor/programLongReportData";
import { programLongReportChapters } from "@/features/advisor/programLongReportModel";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { BETA_BLOCKS } from "@/features/modules/ventureBeta/registry";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { tableWord } from "@/features/reporting/workstyle/areaWords";
import { openResponsibilityList } from "@/features/reporting/workstyle/ComponentMatrix";
import { getProductTeam } from "@/features/reporting/workstyle/data";
import { reportText, workstyleAreas } from "@/features/reporting/workstyle/display";
import { distinctNames, firstNames, validProductTeam, type AreaKey } from "@/features/reporting/workstyle/model";
import { overviewMark, teamAreaFinding } from "@/features/reporting/workstyle/narrative";
import { WaitingNotice } from "@/features/ui/WaitingNotice";
import { buildTeamValuesReport, type ValueKey } from "@/features/values/valuesModel";
import type { AppLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import capabilityDe from "../../../../../../../messages/de/capability.json";
import capabilityEn from "../../../../../../../messages/en/capability.json";

export const dynamic = "force-dynamic";
/** Eine feste Farbe je Person, wie in den Berichten (rp-c0 bis rp-c3). */
const PERSON_COLORS = ["#7c3aed", "#0891b2", "#1d4ed8", "#be185d"] as const;
export const metadata = { robots: { index: false, follow: false } };

/**
 * Der gefuehrte Durchgang (09.12.2026): die Auswertung des Teams im Gespraech, ein Thema nach dem anderen - mit Notiz und Hinweis ans Founder Setup
 * gleich darunter. Gleiche Leser wie der ausfuehrliche Bericht (nur was das Programm sehen darf, nie ueber die Teamfreigaben der Mitglieder).
 * Nur lesen; Hinweise aendern im Setup nichts, Vereinbarungen entstehen nur durch das Team.
 */
export default async function ProgramDurchgangPage({ params, searchParams }: { params: Promise<{ programId: string }>; searchParams?: Promise<{ schritt?: string; hinweis?: string }> }) {
  const { programId } = await params;
  const query = (await searchParams) ?? {};
  const base = `/advisor/teams/${encodeURIComponent(programId)}/durchgang`;
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(base));
  const client = await createClient();
  const [meta, checklist, locale, tBeta] = await Promise.all([getProgramMeta(client, programId), getProgramChecklist(client, programId), getRequestLocale(), getTranslations("ventureBeta")]);
  if (!meta || !checklist || !(meta.views.includes("team_compare") || meta.views.includes("venture_compare"))) notFound();
  const appLocale = locale as AppLocale;
  const r = (de: string, en: string) => reportText(appLocale, de, en);

  const header = (
    <div className="ws-no-print no-print">
      <ProgramTeamHeader meta={meta} active="durchgang" names={checklist.members.map((m) => m.name)} locale={locale} />
    </div>
  );
  const waiting = (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {header}
        <div className="mt-6">
          <WaitingNotice id="durchgang-waiting" title={r("Der Durchgang ist noch nicht bereit", "The walkthrough is not ready yet")} text={r("Sobald das Team seine Auswertung freigegeben hat, könnt ihr sie hier Schritt für Schritt durchgehen.", "Once the team has released its evaluation you can go through it here step by step.")} />
        </div>
      </main>
    </>
  );
  if (!checklist.active) return waiting;

  const loaded = meta.views.includes("team_compare") ? await getProductTeam(client, meta.teamId) : null;
  const team = loaded && loaded !== "not_ready" && validProductTeam(loaded) ? loaded : null;
  const members = team
    ? team.people.map((person) => ({ personId: person.person_id, name: person.name }))
    : checklist.members.flatMap((m) => (m.personId ? [{ personId: m.personId, name: m.name }] : []));
  const data = await getProgramLongReportData(client, {
    programId, teamId: meta.teamId, views: meta.views, members, locale: appLocale,
    blockTitle: (key) => (tBeta as unknown as (k: string) => string)(`blocks.${key}.title`),
    blockKeys: BETA_BLOCKS.map((block) => block.key),
  });
  const chapters = programLongReportChapters(meta.views);

  const steps: DurchgangStep[] = [];
  // Fuer die Linien je Person (Grafik der Arbeitsweise-Schritte): dieselben Namen wie im Bericht.
  const scalePeople = team ? distinctNames(firstNames(team.people)) : [];
  if (team) {
    const people = scalePeople.map((person) => ({ person_id: person.person_id, name: person.name, profile: person.workstyle }));
    steps.push(...workstyleSteps(
      workstyleAreas(appLocale).map((area) => {
        const finding = teamAreaFinding(people, area.key, appLocale, "staff");
        return {
          key: area.key,
          name: area.team,
          finding: { kind: finding.kind, summary: finding.summary, question: finding.question, hint: finding.hint ?? null, proposal: finding.proposal ?? null },
          words: people.map((person) => ({ name: person.name, word: tableWord(area.key, overviewMark(person.profile, area.key, appLocale), appLocale) })),
        };
      }),
      appLocale,
    ));
    if (chapters.components) {
      const labels = (appLocale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>;
      steps.push(capabilityStep(
        openResponsibilityList(team.people, team.taxonomy.areas).map((row) => ({ name: labels[row.area.area_id] ?? row.area.area_id, several: row.states.includes("MULTI_COVERED") && !row.states.includes("OPEN_INTERNAL") })),
        appLocale,
      ));
    }
  }
  if (data.strengths && data.strengths.people.some((person) => person.strengths.length > 0 || person.direction.length > 0)) {
    steps.push(strengthsStep(
      data.strengths.people.map((person) => ({ name: person.name, strengths: person.strengths.slice(0, 3).map((entry) => entry.label ?? entry.statement), drive: person.direction[0]?.statement ?? null })).filter((person) => person.strengths.length > 0 || person.drive),
      appLocale,
    ));
  }
  if (data.values && data.values.rows.length > 0) {
    const [tValues, tValueNames] = await Promise.all([getTranslations("teams.values"), getTranslations("profile.values")]);
    steps.push(valuesStep(
      buildTeamValuesReport(data.values, (key: ValueKey) => tValueNames(`names.${key}`), {
        someone: tValues("someone"),
        questionShared: (value) => tValues("questionShared", { value }),
        questionSingle: (value) => tValues("questionSingle", { value }),
        questionGeneral: tValues("questionGeneral"),
      }),
      appLocale,
    ));
  }
  const hoursGrid = data.venture.status === "ready" ? data.venture.hoursGrid : null;
  if (hoursGrid) steps.push(hoursStep(appLocale));
  if (data.venture.status === "ready") steps.push(...ventureSteps(data.venture.blocks, appLocale));
  if (data.chapters.setup) steps.push(setupStep(`/advisor/teams/${encodeURIComponent(programId)}/setup`, appLocale));

  // Was fehlt, steht als eigener Schritt da (09.12.2026): nicht freigegeben oder noch nicht von allen ausgefuellt.
  const presentGroups = new Set(steps.map((step) => step.group));
  const completed = steps.map((step) => withOpenNames(step, checklist.members, appLocale));
  const ordered = orderSteps([...completed, ...missingSteps({ present: presentGroups, views: meta.views, members: checklist.members }, appLocale)]);
  if (ordered.length === 0) return waiting;
  const { index, current, previous, next } = neighbours(ordered, query.schritt);
  if (!current) return waiting;
  const { copy, hintItems } = await getLiveTools(meta.views);
  const workArea = current.visual?.kind === "workstyle" ? (current.visual.area as AreaKey) : null;
  // Schritt „Founder Setup“ (09.12.2026): das Setup selbst auf der Flaeche - Stand je Thema, Vereinbartes, Hinweise geben und beantworten.
  const setupBoard = current.group === "setup" && meta.views.includes("setup") ? await getProgramSetupBoard(client, programId).catch(() => null) : null;
  const tSetupBoard = setupBoard ? await getTranslations("advisor.programSetup") : null;
  const hintMessage = tSetupBoard && query.hinweis
    ? ({ gesendet: tSetupBoard("sent"), geantwortet: tSetupBoard("replied"), erledigt: tSetupBoard("saved"), leer: tSetupBoard("empty"), fehler: tSetupBoard("failed") } as Record<string, string>)[query.hinweis] ?? null
    : null;

  const href = (step: DurchgangStep) => `${base}?schritt=${encodeURIComponent(step.key)}`;
  const groups = GROUP_ORDER.flatMap((group): [StepGroup, DurchgangStep[]][] => {
    const inGroup = ordered.filter((step) => step.group === group);
    return inGroup.length ? [[group, inGroup]] : [];
  });
  const stepList = (
    <nav aria-label={r("Schritte des Durchgangs", "Walkthrough steps")} className="grid gap-4">
      {groups.map(([group, inGroup]) => (
        <div key={group}>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{groupTitle(group, appLocale)}</p>
          <ol className="mt-1.5 grid gap-1">
            {inGroup.map((step) => (
              <li key={step.key}>
                <Link href={href(step)} aria-current={step.key === current.key ? "step" : undefined} className={`flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 text-[14.5px] ${step.key === current.key ? "bg-[#0b1f3a] font-semibold text-white" : step.missing ? "text-slate-400 hover:bg-slate-100" : "text-slate-700 hover:bg-slate-100"}`} data-step-missing={step.missing ?? undefined}>
                  <span className="min-w-0">{step.title}</span>
                  {step.missing ? <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${step.key === current.key ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>{step.missing === "team" ? r("fehlt noch", "missing") : r("nicht freigegeben", "not shared")}</span> : null}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8" data-durchgang>
        {header}
        <p className="mt-5 max-w-3xl rounded-xl bg-[#f3f1fb] px-4 py-3 text-sm leading-6 text-slate-700">
          {r("Ein Thema nach dem anderen, zum gemeinsamen Durchgehen. Was das Team hier sieht und was nicht, bestimmt allein die Freigabe. Notizen sind nur für dich; Hinweise ans Founder Setup gehen als Nachricht ans Team.", "One topic after another, to go through together. What you see here is set by the team's release. Notes are only for you; hints to Founder Setup go to the team as a message.")}
        </p>
        <DurchgangLayout
          labels={{ hide: r("Schritte ausblenden", "Hide steps"), show: r("Schritte einblenden", "Show steps") }}
          steps={<>
            <details className="rounded-2xl border border-slate-200 bg-white p-3 lg:hidden">
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[#0b1f3a]">{r(`Alle Schritte (${index + 1} von ${ordered.length})`, `All steps (${index + 1} of ${ordered.length})`)}</summary>
              <div className="mt-2">{stepList}</div>
            </details>
            <div className="hidden rounded-2xl border border-slate-200 bg-white p-4 lg:block">{stepList}</div>
          </>}
        >
            <article className="rounded-3xl border border-[#e4e2f0] bg-white p-5 shadow-[0_10px_25px_rgba(15,23,42,0.035)] sm:p-7" aria-labelledby="durchgang-title">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">
                {groupTitle(current.group, appLocale)} · {r(`Schritt ${index + 1} von ${ordered.length}`, `Step ${index + 1} of ${ordered.length}`)}
              </p>
              <h1 id="durchgang-title" className="mt-1 text-2xl font-semibold tracking-tight text-[#0b1f3a] sm:text-3xl">{current.title}</h1>
              {current.tone ? <p className="mt-2"><span className="inline-flex rounded-full bg-violet-50 px-3 py-1 text-sm font-semibold text-violet-900">{toneWord(current.tone, appLocale)}</span></p> : null}
              {current.missing ? (
                <p className={`mt-4 max-w-3xl rounded-2xl px-4 py-3 text-[15.5px] leading-7 ${current.missing === "team" ? "bg-amber-50 text-amber-950" : "bg-slate-100 text-slate-700"}`} data-durchgang-missing={current.missing}>{current.lead}</p>
              ) : current.lead ? <p className="mt-4 max-w-3xl text-[16px] leading-7 text-slate-800">{current.lead}</p> : null}

              {/* Die Grafik des Schritts (09.12.2026): dieselben Bilder wie im ausfuehrlichen Bericht. */}
              {workArea && scalePeople.length > 0 ? (
                <div className="pc-root dg-lines mt-5 grid gap-1 rounded-2xl border border-slate-200 bg-white px-4 py-3" role="group" aria-label={r("Die Linien aller Personen", "Everyone's lines")} data-durchgang-scale>
                  {scalePeople.map((person, personIndex) => (
                    <div key={person.person_id} className="grid gap-0.5 border-b border-slate-100 py-1.5 last:border-b-0" style={{ "--c": PERSON_COLORS[personIndex % PERSON_COLORS.length] } as CSSProperties}>
                      <b className="text-[14px]" style={{ color: "var(--c)" }}>{person.name}</b>
                      <WorkstyleScale
                        profile={person.workstyle}
                        areaKey={workArea}
                        locale={appLocale}
                        showName={false}
                        showPoles={personIndex === scalePeople.length - 1}
                        labels={{ depends: r("↔ kommt auf die Situation an", "↔ depends on the situation"), middle: r("in der Mitte", "in the middle"), notEnough: r("noch zu wenige Antworten", "not enough answers yet") }}
                      />
                    </div>
                  ))}
                  <p className="mt-1 text-[12.5px] leading-5 text-slate-500">
                    {r("Jeder Punkt ist eine Situation aus dem Fragebogen. Ein farbiger Streifen heißt: Die Antworten dieser Person liegen auf beiden Seiten, es kommt auf die Situation an.", "Each dot is one situation from the questionnaire. A coloured band means this person's answers fall on both sides: it depends on the situation.")}
                  </p>
                </div>
              ) : null}
              {current.visual?.kind === "hours" && hoursGrid ? (
                <div className="lb mt-5" style={{ gap: 0, "--c": "#e11d48", "--t": "#fde6ec" } as CSSProperties} data-durchgang-hours>
                  <HoursGrid grid={hoursGrid} locale={appLocale} staff />
                </div>
              ) : null}

              {current.rows.length > 0 && current.visual?.kind !== "workstyle" ? (
                <dl className="mt-5 grid gap-2">
                  {current.rows.map((row, rowIndex) =>
                    row.text ? (
                      <div key={`${row.label}-${rowIndex}`} className="grid gap-1 rounded-xl bg-[#f7f6fb] px-4 py-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
                        <dt className="text-[13.5px] font-semibold text-slate-600">{row.label}</dt>
                        <dd className="text-[15px] leading-6 text-slate-900">
                          {current.visual?.kind === "chips" ? (
                            <span className="flex flex-wrap gap-1.5">
                              {row.text.split(" · ").map((chip) => (
                                <span key={chip} className="inline-flex rounded-full bg-white px-3 py-1 text-[14px] font-medium text-slate-800 ring-1 ring-slate-200">{chip}</span>
                              ))}
                            </span>
                          ) : row.text}
                        </dd>
                      </div>
                    ) : (
                      <p key={`${row.label}-${rowIndex}`} className="mt-3 text-[15px] font-semibold leading-6 text-[#0b1f3a] first:mt-0">{row.label}</p>
                    ),
                  )}
                </dl>
              ) : null}

              {current.questions.length > 0 ? (
                <section className="mt-6 rounded-2xl border border-violet-200 bg-violet-50 p-4" aria-label={r("Fragen fürs Gespräch", "Questions to talk about")}>
                  <h2 className="text-sm font-semibold text-violet-900">{r("Fragen fürs Gespräch", "Questions to talk about")}</h2>
                  <ul className="mt-2 grid gap-2">
                    {current.questions.map((question) => <li key={question} className="text-[15px] leading-6 text-slate-900">{question}</li>)}
                  </ul>
                </section>
              ) : null}
              {current.note ? <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-600">{current.note}</p> : null}
              {setupBoard ? (
                <div className="mt-5" data-durchgang-setup>
                  {hintMessage ? <p role="status" className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800">{hintMessage}</p> : null}
                  <ProgramSetupBoard programId={programId} board={setupBoard} locale={locale} back={`${base}?schritt=setup`} />
                </div>
              ) : null}
              {current.link ? <p className="mt-5"><Link href={current.link.href} className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50">{current.link.label} →</Link></p> : null}
            </article>

            <div className="ws-no-print no-print">
              <DurchgangTools key={current.key} programId={programId} stepTitle={current.title} defaultItem={current.setupTopic} hintItems={hintItems} copy={copy} showHint={!setupBoard && !current.missing} />
            </div>

            <nav aria-label={r("Weiter oder zurück", "Next or back")} className="ws-no-print no-print flex flex-wrap items-center justify-between gap-3">
              {previous ? <Link href={href(previous)} className="inline-flex min-h-12 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50">← {previous.title}</Link> : <span />}
              {next ? <Link href={href(next)} className="inline-flex min-h-12 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-6 text-sm font-semibold text-white hover:opacity-90">{next.title} →</Link> : <Link href={`/advisor/teams/${encodeURIComponent(programId)}`} className="inline-flex min-h-12 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-6 text-sm font-semibold text-white hover:opacity-90">{r("Durchgang beenden", "Finish walkthrough")}</Link>}
            </nav>
        </DurchgangLayout>
      </main>
    </>
  );
}
