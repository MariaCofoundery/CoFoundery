import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { getProgramCheckIns, getProgramChecklist, getProgramFinancing, getProgramMeta, getProgramTestProjects } from "@/features/advisor/programTeamsData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import teamsDe from "../../../../../../../messages/de/teams.json";
import teamsEn from "../../../../../../../messages/en/teams.json";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

const CARD = "min-w-0 rounded-3xl border border-[#e4e2f0] bg-white p-5 sm:p-6";

/**
 * Finanzierungs-Check, Check-in und Testprojekt des Teams, wie das Programm sie sieht (Accelerator-Programm, 01.12.2026): nur, was das Team
 * abgegeben oder gemeinsam festgehalten hat. Check-in zusammengezählt (ohne Notizen und Einzelantworten), Testprojekt je Paar. Nur lesen.
 */
export default async function ProgramToolsPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/werkzeuge`));
  const client = await createClient();
  const [meta, checklist, t, locale] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getTranslations("advisor.programTeams"),
    getRequestLocale(),
  ]);
  if (!meta || !checklist?.active) notFound();
  const has = (view: string) => meta.views.includes(view as never);
  if (!has("financing") && !has("checkin") && !has("testproject")) notFound();
  const [financing, checkins, projects] = await Promise.all([
    has("financing") ? getProgramFinancing(client, meta.teamId) : Promise.resolve(null),
    has("checkin") ? getProgramCheckIns(client, meta.teamId) : Promise.resolve(null),
    has("testproject") ? getProgramTestProjects(client, meta.teamId) : Promise.resolve(null),
  ]);
  const copy = (locale === "en" ? teamsEn : teamsDe) as unknown as {
    financing: { items: Record<string, { title: string }>; alignment: { questions?: Record<string, Record<string, string>> } };
    setup: { items: Record<string, { title: string }> };
  };
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(iso));
  const status = (key: string) => (t.has(`tools.status.${key}`) ? t(`tools.status.${key}`) : key);
  const topicTitle = (topic: { item_key: string | null; custom_text: string | null }) => topic.custom_text ?? (topic.item_key ? copy.setup.items[topic.item_key]?.title ?? topic.item_key : "");
  const questions = copy.financing.alignment.questions ?? {};

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProgramTeamHeader meta={meta} active="tools" names={checklist.members.map((m) => m.name)} locale={locale} />
        <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-600">{t("tools.text")}</p>
        <div className="mt-5 grid gap-5">
          {has("financing") ? (
            <section id="finanzierung" className={`${CARD} scroll-mt-24`} aria-labelledby="tool-fin">
              <h2 id="tool-fin" className="text-xl font-semibold text-[#0b1f3a]">{t("tools.financing")}</h2>
              {financing ? (
                <>
                  <h3 className="mt-4 text-sm font-semibold text-slate-800">{t("tools.financingItems")}</h3>
                  {financing.items.length === 0 ? <p className="mt-2 text-sm text-slate-500">{t("tools.financingNone")}</p> : null}
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {financing.items.map((item) => (
                      <li key={item.item_key} className="flex items-start justify-between gap-3 rounded-xl bg-[#f7f6fb] px-3 py-2 text-sm">
                        <span className="min-w-0 text-slate-800">{copy.financing.items[item.item_key]?.title ?? item.item_key}</span>
                        <span className={`shrink-0 font-medium ${item.status === "done" ? "text-[#0b5f57]" : "text-slate-500"}`}>{item.status === "done" ? "✓ " : ""}{status(item.status)}</span>
                      </li>
                    ))}
                  </ul>
                  <h3 className="mt-5 text-sm font-semibold text-slate-800">{t("tools.financingAlignments")}</h3>
                  {financing.alignments.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">{t("overview.toolFinancingNot")}</p>
                  ) : (
                    financing.alignments.map((alignment) => (
                      <div key={alignment.started_at} className="mt-3 overflow-x-auto">
                        <p className="text-xs text-slate-500">{fmt(alignment.started_at)}</p>
                        <table className="mt-1 w-full min-w-[420px] border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-slate-200"><th scope="col" className="py-2 pr-3 text-left font-semibold text-slate-700">&nbsp;</th>{alignment.people.map((p, index) => <th key={index} scope="col" className="px-2 py-2 text-left font-semibold text-slate-700">{p.name}</th>)}</tr>
                          </thead>
                          <tbody>
                            {Object.keys(questions).filter((q) => alignment.people.some((p) => p.answers[q])).map((q) => (
                              <tr key={q} className="border-b border-slate-100 align-top">
                                <td className="py-2 pr-3 text-slate-800">{questions[q]?.title ?? q}</td>
                                {alignment.people.map((p, index) => <td key={index} className="px-2 py-2 text-slate-700">{questions[q]?.[p.answers[q] ?? ""] ?? (p.answers[q] === "unsure" ? "?" : "—")}</td>)}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))
                  )}
                </>
              ) : (
                <p className="mt-3 text-sm text-slate-500">{t("tools.financingNone")}</p>
              )}
            </section>
          ) : null}

          {has("checkin") ? (
            <section id="checkin" className={`${CARD} scroll-mt-24`} aria-labelledby="tool-ci">
              <h2 id="tool-ci" className="text-xl font-semibold text-[#0b1f3a]">{t("tools.checkin")}</h2>
              {checkins ? (
                <>
                  <p className="mt-1 text-sm text-slate-500">{t("tools.checkinInterval", { days: checkins.interval_days })}</p>
                  {checkins.rounds.length === 0 ? <p className="mt-3 text-sm text-slate-500">{t("tools.checkinNone")}</p> : null}
                  {checkins.rounds.map((round) => (
                    <div key={round.started_at} className="mt-4">
                      <h3 className="text-sm font-semibold text-slate-800">{t("tools.checkinRound", { date: fmt(round.closed_at ?? round.started_at) })}</h3>
                      <ul className="mt-2 grid gap-1.5">
                        {round.topics.map((topic) => (
                          <li key={`${topic.item_key}${topic.custom_text}`} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-[#f7f6fb] px-3 py-2 text-sm">
                            <span className="min-w-0 text-slate-800">{topicTitle(topic)}</span>
                            <span className="text-slate-600">{t("tools.checkinCounts", { same: topic.same, partly: topic.partly, talk: topic.talk })}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </>
              ) : (
                <p className="mt-3 text-sm text-slate-500">{t("tools.checkinNone")}</p>
              )}
            </section>
          ) : null}

          {has("testproject") ? (
            <section id="testprojekt" className={`${CARD} scroll-mt-24`} aria-labelledby="tool-tp">
              <h2 id="tool-tp" className="text-xl font-semibold text-[#0b1f3a]">{t("tools.testproject")}</h2>
              {projects && projects.projects.length > 0 ? (
                projects.projects.map((project) => (
                  <article key={project.project_id} className="mt-4 rounded-2xl border border-slate-200 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{t("tools.pair", { a: project.pair[0] ?? "—", b: project.pair[1] ?? "—" })}</p>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">{project.title || "—"}</h3>
                    {project.task ? <p className="mt-1 text-sm leading-6 text-slate-700">{project.task}</p> : null}
                    <p className="mt-1 text-xs text-slate-500">{project.started_at ? fmt(project.started_at) : ""}{project.ends_at ? ` – ${fmt(project.ends_at)}` : ""}</p>
                    {project.phases.map((phase) => (
                      <div key={phase.phase} className="mt-3">
                        <p className="text-sm font-semibold text-slate-800">{phase.phase === "closing" ? t("tools.phaseClosing") : t("tools.phaseInterim")}</p>
                        <ul className="mt-1 grid gap-1 text-sm text-slate-700">
                          {phase.people.map((p, index) => (
                            <li key={index}>
                              <b>{p.name}</b>{p.outcome ? `: ${t(`tools.outcome.${p.outcome}`)}` : ""}
                              {p.answers.length > 0 ? (
                                <ul className="ml-4 mt-0.5 list-disc text-slate-600">{p.answers.map((a, i) => <li key={i}><span className="text-slate-500">{a.q}</span> {a.a}</li>)}</ul>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </article>
                ))
              ) : (
                <p className="mt-3 text-sm text-slate-500">{t("tools.testprojectNone")}</p>
              )}
            </section>
          ) : null}
        </div>
      </main>
    </>
  );
}
