import { notFound, redirect } from "next/navigation";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { loadProgramEvaluation, ventureClarifyItems } from "@/features/advisor/programEvaluationData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import { KlaerBlatt } from "@/features/teams/KlaerBlatt";
import type { AppLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * „Das sollte vor dem Gruenden geklaert werden“ fuer die Begleitung (09.12.2026): dasselbe druckbare Blatt wie beim Team, aus dem, was das Programm
 * sehen darf. Ohne Wege in Teamseiten und ohne den Founder-Setup-Teil (die Begleitung sieht dort nur das gemeinsam Bestaetigte).
 */
export default async function ProgramClarifyPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/klaeren`));
  const client = await createClient();
  const locale = (await getRequestLocale()) as AppLocale;
  const loaded = await loadProgramEvaluation(client, programId, locale);
  if (!loaded) notFound();
  const { meta, checklist, team, data, chapters } = loaded;
  const base = `/advisor/teams/${encodeURIComponent(programId)}`;
  const hrefs = { short: `${base}/auswertung`, topic: `${base}/teamvergleich`, full: `${base}/teamvergleich/ausfuehrlich`, clarify: `${base}/klaeren` };
  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="report-print-root mx-auto min-h-screen w-full max-w-4xl px-4 py-6 sm:px-6 print:max-w-none print:px-0 print:py-0">
        <div className="ws-no-print no-print">
          <ProgramTeamHeader meta={meta} active="team_compare" names={checklist.members.map((m) => m.name)} locale={locale} />
          <div className="mt-5 mb-6"><TeamDepthNav teamId={meta.teamId} current="clarify" locale={locale} hrefs={hrefs} /></div>
        </div>
        <KlaerBlatt
          staff
          showDuties={chapters.components}
          team={team}
          setup={null}
          venture={data && chapters.venture ? ventureClarifyItems(data.venture) : null}
          teamId={meta.teamId}
          teamLabel={meta.teamName}
          locale={locale}
          backHref={base}
        />
      </main>
    </>
  );
}
