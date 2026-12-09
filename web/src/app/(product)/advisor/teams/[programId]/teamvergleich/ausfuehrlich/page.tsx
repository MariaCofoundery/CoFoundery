import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import { getProgramLongReportData } from "@/features/advisor/programLongReportData";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { BETA_BLOCKS } from "@/features/modules/ventureBeta/registry";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { TeamLangbericht } from "@/features/reporting/langbericht/TeamLangbericht";
import { getProductTeam } from "@/features/reporting/workstyle/data";
import { WaitingNotice } from "@/features/ui/WaitingNotice";
import { buildTeamValuesReport, type ValueKey } from "@/features/values/valuesModel";
import type { AppLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Der ausfuehrliche Bericht im Team-Arbeitsplatz (02.12.2026): derselbe Bericht wie beim Team, fuer die Begleitung nur lesen.
 *
 * - Grundlage ist der Teamvergleich: ohne "team_compare" auf der Liste gibt es die Seite nicht (wie die Kurzfassung).
 * - Jedes weitere Kapitel nur, wenn sein Bereich auf der Liste steht, und nur ueber die Leser des Programms
 *   (`getProgramLongReportData`), nie ueber die Teamfreigaben der Mitglieder.
 * - Keine Wege ins Team (Founder Setup, Freigaben, Teamseiten), Ansprache in der Ihr-Form mit Hinweis in Kapitel 1.
 */
export default async function ProgramTeamLongReportPage({ params, searchParams }: { params: Promise<{ programId: string }>; searchParams?: Promise<{ art?: string }> }) {
  const { programId } = await params;
  const query = (await searchParams) ?? {};
  const base = `/advisor/teams/${encodeURIComponent(programId)}/teamvergleich`;
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`${base}/ausfuehrlich`));
  const client = await createClient();
  const [meta, checklist, locale, t, tReport] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getRequestLocale(),
    getTranslations("advisor.programTeams.workspace"),
    getTranslations("report.workstyle"),
  ]);
  if (!meta || !checklist || !meta.views.includes("team_compare")) notFound();
  const team = checklist.active ? await getProductTeam(client, meta.teamId) : null;

  const header = (
    <div className="ws-no-print no-print">
      <ProgramTeamHeader meta={meta} active="team_compare" names={checklist.members.map((m) => m.name)} locale={locale} />
      <div className="mt-5"><TeamDepthNav teamId={meta.teamId} current="full" locale={locale as AppLocale} hrefs={{ short: `/advisor/teams/${encodeURIComponent(programId)}/auswertung`, topic: `/advisor/teams/${encodeURIComponent(programId)}/teamvergleich`, full: `/advisor/teams/${encodeURIComponent(programId)}/teamvergleich/ausfuehrlich`, clarify: `/advisor/teams/${encodeURIComponent(programId)}/klaeren` }} /></div>
    </div>
  );

  if (!team || team === "not_ready") {
    return (
      <>
        <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {header}
          <div className="mt-6">
            <WaitingNotice id="advisor-long-not-ready-title" title={tReport("advisorNotReady.title")} text={tReport("advisorNotReady.body")} />
          </div>
        </main>
      </>
    );
  }

  // Namen wie im Bericht (getProductTeam): dieselbe Person heisst in jedem Kapitel gleich.
  const members = team.people.map((person) => ({ personId: person.person_id, name: person.name }));
  const tBeta = await getTranslations("ventureBeta");
  const data = await getProgramLongReportData(client, {
    programId,
    teamId: meta.teamId,
    views: meta.views,
    members,
    locale: locale as AppLocale,
    blockTitle: (key) => (tBeta as unknown as (k: string) => string)(`blocks.${key}.title`),
    blockKeys: BETA_BLOCKS.map((block) => block.key),
  });
  const [tValues, tValueNames] = await Promise.all([getTranslations("teams.values"), getTranslations("profile.values")]);
  const values = data.values
    ? buildTeamValuesReport(data.values, (key: ValueKey) => tValueNames(`names.${key}`), {
        someone: tValues("someone"),
        questionShared: (value) => tValues("questionShared", { value }),
        questionSingle: (value) => tValues("questionSingle", { value }),
        questionGeneral: tValues("questionGeneral"),
      })
    : null;

  // Vereinbarungen kommen nur ueber das Programm (get_program_confirmed_setup), nicht aus dem Teambericht.
  const staffTeam = { ...team, setup: data.chapters.setup ? data.confirmedSetup : [], setup_available: data.chapters.setup };
  const latest = team.people.map((person) => person.workstyle.completed_at).sort().at(-1) ?? null;
  const asOf = latest ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(latest)) : null;

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="report-print-root mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:px-0 print:py-0">
        {header}
        <div className="mt-6">
          <TeamLangbericht
            audience="staff"
            show={data.chapters}
            team={staffTeam}
            locale={locale}
            asOf={asOf}
            startupType={query.art ?? null}
            typeHref={(id) => `${base}/ausfuehrlich${id ? `?art=${encodeURIComponent(id)}` : ""}#s4`}
            backHref={base}
            reportHref={base}
            venture={data.venture}
            ventureHref={`/advisor/teams/${encodeURIComponent(programId)}/vorhaben`}
            strengths={data.strengths}
            values={values}
          />
        </div>
      </main>
    </>
  );
}
