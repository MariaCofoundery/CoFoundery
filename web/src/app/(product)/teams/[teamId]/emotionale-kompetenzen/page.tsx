import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { EcTeamView } from "@/features/reporting/emotional/EcTeamView";
import { getEcTeam } from "@/features/reporting/emotional/teamData";
import { getFounderTeamHomebase } from "@/features/teams/founderTeamHomebaseData";
import { TeamPageHeader, getTeamLabel } from "@/features/teams/TeamPageHeader";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Emotionale Kompetenzen im Team (02.12.2026). Freiwillig, eigene Freigabe je Bereich, gegenseitig.
 * Die Datenbank entscheidet, was sichtbar ist (get_ec_team); die Seite setzt nichts zusammen. Nur Mitglieder.
 */
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("emotional.report.team");
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function TeamEmotionalCompetencePage({ params, searchParams }: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ freigabe?: string }>;
}) {
  const { teamId } = await params;
  const { freigabe } = await searchParams;
  const pathname = `/teams/${encodeURIComponent(teamId)}/emotionale-kompetenzen`;
  const [supabase, userResult] = await Promise.all([createClient(), getRequestUser()]);
  const user = userResult.data.user;
  if (!user) redirect(`/login?next=${encodeURIComponent(pathname)}`);
  const team = await getFounderTeamHomebase(teamId, user.id, supabase);
  if (!team) return <TeamUnavailable teamId={teamId} />;
  const [t, data, teamLabel] = await Promise.all([getTranslations("emotional.report.team"), getEcTeam(supabase, teamId), getTeamLabel(supabase, teamId)]);
  if (!data) return <TeamUnavailable teamId={teamId} />;
  return <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
    <TeamPageHeader teamId={teamId} active="none" title={t("title")} teamLabel={teamLabel} hideTitle />
    <section className="brand-panel mt-5 rounded-[28px] p-6 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white">{teamLabel}</p>
      <h1 className="mt-2 text-3xl font-semibold leading-tight sm:text-4xl">{t("title")}</h1>
      <p className="mt-3 max-w-2xl text-base leading-7 text-white">{t("lead")}</p>
    </section>
    <EcTeamView teamId={teamId} data={data} status={freigabe ?? null} />
  </main>;
}
