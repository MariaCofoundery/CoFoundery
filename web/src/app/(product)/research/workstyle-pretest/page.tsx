import { getTranslations } from "next-intl/server";
import { getRequestLocale } from "@/i18n/getLocale";
import { currentTeamForInvitation } from "@/features/teams/currentJourneyData";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CURRENT_WORKSTYLE_HREF, CURRENT_WORKSTYLE_VERSION } from "@/features/instruments/workstyle/current";
import { WorkstyleV5Flow } from "@/features/instruments/workstyle/WorkstyleV5Flow";
import { getFounderTeamHomebase } from "@/features/teams/founderTeamHomebaseData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { getMyWorkstylePretest } from "@/features/instruments/workstyle/data";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("report.workstyle");
  return { title: t("individualTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/**
 * Der Workstyle-Fragebogen: nur die aktuelle Fassung 8.5a-v5 (29 Produktfragen, kein Forschungsteil).
 * Die frueheren Fassungen v1-v4 sind seit 28.12.2026 entfernt; ein alter Link mit anderer `version` fuehrt zur aktuellen.
 */
export default async function WorkstylePretestPage({ searchParams }: { searchParams: Promise<{ version?: string; invitationId?: string }> }) {
  const [locale, t] = await Promise.all([getRequestLocale(), getTranslations("workstyleFlow")]);
  const query = await searchParams;
  const version = query.version ?? CURRENT_WORKSTYLE_VERSION;
  if (version !== CURRENT_WORKSTYLE_VERSION) redirect(CURRENT_WORKSTYLE_HREF);
  const { data: { user } } = await getRequestUser();
  const teamId = user && query.invitationId ? await currentTeamForInvitation(await createClient(), user.id, query.invitationId) : null;
  // Phase 11.5: Kontext fuer den Abschluss - wer eingeladen hat bzw. wer im Team
  // ist. Nur Namen fuer den Hinweis "Freigaben fuer ... pruefen"; es wird nichts
  // freigegeben.
  const team = user && teamId ? await getFounderTeamHomebase(teamId, user.id, await createClient()).catch(() => null) : null;
  const completionContext = user && query.invitationId
    ? { teamId, partnerNames: (team?.members ?? []).filter(m => m.userId !== user.id).map(m => m.displayName ?? "Founder") }
    : null;
  const session = user ? await getMyWorkstylePretest(version) : null;
  // Die Erinnerungsfrage kommt einmal: Wer schon Ja oder Nein gesagt hat (eine Zeile), wird nicht noch einmal gefragt.
  const { data: reminderRow } = user ? await (await createClient()).from("onboarding_reminders").select("user_id").maybeSingle() : { data: null };
  return <main lang={locale} className="mx-auto max-w-2xl px-5 py-8 text-slate-900 sm:px-8 sm:py-12">
    <h1 className="text-title font-bold text-balance text-ink md:text-display">{t("entry_title")}</h1>
    {teamId && <p className="mt-4"><Link className="underline" href={`/teams/${teamId}/workstyle`}>{t("entry_back")}</Link> · {t("entry_sharing")}</p>}
    {user ? <WorkstyleV5Flow initialSession={session} context={completionContext} reminderDecided={Boolean(reminderRow)} />
      : <div className="mt-6 space-y-4"><p>{t("entry_intro")}</p><p>{t("entry_answer")}</p><p>{t("entry_no_right")}</p><Link className="underline" href={`/login?next=${encodeURIComponent(`/research/workstyle-pretest?version=${version}`)}`}>{t("entry_login")}</Link></div>}
  </main>;
}
