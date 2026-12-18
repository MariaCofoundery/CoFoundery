import { getTranslations } from "next-intl/server";
import { getRequestLocale } from "@/i18n/getLocale";
import { currentTeamForInvitation } from "@/features/teams/currentJourneyData";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CURRENT_WORKSTYLE_HREF, CURRENT_WORKSTYLE_VERSION } from "@/features/instruments/workstyle/current";
import { WorkstylePretestV2 } from "@/features/instruments/workstyle/WorkstylePretestV2";
import { WorkstyleProfileFlow } from "@/features/instruments/workstyle/WorkstyleProfileFlow";
import { WorkstyleV5Flow } from "@/features/instruments/workstyle/WorkstyleV5Flow";
import { getFounderTeamHomebase } from "@/features/teams/founderTeamHomebaseData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { getMyWorkstylePretest } from "@/features/instruments/workstyle/data";
import { WorkstylePretest } from "@/features/instruments/workstyle/WorkstylePretest";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("report.workstyle");
  return { title: t("individualTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function WorkstylePretestPage({ searchParams }: { searchParams: Promise<{ version?: string; invitationId?: string; teil?: string }> }) {
  const [locale, t] = await Promise.all([getRequestLocale(), getTranslations("workstyleFlow")]);
  const query = await searchParams;
  const version = query.version ?? CURRENT_WORKSTYLE_VERSION;
  if (!["8.5a-v1", "8.5a-v2", "8.5a-v3", "8.5a-v4", "8.5a-v5"].includes(version)) notFound();
  const { data: { user } } = await getRequestUser();
  // Phase 10 - Cutover: Fruehere Fassungen nur noch fuer Menschen, die dort
  // schon eine Teilnahme haben (HISTORICAL). Alle anderen - auch ohne
  // Anmeldung - landen in der aktuellen Fassung.
  // Seit v4: eine leere v3-Teilnahme (nichts beantwortet, keine Einwilligung) hat nichts fortzusetzen.
  const earlier = version !== CURRENT_WORKSTYLE_VERSION && user ? await getMyWorkstylePretest(version) : null;
  if (version !== CURRENT_WORKSTYLE_VERSION && (version === "8.5a-v4" || !earlier || (version === "8.5a-v3" && !earlier.submitted_at && !earlier.consent_version && earlier.answers.length === 0))) {
    redirect(query.invitationId ? `${CURRENT_WORKSTYLE_HREF}&invitationId=${encodeURIComponent(query.invitationId)}` : CURRENT_WORKSTYLE_HREF);
  }
  const teamId = user && query.invitationId ? await currentTeamForInvitation(await createClient(), user.id, query.invitationId) : null;
  // Phase 11.5: Kontext fuer den Abschluss - wer eingeladen hat bzw. wer im Team
  // ist. Nur Namen fuer den Hinweis "Freigaben fuer ... pruefen"; es wird nichts
  // freigegeben.
  const team = user && teamId ? await getFounderTeamHomebase(teamId, user.id, await createClient()).catch(() => null) : null;
  const completionContext = user && query.invitationId
    ? { teamId, partnerNames: (team?.members ?? []).filter(m => m.userId !== user.id).map(m => m.displayName ?? "Founder") }
    : null;
  const research = version === "8.5a-v3" && query.teil === "forschung";
  // Aktuelle Fassung: nur die 29 Produktfragen, kein Forschungsteil.
  if (version === "8.5a-v5") {
    const [session, previousV4, previousV3] = user ? await Promise.all([getMyWorkstylePretest(version), getMyWorkstylePretest("8.5a-v4"), getMyWorkstylePretest("8.5a-v3")]) : [null, null, null];
    const previous = previousV4?.submitted_at ? previousV4 : previousV3;
    // Die Erinnerungsfrage kommt einmal: Wer schon Ja oder Nein gesagt hat (eine Zeile), wird nicht noch einmal gefragt.
    const { data: reminderRow } = user ? await (await createClient()).from("onboarding_reminders").select("user_id").maybeSingle() : { data: null };
    return <main lang={locale} className="mx-auto max-w-2xl px-5 py-8 text-slate-900 sm:px-8 sm:py-12">
      <h1 className="text-title font-bold text-balance text-ink md:text-display">{t("entry_title")}</h1>
      {teamId && <p className="mt-4"><Link className="underline" href={`/teams/${teamId}/workstyle`}>{t("entry_back")}</Link> · {t("entry_sharing")}</p>}
      {user ? <WorkstyleV5Flow initialSession={session} context={completionContext} previousVersion={Boolean(previous?.submitted_at)} reminderDecided={Boolean(reminderRow)} />
        : <div className="mt-6 space-y-4"><p>{t("entry_intro")}</p><p>{t("entry_answer")}</p><p>{t("entry_no_right")}</p><Link className="underline" href={`/login?next=${encodeURIComponent(`/research/workstyle-pretest?version=${version}`)}`}>{t("entry_login")}</Link></div>}
      {previous && !previous.withdrawn_at && <p className="mt-8"><Link className="underline" href="/me/profile/workstyle">{t("entry_previous")}</Link></p>}
    </main>;
  }
  if (version === "8.5a-v2" || version === "8.5a-v3") {
    const [session, historical, historicalV2] = user ? await Promise.all([getMyWorkstylePretest(version), getMyWorkstylePretest("8.5a-v1"), version === "8.5a-v3" ? getMyWorkstylePretest("8.5a-v2") : Promise.resolve(null)]) : [null, null, null];
    return <main lang={locale} className="mx-auto max-w-2xl px-5 py-8 text-slate-900 sm:px-8 sm:py-12">
      <h1 className="text-title font-bold text-balance text-ink md:text-display">{research ? t("research_title") : t("entry_title")}</h1>
      {teamId && <p className="mt-4"><Link className="underline" href={`/teams/${teamId}/workstyle`}>{t("entry_back")}</Link> · {t("entry_sharing")}</p>}
      {/* Phase 11.6: Aktuelle Fassung - Arbeitsprofil (29 Core) und freiwillige
          Forschung getrennt; fruehere Fassung 8.5a-v2 unveraendert. */}
      {user ? (version === "8.5a-v3"
        ? <WorkstyleProfileFlow key={research ? "research" : "profile"} part={research ? "research" : "profile"} initialSession={session} context={completionContext} />
        : <WorkstylePretestV2 key={version} version={version} initialSession={session} context={completionContext} />)
        : <div className="mt-6 space-y-4"><p>{t("entry_intro")}</p><p>{t("entry_answer")}</p><p>{t("entry_no_right")}</p><Link className="underline" href={`/login?next=${encodeURIComponent(`/research/workstyle-pretest?version=${version}${research ? "&teil=forschung" : ""}`)}`}>{t("entry_login")}</Link></div>}
      {historicalV2 && !historicalV2.withdrawn_at && <p className="mt-8"><Link className="underline" href="/research/workstyle-pretest?version=8.5a-v2">{t("entry_previous")}</Link></p>}
      {historical && !historical.withdrawn_at && <p className="mt-8"><Link className="underline" href="/research/workstyle-pretest?version=8.5a-v1">{t("entry_earlier")}</Link></p>}
    </main>;
  }
  return <main lang="de" className="mx-auto max-w-3xl px-4 py-10 text-slate-900">
    <p className="text-sm font-semibold text-violet-700">Forschung · Entwicklungsfassung 8.5a-v1</p>
    <h1 className="mt-2 text-title font-bold text-balance text-ink md:text-display">Wie arbeitest du als Founder?</h1>
    <p className="mt-4 leading-7">20 gemeinsame Fragen zu deiner Arbeitsweise, danach 5–6 zusätzliche Forschungsfragen. Es gibt keine richtigen oder falschen Antworten und keinen Matchscore.</p>
    {user ? <WorkstylePretest initialSession={await getMyWorkstylePretest()} /> : <p className="mt-6"><Link className="underline" href="/login?next=%2Fresearch%2Fworkstyle-pretest%3Fversion%3D8.5a-v1">Anmelden und den Pretest kennenlernen</Link>. Vor der Teilnahme entscheidest du separat über die Forschungseinwilligung.</p>}
  </main>;
}
