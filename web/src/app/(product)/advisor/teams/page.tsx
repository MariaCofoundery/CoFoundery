import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import { ProgramTeamChips } from "@/features/advisor/ProgramTeamChips";
import { ProgramFlowStatus } from "@/features/advisor/ProgramFlowStatus";
import { getProgramFlowStatus } from "@/features/advisor/programFlowData";
import { teamState, type TeamState } from "@/features/advisor/programChecklistModel";
import { listStaffPrograms } from "@/features/advisor/programTeamsData";
import { HintFeed } from "@/features/advisor/HintFeed";
import { NOTE_FILTERS, NotesBoard, type NoteFilter } from "@/features/advisor/NotesBoard";
import { listProgramNotes } from "@/features/advisor/programNotesData";
import type { AppLocale } from "@/i18n/config";
import { HINT_FILTERS, type HintFilter } from "@/features/advisor/hintFeedModel";
import { getProgramSetupBoard } from "@/features/teams/programSetupHintsData";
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
export default async function AdvisorTeamsPage({ searchParams }: { searchParams?: Promise<{ filter?: string; erinnert?: string; ansicht?: string; stand?: string; team?: string; sicht?: string; zettel?: string }> }) {
  const { filter: raw, erinnert, ansicht, stand, team: teamParam, sicht, zettel } = (await searchParams) ?? {};
  // Notizblock (09.12.2026): alle Zettel ueber alle Teams, mit Filter nach Sichtbarkeit und Team.
  const notesView = ansicht === "notizen";
  const noteFilter: NoteFilter = (NOTE_FILTERS as readonly string[]).includes(sicht ?? "") ? (sicht as NoteFilter) : "all";
  // Hinweise (09.12.2026): alle Hinweise ans Founder Setup und die Antworten der Teams, mit Filter nach Stand und Team.
  const hintsView = ansicht === "hinweise";
  const hintFilter: HintFilter = (HINT_FILTERS as readonly string[]).includes(stand ?? "") ? (stand as HintFilter) : "open";
  // Personen (03.12.2026, Wunsch Maria): alle Founder in den Programmen, die diese Person begleitet, mit ihrem Team.
  const peopleView = ansicht === "personen";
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
  // Nur in der Ansicht „Hinweise“: je aktivem Programm das Board (die Datenbank prueft, ob die Begleitung das Setup sehen darf).
  const notes = notesView ? await listProgramNotes(client) : [];
  const hintGroups = hintsView
    ? (await Promise.all(programs.filter((program) => program.checklist?.active).map(async (program) => {
        const board = await getProgramSetupBoard(client, program.programId).catch(() => null);
        return board ? [{ programId: program.programId, teamName: program.teamName ?? "—", hints: board.hints }] : [];
      }))).flat()
    : [];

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
            <div className="flex flex-wrap gap-2">
              <Link href="/advisor/organisation?tab=program" title={t("manageHint")} className="inline-flex min-h-11 items-center rounded-xl border border-white/40 px-4 text-sm font-semibold text-white hover:bg-white/10">
                {t("manage")}
              </Link>
              <Link href="/advisor/organisation?tab=enroll" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-900">
                {t("invite")}
              </Link>
            </div>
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
            <nav aria-label={t("views.label")} className="mt-6 inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1" data-teams-views>
              <Link href="/advisor/teams" aria-current={peopleView || hintsView || notesView ? undefined : "page"} className={`inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold ${peopleView || hintsView || notesView ? "text-slate-700 hover:bg-slate-100" : "bg-[#0b1f3a] text-white"}`}>{t("views.teams")}</Link>
              <Link href="/advisor/teams?ansicht=personen" aria-current={peopleView ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold ${peopleView ? "bg-[#0b1f3a] text-white" : "text-slate-700 hover:bg-slate-100"}`}>{t("views.people")}</Link>
              <Link href="/advisor/teams?ansicht=hinweise" aria-current={hintsView ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold ${hintsView ? "bg-[#0b1f3a] text-white" : "text-slate-700 hover:bg-slate-100"}`} data-teams-view-hints>{t("views.hints")}</Link>
              <Link href="/advisor/teams?ansicht=notizen" aria-current={notesView ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold ${notesView ? "bg-[#0b1f3a] text-white" : "text-slate-700 hover:bg-slate-100"}`} data-teams-view-notes>{t("views.notes")}</Link>
            </nav>
            {notesView ? (
              <NotesBoard
                notes={notes}
                programs={programs.filter((program) => program.checklist?.active).map((program) => ({ programId: program.programId, teamName: program.teamName ?? "—" }))}
                filter={noteFilter}
                programFilter={programs.some((program) => program.programId === teamParam) ? teamParam! : null}
                back={`/advisor/teams?ansicht=notizen${noteFilter !== "all" ? `&sicht=${noteFilter}` : ""}${teamParam && programs.some((program) => program.programId === teamParam) ? `&team=${teamParam}` : ""}`}
                hrefFor={(f, team) => `/advisor/teams?ansicht=notizen${f !== "all" ? `&sicht=${f}` : ""}${team ? `&team=${team}` : ""}`}
                single={false}
                locale={locale as AppLocale}
                status={zettel}
              />
            ) : hintsView ? (
              <HintFeed groups={hintGroups} filter={hintFilter} programId={hintGroups.some((group) => group.programId === teamParam) ? teamParam! : null} locale={locale} />
            ) : peopleView ? (
              <PeopleList programs={programs} t={t} />
            ) : (
            <>
            <nav aria-label={t("pageTitle")} className="mt-4 flex flex-wrap gap-2">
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
                        {/* Auch ein Team, das noch auf Zustimmung wartet, laesst sich oeffnen: Die Seite zeigt, wer schon zugestimmt hat (05.12.2026). */}
                        <Link href={`/advisor/teams/${program.programId}`} className="hover:underline">{program.teamName ?? "—"}</Link>
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        {t("people", { count: program.memberCount })} · {program.orgName}
                        {program.isContact ? ` · ${t("coach")}` : ""}
                      </p>
                      {program.origin ? <p className="mt-0.5 text-[13px] text-slate-500">{t(program.origin.label ? (program.origin.kind === "code" ? "originCode" : "originLink") : (program.origin.kind === "code" ? "originCodeNoLabel" : "originLinkNoLabel"), { label: program.origin.label ?? "" })}</p> : null}
                    </div>
                    {program.checklist ? <ProgramTeamChips checklist={program.checklist} locale={locale} optional={(flowStatus.get(program.programId)?.steps ?? []).filter((step) => !step.required).map((step) => step.view)} /> : <span />}
                    {closed ? (
                      <span className="grid gap-1 text-sm text-slate-500 sm:max-w-[11rem] sm:justify-items-end sm:text-right">
                        <span>{t(`reasons.${program.checklist?.reason ?? "waiting_consent"}.list`)}</span>
                        <Link href={`/advisor/teams/${program.programId}`} className="inline-flex min-h-10 items-center font-semibold text-violet-800 underline-offset-4 hover:underline">{t("open")}</Link>
                      </span>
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
          </>
        )}
      </main>
    </>
  );
}

/**
 * Alle Founder der begleiteten Programme mit ihrem Team (03.12.2026). Dieselben Daten wie die Teamliste (get_program_team_checklist):
 * Namen erst nach der eigenen Zustimmung der Person, davor nur "noch nicht zugestimmt". Keine Wertung, keine Reihenfolge nach Fortschritt.
 */
function PeopleList({ programs, t }: { programs: Awaited<ReturnType<typeof listStaffPrograms>>; t: Awaited<ReturnType<typeof getTranslations>> }) {
  const rows = programs.flatMap((program) =>
    (program.checklist?.members ?? []).map((member, index) => ({ program, member, key: `${program.programId}-${member.personId ?? `offen-${index}`}` })),
  );
  const waiting = rows.filter((row) => !row.member.consented).length;
  const orgs = new Set(programs.map((program) => program.orgId)).size;
  return (
    <section aria-labelledby="advisor-people-title" className="mt-5 rounded-3xl border border-[#e4e2f0] bg-white p-5 sm:p-6" data-people-list>
      <h2 id="advisor-people-title" className="text-lg font-semibold text-[#0b1f3a]">{t("peopleTitle")}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {t("peopleSummary", { people: rows.length, teams: programs.length })}
        {waiting > 0 ? ` · ${t("peopleWaiting", { count: waiting })}` : ""}
      </p>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">{t("peopleEmpty")}</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[22rem] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-[.08em] text-slate-500">
            <tr>
              <th scope="col" className="py-2 pr-3 font-semibold">{t("peopleColName")}</th>
              <th scope="col" className="py-2 pr-3 font-semibold">{t("peopleColTeam")}</th>
              <th scope="col" className="py-2 pr-3 font-semibold">{t("peopleColState")}</th>
              <th scope="col" className="py-2"><span className="sr-only">{t("peopleOpen")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ program, member, key }) => {
              const canOpen = Boolean(program.checklist?.active && member.consented && member.personId);
              return (
                <tr key={key} data-person-row={member.consented ? "consented" : "waiting"}>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">
                    {member.consented ? member.name || t("peopleNoName") : <span className="font-normal text-slate-500">{t("peopleHidden")}</span>}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-700">
                    {program.checklist?.active ? <Link href={`/advisor/teams/${program.programId}`} className="hover:underline">{program.teamName ?? "—"}</Link> : program.teamName ?? "—"}
                    {orgs > 1 ? <span className="block text-xs text-slate-500">{program.orgName}</span> : null}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className={`rounded-full px-2 py-[2px] text-xs font-semibold ${member.consented ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
                      {member.consented ? t("peopleConsented") : t("peopleNotConsented")}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    {canOpen ? <Link href={`/advisor/teams/${program.programId}/person/${member.personId}`} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{t("peopleOpen")}</Link> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      )}
      <p className="mt-4 max-w-3xl text-xs leading-5 text-slate-500">{t("peopleNote")}</p>
    </section>
  );
}
