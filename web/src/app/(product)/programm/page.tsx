import { ProgramTodoCard } from "@/features/advisor/ProgramTodoCard";
import { getMyProgramTodos } from "@/features/advisor/programTodoData";
import { getMyProgramFlows } from "@/features/advisor/programFlowData";
import { getMyProgramReconsent } from "@/features/teams/programSetupHintsData";
import { reconsentProgramAction } from "@/features/teams/programSetupHintsActions";
import { ProgramFlowCard } from "@/features/advisor/ProgramFlowCard";
import { ProgramViewsNotice } from "@/features/advisor/ProgramViewsNotice";
import { legacyViews } from "@/features/advisor/programViews";
import { AiTipCards } from "@/features/aiStart/AiTipCards";
import Link from "next/link";
import { berlinToday } from "@/lib/berlinTime";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getPresentationLocale } from "@/i18n/presentationLocale";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { consentTeamProgramAction, endTeamProgramAction, openTeamProgramCodeAction, setTeamProgramSoloAction } from "@/features/advisor/teamProgramActions";
import {
  getMyTeamPrograms,
  getProgramOrgData,
  getProgramProfile,
  getProgramUpdateDue,
  getProgramUpdateQuestions,
  listProgramMilestones,
  listProgramUpdates,
} from "@/features/advisor/teamProgramData";
import { TeamProgramUpdates } from "@/features/advisor/ProgramUpdates";
import { TeamProgramLearning } from "@/features/advisor/ProgramLearning";
import { TeamProgramMaterials } from "@/features/advisor/ProgramMaterials";
import { ProgramOrgDataTeamView } from "@/features/advisor/ProgramOrgData";
import { TeamProgramProfileForm } from "@/features/advisor/ProgramProfile";
import { ProgramMilestones } from "@/features/advisor/ProgramMilestones";
import { getCheckIns, getMyLearning, getMyProgramEventRsvps, getMyProgramEvents, getMyProgramMaterials, getOutcomeComments, getProgramOutcomes, getProgramRewards } from "@/features/advisor/teamProgramData";
import { ProgramTasks } from "@/features/advisor/ProgramTasks";
import { ProgramGoals } from "@/features/advisor/ProgramGoals";
import { getProgramTaskPeople, listProgramGoals, listProgramTaskComments, listProgramTasks } from "@/features/advisor/programTasksData";
import { ProgramPeople } from "@/features/advisor/ProgramPeople";
import { getMyProgramPeople } from "@/features/advisor/orgPeopleData";
import { ProgramOutcomes } from "@/features/advisor/ProgramOutcomes";
import { ProgramRewards } from "@/features/advisor/ProgramRewards";
import { ProgramCheckIn } from "@/features/advisor/ProgramCheckIn";
import { ProgramEventRsvp } from "@/features/advisor/ProgramEventRsvp";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { UserText } from "@/features/ui/UserText";
import { ProgramExtensionForTeam } from "@/features/advisor/ProgramExtension";
import { getMyProgramExtensions } from "@/features/advisor/programExtensionData";

/**
 * Programm: in welchen Programmen ist mein Team, und wer liest mit? Die
 * Zustimmung steht hier, damit jede Person im Team sie selbst gibt.
 */
export default async function TeamProgramPage({ searchParams }: { searchParams?: Promise<{ neu?: string; ablauf?: string; code?: string; program?: string; taskSaved?: string; taskError?: string; goalSaved?: string; goalError?: string }> }) {
  const t = await getTranslations("advisor.teamProgram");
  const tEvent = await getTranslations("advisor.teamProgram.event");
  const locale = await getLocale();
  const tFlow = await getTranslations("advisor.programFlow.founder");
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/programm"));
  const client = await createClient();
  const programs = await getMyTeamPrograms(client);
  // Der eigene Stand je Programm: "Fuer euer Programm noch zu tun" (nach der Zustimmung).
  const todoByProgram = new Map((await getMyProgramTodos(client)).map((todo) => [todo.programId, todo]));
  // Programmablauf (20270604120000): wo die Organisation einen Ablauf hat, ersetzt "Euer Weg im Programm" die Haekchenliste.
  const flowByProgram = new Map((await getMyProgramFlows(client)).map((flow) => [flow.programId, flow]));
  // Neue Fassung der Zustimmungsliste (20270608120000): Stand je Thema im Founder Setup - laufende Teams werden hier gefragt.
  const reconsent = await getMyProgramReconsent(client);
  const tReconsent = await getTranslations("advisor.teamProgram.reconsent");
  const programExtensions = await getMyProgramExtensions(client);
  const planEvents = await getMyProgramEvents(client);
  const rsvps = planEvents.length > 0 ? await getMyProgramEventRsvps(client) : [];
  const now = Date.now();
  const materials = await getMyProgramMaterials(client);
  const programPeople = await getMyProgramPeople(client);
  // Aufgaben im Programm (20270329120000): je aktivem Programm die gemeinsame Liste und wer zugewiesen werden kann.
  const tasksByProgram = new Map(
    await Promise.all(
      programs.filter((program) => program.isActive).map(async (program) => [program.programId, await (async () => { const tasks = await listProgramTasks(client, program.programId); return { tasks, comments: await listProgramTaskComments(client, tasks.map((task) => task.id)), goals: await listProgramGoals(client, program.programId), people: await getProgramTaskPeople(client, program.programId) }; })()] as const),
    ),
  );
  const learning = await getMyLearning(client);
  const dateFormat = new Intl.DateTimeFormat(getPresentationLocale(await getLocale()), { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
  const updatesByProgram = new Map(
    await Promise.all(
      programs
        .filter((program) => program.isActive)
        .map(async (program) => {
          const [questions, updates, due, profile, orgData] = await Promise.all([
            getProgramUpdateQuestions(client, program.programId),
            listProgramUpdates(client, program.programId),
            getProgramUpdateDue(client, program.programId),
            getProgramProfile(client, program.programId),
            getProgramOrgData(client, program.programId),
          ]);
          return [program.programId, { questions, updates, due, profile, orgData }] as const;
        }),
    ),
  );
  const outcomesByProgram = new Map(
    await Promise.all(
      programs.filter((program) => program.isActive).map(async (program) => {
        const [outcomes, comments, rewards, checkIns] = await Promise.all([
          getProgramOutcomes(client, program.programId),
          getOutcomeComments(client, program.programId),
          getProgramRewards(client, program.programId),
          getCheckIns(client, program.programId),
        ]);
        return [program.programId, { outcomes, comments, rewards, checkIns }] as const;
      }),
    ),
  );
  const milestonesByProgram = new Map(
    await Promise.all(
      programs.filter((program) => program.isActive).map(async (program) => [program.programId, await listProgramMilestones(client, program.programId)] as const),
    ),
  );
  const query = (await searchParams) ?? {};
  const isNew = query.neu === "1";

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-title font-bold text-balance md:text-display">{t("pageTitle")}</h1>
      <p className="mt-2 max-w-2xl text-body text-muted">{t("pageText")}</p>
      {isNew ? (
        <p role="status" className="mt-4 rounded-control border border-violet-200 bg-violet-50 px-4 py-3 text-body text-violet-900">
          {/* Wer als Letzte:r zustimmt, liest nicht "alle anderen muessen noch zustimmen" (02.12.2026). */}
          {t(programs.length > 0 && programs.every((program) => program.memberCount >= 2 && program.approvedCount >= program.memberCount) ? "pageNewAll" : "pageNew")}
        </p>
      ) : null}
      {reconsent.map((entry) => (
        <form key={entry.programId} action={reconsentProgramAction} className="mt-4 grid gap-2 rounded-card border border-violet-200 bg-violet-50/60 p-4" data-program-reconsent>
          <input type="hidden" name="programId" value={entry.programId} />
          <p className="text-small font-semibold text-ink">{tReconsent("title")}</p>
          <p className="text-body text-ink-soft">{tReconsent("text", { org: entry.orgName })}</p>
          <SubmitButton label={tReconsent("button")} pendingLabel="…" className="brand-cta inline-flex min-h-10 w-fit items-center rounded-control px-4 text-small font-semibold" />
        </form>
      ))}
      {query.ablauf === "zugestimmt" || query.ablauf === "fehler" ? (
        <p role={query.ablauf === "fehler" ? "alert" : "status"} className={`mt-4 rounded-control border px-4 py-3 text-body ${query.ablauf === "fehler" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
          {tFlow(query.ablauf === "fehler" ? "consentFailed" : "consented")}
        </p>
      ) : null}

      {/* Probelauf 05.12.2026: Das grosse Codefeld oben wirkte wie der naechste Schritt - wer schon in einem Programm ist, sieht es eingeklappt. */}
      <details className="mt-6" open={programs.length === 0 || query.code === "invalid"} data-program-code-entry>
      <summary className={programs.length === 0 ? "hidden" : "inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-violet-800 underline-offset-4 hover:underline"}>{t("codeEntryAnother")}</summary>
      <form action={openTeamProgramCodeAction} className="mt-2 grid gap-2 rounded-card border border-dashed border-line bg-white/70 p-4 sm:max-w-md">
        <label>
          <span className="block text-small font-semibold text-ink">{t("codeEntryTitle")}</span>
          <span className="block text-xs leading-5 text-muted">{t("codeEntryText")}</span>
          <input name="code" required maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-label={t("codeEntryLabel")} className="mt-2 min-h-11 w-full rounded-control border border-line px-3 text-small" />
        </label>
        {query.code === "invalid" ? <p role="alert" className="text-xs text-rose-800">{t("codeEntryInvalid")}</p> : null}
        <SubmitButton label={t("codeEntryGo")} pendingLabel="…" className="inline-flex min-h-11 w-fit items-center rounded-control bg-action px-4 py-2 text-small font-semibold text-white" />
      </form>
      </details>

      <ProgramExtensionForTeam extensions={programExtensions} />

      {planEvents.length > 0 ? (
        <section aria-labelledby="my-plan-title" className="mt-6 rounded-card border border-line bg-surface p-5">
          <h2 id="my-plan-title" className="text-lg font-semibold text-ink">{t("myPlanTitle")}</h2>
          <p className="mt-1 text-xs leading-5 text-muted">{t("myPlanText")}</p>
          <ul className="mt-3 divide-y divide-line">
            {planEvents.map((event) => (
              <li key={`${event.programId}-${event.eventId}`} id={`event-${event.eventId}`} className="scroll-mt-24 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-ink">{event.title}</span>
                  <span className="text-small text-muted">{dateFormat.format(new Date(event.startsAt))}{event.endsAt ? `–${new Intl.DateTimeFormat(getPresentationLocale(locale), { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(event.endsAt))}` : ""}</span>
                </div>
                <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                  {event.mandatory ? <span className="rounded-full bg-action px-2 py-0.5 font-semibold text-white">{tEvent("mandatory")}</span> : null}
                  <span>
                    {[event.orgName, event.formatLabel, tEvent(`venue.${event.venue ?? "onsite"}`), event.location, event.host === "partner" ? tEvent("hostPartner") : null].filter(Boolean).join(" · ")}
                  </span>
                </p>
                {event.notes ? <p className="mt-1 whitespace-pre-wrap text-body text-ink-soft"><UserText text={event.notes} /></p> : null}
                {event.todos ? <p className="mt-1 whitespace-pre-wrap text-body text-ink-soft"><span className="font-semibold">{t("planTodos")}: </span>{event.todos}</p> : null}
                {event.myStatus ? <p className="mt-1 text-xs font-semibold text-action-ink">{t("myAttendance", { status: t(`attend_${event.myStatus}`) })}</p> : null}
                {/* Zusagen nur vor Beginn - danach zaehlt die eingetragene Teilnahme. */}
                {new Date(event.startsAt).getTime() > now ? (
                  <ProgramEventRsvp
                    programId={event.programId}
                    eventId={event.eventId}
                    rows={rsvps.filter((row) => row.programId === event.programId && row.eventId === event.eventId)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <TeamProgramMaterials materials={materials} />
      <TeamProgramLearning modules={learning} />
      <ProgramPeople people={programPeople} />
      <AiTipCards client={client} />

      {programs.length === 0 ? (
        <p className="mt-6 text-small text-muted">{t("pageEmpty")}</p>
      ) : (
        <ul className="mt-6 grid gap-4">
          {programs.map((program) => (
            <li key={program.programId} id={`programm-${program.programId}`} className="scroll-mt-24 rounded-card border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-ink">{program.orgName}</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${program.isActive ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
                  {program.isActive ? t("statusActive") : program.memberCount < 2 && !program.soloConfirmed ? t("waitingForCofounders") : t("approvedOf", { approved: program.approvedCount, total: program.memberCount })}
                </span>
              </div>
              <div className="mt-3 rounded-card bg-page px-4 py-3 text-body text-ink-soft">
                <p className="text-xs font-semibold text-muted">{t("readers")}</p>
                <p className="mt-1">
                  {program.contactNames.length > 0
                    ? t("contactsLine", { names: program.contactNames.join(", ") })
                    : t("noContactsYet")}
                </p>
                {program.adminNames.length > 0 ? <p>{t("adminsLine", { names: program.adminNames.join(", ") })}</p> : null}
              </div>
              {program.memberCount < 2 && !program.soloConfirmed ? (
                <p className="mt-3 rounded-card border border-violet-200 bg-violet-50 px-4 py-3 text-body text-violet-900">
                  {t("waitingText")}{" "}
                  <Link href={`/invite/new?team=${program.teamId}`} className="font-semibold underline underline-offset-4">{t("waitingInvite")}</Link>
                </p>
              ) : null}
              {program.memberCount === 1 ? (
                <form action={setTeamProgramSoloAction} className="mt-2">
                  <input type="hidden" name="programId" value={program.programId} />
                  <input type="hidden" name="confirmed" value={program.soloConfirmed ? "no" : "yes"} />
                  <p className="text-xs leading-6 text-muted">{program.soloConfirmed ? t("soloMarkedForTeam") : t("soloTeamText")}</p>
                  <SubmitButton label={program.soloConfirmed ? t("soloUndo") : t("soloTeamConfirm")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 py-2 text-small font-medium text-ink-soft" />
                </form>
              ) : null}
              {/* Dieselbe Liste wie beim Beitritt (Accelerator-Programm, 01.12.2026). Ältere Programme ohne eigene Auswahl: was die zwei alten Schalter öffneten. */}
              {program.iApproved && flowByProgram.has(program.programId) ? (
                <div className="mt-4"><ProgramFlowCard flow={flowByProgram.get(program.programId)!} locale={locale} /></div>
              ) : program.iApproved && todoByProgram.has(program.programId) ? <div className="mt-4"><ProgramTodoCard todo={todoByProgram.get(program.programId)!} /></div> : null}
              <ProgramViewsNotice className="mt-3" views={program.views.length > 0 ? program.views : legacyViews(program.includesTeamReport, program.includesSetup)} orgName={program.orgName} endsAt={program.accessEndsAt} locale={locale} />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {program.iApproved ? (
                  <span className="text-small font-semibold text-emerald-800">{t("iApproved")}</span>
                ) : (
                  <form action={consentTeamProgramAction}>
                    <input type="hidden" name="programId" value={program.programId} />
                    <SubmitButton label={t("consent")} pendingLabel="…" className="brand-cta inline-flex min-h-11 items-center rounded-control px-5 text-small font-semibold" />
                  </form>
                )}
                <form action={endTeamProgramAction}>
                  <input type="hidden" name="programId" value={program.programId} />
                  <SubmitButton label={t("end")} pendingLabel="…" className="inline-flex min-h-11 items-center px-3 text-small font-medium text-muted underline-offset-4 hover:text-ink hover:underline" />
                </form>
              </div>
              <p className="mt-1 text-xs text-muted">{t("endHint")}</p>
              {program.isActive ? (
                <>
                {/* Aeltere Links (/programm#aufgaben, #ziele - Hinweise, Start) fuehren zum ersten Programm. */}
                {programs[0]?.programId === program.programId ? <span id="aufgaben" className="scroll-mt-24" /> : null}
                {programs[0]?.programId === program.programId ? <span id="ziele" className="scroll-mt-24" /> : null}
                <div className="mt-5 border-t border-line pt-4">
                  <ProgramGoals
                    programId={program.programId}
                    side="team"
                    goals={tasksByProgram.get(program.programId)?.goals ?? []}
                    people={tasksByProgram.get(program.programId)?.people ?? []}
                    me={user.id}
                    isOrgOwner={false}
                    locale={getPresentationLocale(locale)}
                    today={berlinToday()}
                    saved={query.program === program.programId && query.goalSaved === "1"}
                    error={query.program === program.programId && query.goalError === "1"}
                  />
                </div>
                <div className="mt-5 border-t border-line pt-4">
                  <ProgramTasks
                    programId={program.programId}
                    side="team"
                    tasks={tasksByProgram.get(program.programId)?.tasks ?? []}
                    comments={tasksByProgram.get(program.programId)?.comments ?? []}
                    people={tasksByProgram.get(program.programId)?.people ?? []}
                    me={user.id}
                    isOrgOwner={false}
                    locale={getPresentationLocale(locale)}
                    today={berlinToday()}
                    saved={query.program === program.programId && query.taskSaved === "1"}
                    error={query.program === program.programId && query.taskError === "1"}
                  />
                </div>
                <div className="mt-5 border-t border-line pt-4">
                  <TeamProgramProfileForm programId={program.programId} profile={updatesByProgram.get(program.programId)?.profile ?? null} />
                </div>
                <div className="mt-6 border-t border-line pt-4">
                  <ProgramOrgDataTeamView data={updatesByProgram.get(program.programId)?.orgData ?? null} />
                </div>
                {(outcomesByProgram.get(program.programId)?.outcomes.length ?? 0) > 0 ? (
                <div className="mt-6 border-t border-line pt-4">
                  <div className="grid gap-8">
                    <ProgramOutcomes programId={program.programId} outcomes={outcomesByProgram.get(program.programId)?.outcomes ?? []} mode="team" returnTo="/programm" comments={outcomesByProgram.get(program.programId)?.comments ?? []} />
                    <ProgramRewards programId={program.programId} rewards={outcomesByProgram.get(program.programId)?.rewards ?? []} mode="team" returnTo="/programm" />
                  </div>
                </div>
                ) : null}
                {/* Gespraech zum Stand gehoert zur Begleitung und steht auch ohne Erfolge (seit 05.11.2026). */}
                <div className="mt-6 border-t border-line pt-4">
                  <ProgramCheckIn programId={program.programId} checkIns={outcomesByProgram.get(program.programId)?.checkIns ?? []} returnTo="/programm" />
                </div>
                <div className="mt-6 border-t border-line pt-4">
                  <ProgramMilestones programId={program.programId} milestones={milestonesByProgram.get(program.programId) ?? []} returnTo="/programm" />
                </div>
                <div className="mt-6 border-t border-line pt-4">
                  <TeamProgramUpdates
                    programId={program.programId}
                    questions={updatesByProgram.get(program.programId)?.questions ?? []}
                    due={updatesByProgram.get(program.programId)?.due ?? null}
                    updates={updatesByProgram.get(program.programId)?.updates ?? []}
                  />
                </div>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
