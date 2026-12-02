import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { stepsOf } from "@/features/advisor/programChecklistModel";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Personen im Team-Arbeitsplatz (02.12.2026): je Person eine Karte mit dem Stand der Schritte (erledigt/offen, keine Inhalte) und dem Weg
 * zu allem, was die Person mit dem Programm teilt. Ohne Zustimmung aller bleibt das Team zu.
 */
export default async function ProgramTeamPeoplePage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/personen`));
  const client = await createClient();
  const [meta, checklist, t, tw, tViews, locale] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getTranslations("advisor.programTeams"),
    getTranslations("advisor.programTeams.workspace"),
    getTranslations("advisor.teamProgram.views"),
    getRequestLocale(),
  ]);
  if (!meta || !checklist) notFound();
  const steps = stepsOf(checklist);
  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProgramTeamHeader meta={meta} active="people" names={checklist.members.map((m) => m.name)} locale={locale} />
        <h2 className="mt-6 text-xl font-semibold text-[#0b1f3a]">{tw("peopleTitle")}</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">{checklist.active ? tw("peopleText") : t(`reasons.${checklist.reason ?? "waiting_consent"}.text`)}</p>
        <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3" data-program-people>
          {checklist.members.map((m, index) => (
            <li key={m.personId ?? `p${index}`} className="rounded-3xl border border-[#e4e2f0] bg-white p-5">
              <p className="text-lg font-semibold text-[#0b1f3a]">{m.consented ? m.name || "—" : "—"}</p>
              <p className={`mt-1 text-sm ${m.consented ? "text-[#0b5f57]" : "text-[#8a4300]"}`}>{m.consented ? `✓ ${t("overview.consented")}` : t("overview.notYet")}</p>
              {checklist.active ? (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {steps.map((step) => (
                    <li key={step} className={`rounded-full px-2.5 py-1 text-xs font-medium ${m.steps[step] ? "bg-[#e3f3ef] text-[#0b5f57]" : "bg-[#f1f0f7] text-[#4a4d68]"}`}>
                      {m.steps[step] ? "✓ " : ""}{tViews(`items.${step}.title`)}
                    </li>
                  ))}
                </ul>
              ) : null}
              {checklist.active && m.personId ? (
                <Link href={`/advisor/teams/${encodeURIComponent(programId)}/person/${encodeURIComponent(m.personId)}`} className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
                  {t("overview.toolOpen")}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
