import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import { ProgramTeamChips } from "@/features/advisor/ProgramTeamChips";
import { ProgramFlowStatus } from "@/features/advisor/ProgramFlowStatus";
import { getProgramFlowStatus } from "@/features/advisor/programFlowData";
import { teamState, type TeamState } from "@/features/advisor/programChecklistModel";
import { listStaffPrograms } from "@/features/advisor/programTeamsData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

const FILTERS = ["all", "waiting_consent", "open_steps", "ready_for_setup", "mine"] as const;
type Filter = (typeof FILTERS)[number];

/**
 * Teams im Programm (Accelerator-Programm, 01.12.2026): die Teams, die ein Programm sehen darf - Leitung alle, zugeordnete Coaches ihre.
 * Pro Team Klartext-Chips, was erledigt und was offen ist; ohne Zustimmung aller bleibt ein Team zu. Nur lesen.
 */
export default async function AdvisorTeamsPage({ searchParams }: { searchParams?: Promise<{ filter?: string; erinnert?: string }> }) {
  const { filter: raw, erinnert } = (await searchParams) ?? {};
  const filter: Filter = (FILTERS as readonly string[]).includes(raw ?? "") ? (raw as Filter) : "all";
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/teams"));
  const [t, locale] = await Promise.all([getTranslations("advisor.programTeams"), getRequestLocale()]);
  const client = await createClient();
  const programs = await listStaffPrograms(client);
  // Programmablauf (20270604120000): Pflichtschritte je offenem Team; ohne Ablauf oder ohne Zustimmung aller steht hier nichts.
  const flowStatus = new Map(await Promise.all(programs.filter((program) => program.checklist?.active).map(async (program) => [program.programId, await getProgramFlowStatus(client, program.programId)] as const)));
  const tFlow = await getTranslations("advisor.programFlow.status");

  const stateOf = (program: (typeof programs)[number]): TeamState => (program.checklist ? teamState(program.checklist) : "waiting_consent");
  const shown = programs.filter((program) => (filter === "all" ? true : filter === "mine" ? program.isContact : stateOf(program) === filter));
  const href = (f: Filter) => (f === "all" ? "/advisor/teams" : `/advisor/teams?filter=${f}`);

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <AdvisorPageHeader
          eyebrow={t("nav")}
          title={t("pageTitle")}
          text={t("pageText")}
          action={
            <Link href="/advisor/organisation?tab=enroll" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-900">
              {t("invite")}
            </Link>
          }
        />
        {programs.length === 0 ? (
          <section className="mt-6 rounded-3xl border border-[#e4e2f0] bg-white p-6">
            <h2 className="text-xl font-semibold text-[#0b1f3a]">{t("emptyTitle")}</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{t("emptyText")}</p>
            <Link href="/advisor/organisation?tab=enroll" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-sm font-semibold text-white">
              {t("emptyCta")}
            </Link>
          </section>
        ) : (
          <>
            <nav aria-label={t("pageTitle")} className="mt-6 flex flex-wrap gap-2">
              {FILTERS.map((f) => (
                <Link
                  key={f}
                  href={href(f)}
                  aria-current={f === filter ? "page" : undefined}
                  className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${f === filter ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                >
                  {t(`filters.${f}`)}
                </Link>
              ))}
            </nav>
            {erinnert === "ja" || erinnert === "zufrueh" || erinnert === "fehler" ? (
              <p role={erinnert === "ja" ? "status" : "alert"} className={`mt-5 rounded-xl border px-4 py-3 text-sm ${erinnert === "ja" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
                {tFlow(erinnert === "ja" ? "nudged" : erinnert === "zufrueh" ? "tooSoon" : "nudgeFailed")}
              </p>
            ) : null}
            <ul className="mt-5 grid gap-4">
              {shown.map((program) => {
                const closed = !program.checklist?.active;
                return (
                  <li key={program.programId} className="grid gap-4 rounded-3xl border border-[#e4e2f0] bg-white p-5 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)_auto] sm:items-center sm:p-6">
                    <div className="min-w-0">
                      <h2 className="break-words text-lg font-semibold text-[#0b1f3a]">
                        {closed ? (
                          <span>{program.teamName ?? "—"}</span>
                        ) : (
                          <Link href={`/advisor/teams/${program.programId}`} className="hover:underline">{program.teamName ?? "—"}</Link>
                        )}
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        {t("people", { count: program.memberCount })} · {program.orgName}
                        {program.isContact ? ` · ${t("coach")}` : ""}
                      </p>
                    </div>
                    {program.checklist ? <ProgramTeamChips checklist={program.checklist} locale={locale} /> : <span />}
                    {closed ? (
                      <span className="text-sm text-slate-500 sm:max-w-[10rem] sm:text-right">{t(`reasons.${program.checklist?.reason ?? "waiting_consent"}.list`)}</span>
                    ) : (
                      <Link href={`/advisor/teams/${program.programId}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-violet-800 underline-offset-4 hover:underline sm:justify-self-end">
                        {t("open")}
                      </Link>
                    )}
                    {flowStatus.get(program.programId) ? (
                      <ProgramFlowStatus programId={program.programId} status={flowStatus.get(program.programId)!} locale={locale} back={filter === "all" ? "/advisor/teams" : `/advisor/teams?filter=${filter}`} />
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 max-w-3xl text-sm leading-6 text-slate-500">{t("note")}</p>
          </>
        )}
      </main>
    </>
  );
}
