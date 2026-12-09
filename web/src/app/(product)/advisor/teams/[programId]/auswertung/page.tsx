import { notFound, redirect } from "next/navigation";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { buildProgramGlance } from "@/features/advisor/programGlanceData";
import { loadProgramEvaluation } from "@/features/advisor/programEvaluationData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { reportText } from "@/features/reporting/workstyle/display";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import { TeamGlance } from "@/features/teams/TeamGlance";
import { WaitingNotice } from "@/features/ui/WaitingNotice";
import type { AppLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Die Auswertung, erste Stufe (09.12.2026): dieselbe Uebersicht wie bei den Foundern („Wir auf einen Blick“, Karten oder nebeneinander) - zuerst
 * ein Bild, dann tiefer ueber die Stufen-Leiste (Je Thema, Ausfuehrlich, Klaeren). Nur Bereiche auf der Liste des Programms, nur lesen.
 */
export default async function ProgramEvaluationPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/auswertung`));
  const client = await createClient();
  const locale = (await getRequestLocale()) as AppLocale;
  const loaded = await loadProgramEvaluation(client, programId, locale);
  if (!loaded) notFound();
  const { meta, checklist, team, members, data } = loaded;
  const r = (de: string, en: string) => reportText(locale, de, en);
  const base = `/advisor/teams/${encodeURIComponent(programId)}`;
  const hrefs = { short: `${base}/auswertung`, topic: `${base}/teamvergleich`, full: `${base}/teamvergleich/ausfuehrlich`, clarify: `${base}/klaeren` };

  const header = (
    <div className="ws-no-print no-print">
      <ProgramTeamHeader meta={meta} active="team_compare" names={checklist.members.map((m) => m.name)} locale={locale} />
    </div>
  );
  if (!data) {
    return (
      <>
        <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {header}
          <div className="mt-6">
            <WaitingNotice id="auswertung-waiting" title={r("Die Auswertung ist noch nicht bereit", "The evaluation is not ready yet")} text={r("Sobald das Team seine Auswertung freigegeben hat, steht sie hier.", "Once the team has released its evaluation it appears here.")} />
          </div>
        </main>
      </>
    );
  }
  const { glance, setup } = await buildProgramGlance({ client, teamId: meta.teamId, team, data, views: meta.views, members, locale });
  const name = meta.teamName ?? "—";
  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8" data-program-glance>
        {header}
        <div className="ws-no-print no-print mt-5">
          <TeamDepthNav teamId={meta.teamId} current="short" locale={locale} hrefs={hrefs} />
        </div>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-[#0b1f3a]">{r(`${name} auf einen Blick`, `${name} at a glance`)}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {r("Zuerst das Bild, dann tiefer: Über die Stufen oben geht es zu den einzelnen Themen und zum ausführlichen Bericht. Nur Bereiche, die das Programm sehen darf, nur lesen.", "First the picture, then deeper: the steps above lead to the individual topics and the full report. Only areas the programme may see, read-only.")}
        </p>
        <div className="mt-5">
          <TeamGlance
            data={glance}
            locale={locale}
            teamId={meta.teamId}
            setup={setup}
            teamName={name}
            nextHref={base}
            staff
            staffLinks={{
              workstyle: hrefs.topic,
              roles: `${hrefs.full}#s4`,
              strengths: `${hrefs.full}#s4s`,
              values: `${hrefs.full}#s4v`,
              venture: meta.views.includes("venture_compare") ? `${base}/vorhaben` : null,
              setup: meta.views.includes("setup") ? `${base}/setup` : null,
            }}
          />
        </div>
      </main>
    </>
  );
}
