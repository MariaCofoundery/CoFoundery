import Link from "next/link";
import { programLongReportChapters } from "@/features/advisor/programLongReportModel";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProgramTeamHeader, programTeamHref } from "@/features/advisor/ProgramTeamHeader";
import { ProgramFlowStatus } from "@/features/advisor/ProgramFlowStatus";
import { getProgramFlowStatus } from "@/features/advisor/programFlowData";
import { openFor, stepsOf, type PersonStep } from "@/features/advisor/programChecklistModel";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { ProgramCheckIn } from "@/features/advisor/ProgramCheckIn";
import { ProgramProfileView } from "@/features/advisor/ProgramProfile";
import { ProgramTeamAdmin } from "@/features/advisor/ProgramTeamAdmin";
import { findMyProgram } from "@/features/advisor/programWorkspace";
import { getOrgMembers } from "@/features/advisor/orgData";
import { hasOrgFeature } from "@/features/advisor/orgFeatures";
import { getOrgProgramEnd, getOrgProgramExtension } from "@/features/advisor/programExtensionData";
import { getCheckIns, getProgramAccess, getProgramOrgData, getProgramProfile } from "@/features/advisor/teamProgramData";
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
export default async function ProgramTeamPage({ params, searchParams }: { params: Promise<{ programId: string }>; searchParams?: Promise<{ extension?: string; verwaltung?: string }> }) {
  const { programId } = await params;
  const query = (await searchParams) ?? {};
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}`));
  const client = await createClient();
  const [meta, checklist, t, tViews, tp, locale] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getTranslations("advisor.programTeams"),
    getTranslations("advisor.teamProgram.views"),
    getTranslations("advisor.teamProgram"),
    getRequestLocale(),
  ]);
  if (!meta || !checklist) notFound();
  // Umbau 04.12.2026: Gespraech zum Stand, Programmprofil, „Zum Team“ und die Verwaltung (Verlaengern, Stammdaten, Freigaben) stehen jetzt
  // hier statt auf „Ziele & Aufgaben“ und „Notizen“. Sieht die Person das Team ueber keine Organisation, fehlen nur diese Teile.
  const found = await findMyProgram(client, programId);
  const isActive = Boolean(found?.program.isActive && checklist.active);
  const [members, checkIns, profile, orgData, programEnd, programExtension, accessRows] = found
    ? await Promise.all([
        getOrgMembers(client, found.org.id),
        isActive ? getCheckIns(client, programId) : Promise.resolve([]),
        isActive ? getProgramProfile(client, programId) : Promise.resolve(null),
        isActive ? getProgramOrgData(client, programId) : Promise.resolve(null),
        isActive ? getOrgProgramEnd(client, programId) : Promise.resolve(null),
        isActive ? getOrgProgramExtension(client, programId) : Promise.resolve(null),
        getProgramAccess(client, found.org.id),
      ])
    : [[], [], null, null, null, null, []];
  const contactNames = found ? found.program.contactUserIds.map((id) => members.find((member) => member.userId === id)?.displayName ?? tp("unnamedPerson")) : [];
  const facts = found ? [found.program.batch, found.program.category, found.program.isAlumni ? tp("metaAlumni") : null].filter(Boolean).join(" · ") : "";
  const admin = found ? (
    <ProgramTeamAdmin
      programId={programId}
      teamId={found.program.teamId}
      active={isActive}
      orgData={hasOrgFeature(found.org, "orgdata")}
      data={orgData}
      end={programEnd}
      extension={programExtension}
      extensionStatus={query.extension}
      access={accessRows}
      open={Boolean(query.extension || query.verwaltung)}
    />
  ) : null;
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
  // Alle Auswertungen sind von hier erreichbar (09.12.2026): der ausfuehrliche Bericht mit allen Kapiteln, die das Programm sehen darf, und die Personen.
  if (tm.teamCompare !== undefined) {
    const chapters = programLongReportChapters(meta.views);
    const names = [t("overview.chapters.together"), ...(chapters.components ? [t("overview.chapters.components")] : []), ...(chapters.strengths ? [t("overview.chapters.strengths")] : []), ...(chapters.values ? [t("overview.chapters.values")] : []), ...(chapters.venture ? [t("overview.chapters.venture")] : []), ...(chapters.setup ? [t("overview.chapters.setup")] : [])];
    tools.push({ key: "lb", title: t("overview.toolLongTitle"), text: tm.teamCompare ? t("overview.toolLongText", { chapters: names.join(", ") }) : t("overview.toolTeamCompare"), href: tm.teamCompare ? `${programTeamHref(programId, "team_compare")}/ausfuehrlich` : undefined });
  }
  if (tm.ventureCompare !== undefined) tools.push({ key: "vc", title: tViews("items.venture_compare.title"), text: tm.ventureCompare ? t("overview.toolReady") : t("overview.toolVentureCompare"), href: tm.ventureCompare ? `/advisor/teams/${programId}/vorhaben` : undefined });
  tools.push({ key: "pe", title: t("overview.toolPeopleTitle"), text: t("overview.toolPeopleText"), href: programTeamHref(programId, "people") });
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
            <div className="grid min-w-0 gap-5">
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
            {/* Gespraech zum Stand und Programmprofil (vorher „Ziele & Aufgaben › Stand im Programm“). */}
            {isActive ? <ProgramCheckIn programId={programId} checkIns={checkIns} returnTo={`/advisor/teams/${programId}`} /> : null}
            {isActive ? <ProgramProfileView profile={profile} /> : null}
            </div>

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
              {found ? (
                <div className="rounded-2xl border border-[#e4e2f0] bg-white p-4" data-team-info>
                  <p className="text-[15px] font-semibold text-[#0b1f3a]">{t("overview.teamInfoTitle")}</p>
                  <p className="mt-2">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${found.program.isActive ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
                      {found.program.isActive ? tp("statusActive") : tp("statusWaiting", { approved: found.program.approvedCount, total: found.program.memberCount })}
                    </span>
                  </p>
                  {facts ? <p className="mt-2 text-sm leading-5 text-slate-600">{facts}</p> : null}
                  {contactNames.length > 0 ? <p className="mt-1 text-sm leading-5 text-slate-600">{tp("contactsLabel")}: {contactNames.join(", ")}</p> : null}
                </div>
              ) : null}
            </aside>
          </div>
        )}
        {admin}
      </main>
    </>
  );
}
