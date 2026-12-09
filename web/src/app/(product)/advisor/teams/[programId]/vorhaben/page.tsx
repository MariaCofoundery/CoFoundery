import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import type { AppLocale } from "@/i18n/config";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { WaitingNotice } from "@/features/ui/WaitingNotice";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { BetaTeamReport } from "@/features/modules/ui/BetaTeamReport";
import { compareBeta } from "@/features/modules/ventureBeta/compare";
import { loadBetaComparison } from "@/features/modules/ventureBeta/teamData";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/** Der Vorhaben-Vergleich des Teams, wie das Programm ihn sieht - derselbe Bericht wie beim Team, ohne die Wege ins Founder Setup. Nur lesen. */
export default async function ProgramVenturePage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/vorhaben`));
  const client = await createClient();
  const [meta, checklist, t, locale] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getTranslations("advisor.programTeams"),
    getRequestLocale(),
  ]);
  if (!meta || !checklist?.active || !meta.views.includes("venture_compare")) notFound();
  const comparison = await loadBetaComparison(client, meta.teamId);
  const results = comparison && comparison.status === "ready" ? compareBeta(comparison.people) : null;
  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProgramTeamHeader meta={meta} active="venture_compare" names={checklist.members.map((m) => m.name)} locale={locale} />
        {meta.views.includes("team_compare") ? (
          <div className="ws-no-print no-print mt-5">
            <TeamDepthNav
              teamId={meta.teamId}
              current="topic"
              locale={locale as AppLocale}
              hrefs={{
                short: `/advisor/teams/${encodeURIComponent(programId)}/auswertung`,
                topic: `/advisor/teams/${encodeURIComponent(programId)}/vorhaben`,
                full: `/advisor/teams/${encodeURIComponent(programId)}/teamvergleich/ausfuehrlich#s5`,
                clarify: `/advisor/teams/${encodeURIComponent(programId)}/klaeren`,
              }}
            />
          </div>
        ) : null}
        <div className="mt-6">
          {results ? (
            <BetaTeamReport results={results} teamId={meta.teamId} links={null} readOnly />
          ) : (
            <WaitingNotice id="program-venture-waiting" title={t("venture.waitingTitle")} text={t("venture.waitingText")} />
          )}
        </div>
      </main>
    </>
  );
}
