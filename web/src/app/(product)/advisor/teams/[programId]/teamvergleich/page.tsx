import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import type { AppLocale } from "@/i18n/config";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { getProgramConfirmedSetup } from "@/features/advisor/teamProgramData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import { getProductTeam } from "@/features/reporting/workstyle/data";
import { TeamWorkstyleReport } from "@/features/reporting/workstyle/TeamWorkstyleReport";
import { WaitingNotice } from "@/features/ui/WaitingNotice";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Teamvergleich im Team-Arbeitsplatz (02.12.2026): derselbe Bericht wie beim Team, aber im Rahmen der Begleitung - mit Advisor-Menue,
 * nur lesen, ohne die Knoepfe des Teams (Stand festhalten, Klaerblatt, "Im Founder Setup festhalten"). Der ausfuehrliche Bericht
 * fuer die Begleitung liegt unter /ausfuehrlich (Reiter oben). Die Daten liest
 * dieselbe Funktion wie beim Team (`getProductTeam`); sie prueft selbst, ob das Programm den Teamvergleich sehen darf.
 */
export default async function ProgramTeamComparePage({ params, searchParams }: { params: Promise<{ programId: string }>; searchParams?: Promise<{ ansicht?: string; art?: string }> }) {
  const { programId } = await params;
  const query = (await searchParams) ?? {};
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/teamvergleich`));
  const client = await createClient();
  const [meta, checklist, locale, t, tReport] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getRequestLocale(),
    getTranslations("advisor.programTeams.workspace"),
    getTranslations("report.workstyle"),
  ]);
  if (!meta || !checklist || !meta.views.includes("team_compare")) notFound();
  const loaded = checklist.active ? await getProductTeam(client, meta.teamId) : null;
  // Vereinbarungen nur ueber das Programm (get_program_confirmed_setup) und nur mit Founder Setup auf der Liste - wie im ausfuehrlichen Bericht.
  const setup = loaded && loaded !== "not_ready" && meta.views.includes("setup") ? await getProgramConfirmedSetup(client, programId) : [];
  const team = loaded && loaded !== "not_ready"
    ? { ...loaded, setup_available: false, setup: setup.map((item) => ({ item_key: item.itemKey, resolution_status: item.resolutionStatus, note: item.note, confirmed_at: item.confirmedAt })) }
    : loaded;
  const full = query.ansicht === "ausfuehrlich";
  const base = `/advisor/teams/${encodeURIComponent(programId)}/teamvergleich`;

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="ws-report mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="ws-no-print">
          <ProgramTeamHeader meta={meta} active="team_compare" names={checklist.members.map((m) => m.name)} locale={locale} />
          <div className="mt-5"><TeamDepthNav teamId={meta.teamId} current="topic" locale={locale as AppLocale} hrefs={{ short: `/advisor/teams/${encodeURIComponent(programId)}/auswertung`, topic: `/advisor/teams/${encodeURIComponent(programId)}/teamvergleich`, full: `/advisor/teams/${encodeURIComponent(programId)}/teamvergleich/ausfuehrlich`, clarify: `/advisor/teams/${encodeURIComponent(programId)}/klaeren` }} /></div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-[#0b1f3a]">{t("compareTitle", { team: meta.teamName ?? "—" })}</h1>
          {team && team !== "not_ready" ? <div className="ws-no-print"><PrintReportButton label={tReport("print")} /></div> : null}
        </div>
        <p className="ws-no-print mt-2 max-w-3xl rounded-xl bg-[#f3f1fb] px-4 py-3 text-sm leading-6 text-slate-700" data-advisor-compare-frame>{t("compareFrame")}</p>
        <div className="mt-6">
          {!team || team === "not_ready" ? (
            <WaitingNotice id="advisor-not-ready-title" title={tReport("advisorNotReady.title")} text={tReport("advisorNotReady.body")} />
          ) : (
            <TeamWorkstyleReport
              locale={locale}
              team={team}
              canDiscuss={false}
              audience="staff"
              ventureHref={checklist.active && meta.views.includes("venture_compare") ? `/advisor/teams/${encodeURIComponent(programId)}/vorhaben` : null}
              full={full}
              startupType={query.art ?? null}
              typeHref={(id) => {
                const params = new URLSearchParams();
                if (full) params.set("ansicht", "ausfuehrlich");
                if (id) params.set("art", id);
                const qs = params.toString();
                return `${base}${qs ? `?${qs}` : ""}#komponenten`;
              }}
            />
          )}
        </div>
      </main>
    </>
  );
}
