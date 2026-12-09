import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { getProgramSetupBoard } from "@/features/teams/programSetupHintsData";
import { ProgramSetupBoard } from "@/features/advisor/ProgramSetupBoard";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };


/**
 * Founder Setup im Team-Arbeitsplatz (02.12.2026, Etappe 2): je Thema der Stand (nur mit aktueller Zustimmung aller, nie Entwuerfe),
 * das Vereinbarte und die Hinweise der Begleitung. Hinweise sieht das Team am Thema; es kann antworten und sie erledigen.
 */
export default async function ProgramTeamSetupPage({ params, searchParams }: { params: Promise<{ programId: string }>; searchParams?: Promise<{ hinweis?: string }> }) {
  const { programId } = await params;
  const { hinweis } = (await searchParams) ?? {};
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/setup`));
  const client = await createClient();
  const [meta, checklist, locale, t, tSetup, tTeams] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getRequestLocale(),
    getTranslations("advisor.programSetup"),
    getTranslations("teams.setup"),
    getTranslations("advisor.programTeams"),
  ]);
  if (!meta || !checklist || !meta.views.includes("setup")) notFound();
  const board = checklist.active ? await getProgramSetupBoard(client, programId) : null;
  const base = `/advisor/teams/${programId}/setup`;
  const message = hinweis === "gesendet" ? t("sent") : hinweis === "geantwortet" ? t("replied") : hinweis === "erledigt" ? t("saved") : hinweis === "leer" ? t("empty") : hinweis === "fehler" ? t("failed") : null;

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProgramTeamHeader meta={meta} active="setup" names={checklist.members.map((m) => m.name)} locale={locale} />
        <h2 className="mt-6 text-xl font-semibold text-[#0b1f3a]">{t("title")}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{t("text")}</p>
        {message ? <p role={hinweis === "fehler" || hinweis === "leer" ? "alert" : "status"} className="mt-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800">{message}</p> : null}
        {!checklist.active ? (
          <p className="mt-4 rounded-2xl border border-[#e4e2f0] bg-white p-5 text-sm text-slate-600">{tTeams(`reasons.${checklist.reason ?? "waiting_consent"}.text`)}</p>
        ) : !board ? null : (
          <>
            <ProgramSetupBoard programId={programId} board={board} locale={locale} back={base} />
          </>
        )}
      </main>
    </>
  );
}
