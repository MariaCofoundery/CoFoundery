import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProgramTeamHeader, programTeamHref } from "@/features/advisor/ProgramTeamHeader";
import { ProgramFlowStatus } from "@/features/advisor/ProgramFlowStatus";
import { getProgramFlowStatus } from "@/features/advisor/programFlowData";
import { openFor, stepsOf, type PersonStep } from "@/features/advisor/programChecklistModel";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Ein Team im Programm: Checkliste je Person (Tabelle: Schritt × Person, "erledigt" oder "offen") und der Stand der Werkzeuge.
 * Ohne Zustimmung aller im Team steht nur, wer schon zugestimmt hat. Nur lesen.
 */
export default async function ProgramTeamPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}`));
  const client = await createClient();
  const [meta, checklist, t, tViews, locale] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getTranslations("advisor.programTeams"),
    getTranslations("advisor.teamProgram.views"),
    getRequestLocale(),
  ]);
  if (!meta || !checklist) notFound();
  const names = checklist.members.map((m) => m.name);
  const steps = stepsOf(checklist);
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(iso));
  const stepLabel = (step: PersonStep) => tViews(`items.${step}.title`);
  const missingNames = Array.from(new Set(steps.flatMap((step) => openFor(checklist, step)))).filter(Boolean);
  const tm = checklist.team;
  // Programmablauf (20270604120000): Pflichtschritte und "Team erinnern" auch hier, nicht nur in der Teamliste.
  const flowStatus = checklist.active ? await getProgramFlowStatus(client, programId) : null;

  const tools: { key: string; title: string; text: string; href?: string }[] = [];
  if (tm.teamCompare !== undefined) tools.push({ key: "tc", title: tViews("items.team_compare.title"), text: tm.teamCompare ? t("overview.toolReady") : t("overview.toolTeamCompare"), href: tm.teamCompare ? programTeamHref(programId, "team_compare") : undefined });
  if (tm.ventureCompare !== undefined) tools.push({ key: "vc", title: tViews("items.venture_compare.title"), text: tm.ventureCompare ? t("overview.toolReady") : t("overview.toolVentureCompare"), href: tm.ventureCompare ? `/advisor/teams/${programId}/vorhaben` : undefined });
  if (tm.setup !== undefined) tools.push({ key: "su", title: tViews("items.setup.title"), text: tm.setup ? t("overview.toolSetup") : t("overview.toolSetupNot"), href: programTeamHref(programId, "setup") });
  if (tm.financing !== undefined) tools.push({ key: "fi", title: tViews("items.financing.title"), text: tm.financing ? t("overview.toolFinancing") : t("overview.toolFinancingNot"), href: `/advisor/teams/${programId}/werkzeuge#finanzierung` });
  if (tm.testproject !== undefined) tools.push({ key: "tp", title: tViews("items.testproject.title"), text: tm.testproject ? t("overview.toolTestproject") : t("overview.toolTestprojectNot"), href: `/advisor/teams/${programId}/werkzeuge#testprojekt` });
  if (tm.checkinLast !== undefined) tools.push({ key: "ci", title: tViews("items.checkin.title"), text: tm.checkinLast ? t("overview.toolCheckin", { date: fmt(tm.checkinLast) }) : t("overview.toolCheckinNot"), href: `/advisor/teams/${programId}/werkzeuge#checkin` });

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProgramTeamHeader meta={meta} active="overview" names={names} locale={locale} />

        {!checklist.active ? (
          <section className="mt-6 rounded-3xl border border-[#e4e2f0] bg-white p-6">
            <h2 className="text-xl font-semibold text-[#0b1f3a]">{t(`reasons.${checklist.reason ?? "waiting_consent"}.title`)}</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{t(`reasons.${checklist.reason ?? "waiting_consent"}.text`)}</p>
            <ul className="mt-4 grid gap-2">
              {checklist.members.map((m, index) => (
                <li key={m.personId ?? `x${index}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm">
                  <span className="font-medium text-slate-900">{m.consented ? m.name : "—"}</span>
                  <span className={m.consented ? "font-semibold text-[#0b5f57]" : "text-[#8a4300]"}>{m.consented ? `✓ ${t("overview.consented")}` : t("overview.notYet")}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <section aria-labelledby="program-people" className="min-w-0 rounded-3xl border border-[#e4e2f0] bg-white p-5 sm:p-6">
              <h2 id="program-people" className="text-xl font-semibold text-[#0b1f3a]">{t("overview.perPerson")}</h2>
              <p className="mt-1 text-sm text-slate-500">{t("overview.perPersonText")}</p>
              {/* Handy (Durchsicht 04.12.2026): je Person eine Karte statt einer Tabelle, die breiter ist als der Bildschirm. */}
              <ul className="mt-4 grid gap-3 sm:hidden" data-people-cards>
                {checklist.members.map((m, index) => (
                  <li key={m.personId ?? `p${index}`} className="rounded-2xl border border-slate-200 p-4">
                    <p className="text-sm font-semibold">
                      {m.personId ? <Link href={`/advisor/teams/${programId}/person/${m.personId}`} className="text-violet-800 underline-offset-4 hover:underline">{m.name || "—"}</Link> : "—"}
                    </p>
                    <ul className="mt-2 grid gap-1.5 text-sm">
                      <li className="flex items-baseline justify-between gap-3"><span className="text-slate-800">{t("overview.consent")}</span><span className="shrink-0 font-semibold text-[#0b5f57]">✓ {t("overview.done")}</span></li>
                      {steps.map((step) => (
                        <li key={step} className="flex items-baseline justify-between gap-3">
                          <span className="text-slate-800">{stepLabel(step)}</span>
                          <span className={`shrink-0 ${m.steps[step] ? "font-semibold text-[#0b5f57]" : "text-[#8a4300]"}`}>{m.steps[step] ? `✓ ${t("overview.done")}` : `○ ${t("overview.open")}`}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
              <div className="mt-4 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[420px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th scope="col" className="py-2.5 pr-3 text-left font-semibold text-slate-700">{t("overview.step")}</th>
                      {checklist.members.map((m, index) => (
                        <th key={m.personId ?? `h${index}`} scope="col" className="px-2 py-2.5 text-center font-semibold text-slate-700">
                          {m.personId ? <Link href={`/advisor/teams/${programId}/person/${m.personId}`} className="text-violet-800 underline-offset-4 hover:underline">{m.name || "—"}</Link> : "—"}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 text-slate-800">{t("overview.consent")}</td>
                      {checklist.members.map((m, index) => <td key={`c${index}`} className="px-2 py-2.5 text-center font-semibold text-[#0b5f57]">✓ {t("overview.done")}</td>)}
                    </tr>
                    {steps.map((step) => (
                      <tr key={step} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3 text-slate-800">{stepLabel(step)}</td>
                        {checklist.members.map((m, index) => (
                          <td key={`${step}${index}`} className={`px-2 py-2.5 text-center ${m.steps[step] ? "font-semibold text-[#0b5f57]" : "text-[#8a4300]"}`}>
                            {m.steps[step] ? `✓ ${t("overview.done")}` : `○ ${t("overview.open")}`}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <aside className="grid gap-3">
              <div className="rounded-3xl bg-[#14152b] p-5 text-white">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#c9bbf7]">{t("overview.nextTitle")}</p>
                <p className="mt-2 text-base font-semibold leading-snug">
                  {missingNames.length > 0
                    ? t("overview.nextSome", { names: missingNames.join(", ") })
                    : tm.setup === false
                      ? t("overview.nextNone")
                      : t("overview.nextAllDone")}
                </p>
              </div>
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{t("overview.forTeam")}</p>
              {flowStatus ? (
                <div className="rounded-2xl border border-[#e4e2f0] bg-white p-4">
                  <ProgramFlowStatus programId={programId} status={flowStatus} locale={locale} back={`/advisor/teams/${programId}`} />
                </div>
              ) : null}
              {tools.map((tool) => (
                <div key={tool.key} className="rounded-2xl border border-[#e4e2f0] bg-white p-4">
                  <p className="text-[15px] font-semibold text-[#0b1f3a]">{tool.title}</p>
                  <p className="mt-1 text-sm leading-5 text-slate-600">{tool.text}</p>
                  {tool.href ? <Link href={tool.href} className="mt-2 inline-flex min-h-9 items-center text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{t("overview.toolOpen")}</Link> : null}
                </div>
              ))}
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
