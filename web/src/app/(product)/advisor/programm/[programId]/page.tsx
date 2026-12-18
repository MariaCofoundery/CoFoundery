import Link from "next/link";
import { berlinToday } from "@/lib/berlinTime";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProgramTeamHeader, programTeamHref } from "@/features/advisor/ProgramTeamHeader";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { AdvisorNotebook } from "@/features/advisor/AdvisorNotebook";
import { NotesBoard } from "@/features/advisor/NotesBoard";
import type { AppLocale } from "@/i18n/config";
import { listProgramNotes } from "@/features/advisor/programNotesData";
import { getAdvisorFollowUpFor } from "@/features/advisor/notebookData";
import { ProgramRewards } from "@/features/advisor/ProgramRewards";
import { ProgramOutcomes } from "@/features/advisor/ProgramOutcomes";
import { ProgramMilestones } from "@/features/advisor/ProgramMilestones";
import { ManageProgramUpdates } from "@/features/advisor/ProgramUpdates";
import { findMyProgram } from "@/features/advisor/programWorkspace";
import {
  getOutcomeComments,
  getProgramOutcomes,
  getProgramRewards,
  getSuccessEnabled,
  getProgramUpdateDue,
  getProgramUpdateQuestions,
  listProgramMilestones,
  listProgramUpdates,
} from "@/features/advisor/teamProgramData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { ProgramTasks } from "@/features/advisor/ProgramTasks";
import { ProgramGoals } from "@/features/advisor/ProgramGoals";
import { getProgramTaskPeople, listProgramGoals, listProgramTaskComments, listProgramTasks } from "@/features/advisor/programTasksData";
import { calendarHref } from "@/features/advisor/calendar/calendarModel";

/**
 * „Ziele & Aufgaben“ und „Notizen“ eines Teams im Programm, aus Sicht der Bezugsperson oder des Inhabers.
 *
 * Umbau 04.12.2026: „Stand im Programm“ gibt es nicht mehr. Gespraech zum Stand, Programmprofil und „Zum Team“ stehen in der Uebersicht
 * des Team-Arbeitsplatzes, Programm verlaengern, Stammdaten und Freigaben in deren eingeklapptem Bereich „Verwaltung“. Alte Adressen
 * (`?tab=overview`, `?tab=freigaben`, `?extension=`) leiten dorthin weiter. Hier bleiben Ziele, Aufgaben, Meilensteine, Updates,
 * Erfolge (wenn eingeschaltet) und die Notizen. Arbeitsweisen und Team-Review sind eigene Freigaben und stehen hier nicht.
 */
export default async function AdvisorProgramTeamPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams?: Promise<{ extension?: string; tab?: string; saved?: string; error?: string; taskSaved?: string; taskError?: string; goalSaved?: string; goalError?: string; sicht?: string; zettel?: string }>;
}) {
  const { programId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(programId)) notFound();
  const query = (await searchParams) ?? {};
  const tabParam = query.tab;
  // Weiterleitungen: Uebersicht ohne Reiter und mit ?tab=overview, Verwaltung fuer Freigaben und Rueckmeldungen zum Verlaengern, Founder Setup.
  if (query.extension) redirect(`${programTeamHref(programId, "overview")}?extension=${encodeURIComponent(query.extension)}#verwaltung`);
  if (!tabParam || tabParam === "overview") redirect(programTeamHref(programId, "overview"));
  if (tabParam === "freigaben") redirect(`${programTeamHref(programId, "overview")}?verwaltung=1#verwaltung`);
  if (tabParam === "setup") redirect(programTeamHref(programId, "setup"));
  const requestedTab = tabParam === "meilensteine" || tabParam === "updates" || tabParam === "notizen" || tabParam === "erfolge" || tabParam === "aufgaben" ? tabParam : "ziele";
  const t = await getTranslations("advisor.teamProgram");
  const locale = await getLocale();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/programm/${programId}`));

  const client = await createClient();
  const found = await findMyProgram(client, programId);
  if (!found) notFound();
  const { program, org: orgOfProgram } = found;
  // Erfolge nur, wenn die Organisation sie eingeschaltet hat - vorher war der Reiter per URL trotzdem offen.
  const successEnabled = await getSuccessEnabled(client, orgOfProgram.id);
  const tab = requestedTab === "erfolge" && !successEnabled ? "ziele" : requestedTab;
  // Solange das Team noch nicht zugestimmt hat, gibt es nur die Notizen - sie haengen nicht an der Zustimmung.
  const opensWhileWaiting = tab === "notizen";

  const [milestones, questions, updates, due, outcomes, outcomeComments, rewards] = await Promise.all([
    program.isActive && tab === "meilensteine" ? listProgramMilestones(client, programId) : Promise.resolve([]),
    program.isActive && tab === "updates" ? getProgramUpdateQuestions(client, programId) : Promise.resolve([]),
    program.isActive && tab === "updates" ? listProgramUpdates(client, programId) : Promise.resolve([]),
    program.isActive && tab === "updates" ? getProgramUpdateDue(client, programId) : Promise.resolve(null),
    program.isActive && tab === "erfolge" ? getProgramOutcomes(client, programId) : Promise.resolve([]),
    program.isActive && tab === "erfolge" ? getOutcomeComments(client, programId) : Promise.resolve([]),
    program.isActive && tab === "erfolge" ? getProgramRewards(client, programId) : Promise.resolve([]),
  ]);
  const [programTasks, taskPeople, programGoals] = program.isActive && (tab === "aufgaben" || tab === "ziele")
    ? await Promise.all([tab === "aufgaben" ? listProgramTasks(client, programId) : Promise.resolve([]), getProgramTaskPeople(client, programId), tab === "ziele" ? listProgramGoals(client, programId) : Promise.resolve([])])
    : [[], [], []];
  const taskComments = tab === "aufgaben" ? await listProgramTaskComments(client, programTasks.map((task) => task.id)) : [];
  const base = `/advisor/programm/${programId}`;

  // Unterreiter von „Ziele & Aufgaben“ (ohne „Stand im Programm“): erst das, was man mit dem Team vereinbart, dann die Rueckmeldungen.
  const workTabs: [string, string][] = [
    ["ziele", t("tabGoals")],
    ["aufgaben", t("tabTasks")],
    ["meilensteine", t("tabMilestones")],
    ["updates", t("tabUpdates")],
    ...(successEnabled ? ([["erfolge", t("tabOutcomes")]] as [string, string][]) : []),
  ];
  // Gemeinsamer Kopf des Team-Arbeitsplatzes: dieselben Stammdaten wie auf allen Teamseiten.
  const [meta, headerChecklist, tw] = await Promise.all([getProgramMeta(client, programId), getProgramChecklist(client, programId), getTranslations("advisor.programTeams.workspace")]);
  const headerNames = headerChecklist?.members.map((m) => m.name) ?? [];
  const onNotes = tab === "notizen";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {meta ? (
        <ProgramTeamHeader
          meta={meta}
          active={onNotes ? "notes" : "work"}
          names={headerNames}
          locale={locale}
          sub={onNotes ? undefined : { label: tw("workLabel"), active: tab, items: workTabs.map(([key, label]) => ({ key, label, href: `${base}?tab=${key}` })) }}
        />
      ) : null}

      {onNotes ? null : (
        <nav aria-label={t("teamLinks")} className="mt-4 flex flex-wrap gap-x-5">
          <Link href={`/advisor/teamraum/aufgaben?${new URLSearchParams({ org: orgOfProgram.id, team: programId }).toString()}`} className="inline-flex min-h-11 items-center text-small font-medium text-action-ink underline-offset-4 hover:underline">{t("teamTasks")}</Link>
          <Link href={calendarHref(orgOfProgram.id)} className="inline-flex min-h-11 items-center text-small font-medium text-action-ink underline-offset-4 hover:underline">{t("teamDates")}</Link>
        </nav>
      )}

      <div className="mt-2">
        {!program.isActive && !opensWhileWaiting ? (
          <p role="status" className="rounded-control bg-amber-50 px-4 py-3 text-small text-amber-900">
            {t("teamPageInactive")} ({t("statusWaiting", { approved: program.approvedCount, total: program.memberCount })})
          </p>
        ) : tab === "erfolge" ? (
          <div className="grid gap-8">
            <ProgramOutcomes programId={programId} outcomes={outcomes} mode="org" returnTo={`${base}?tab=erfolge`} comments={outcomeComments} />
            <ProgramRewards programId={programId} rewards={rewards} mode="org" returnTo={`${base}?tab=erfolge`} />
          </div>
        ) : tab === "notizen" ? (
          <>
          <p className="rounded-control bg-page px-4 py-3 text-xs leading-6 text-muted">{t("notesEndNote")}</p>
          {/* Seit 09.12.2026: Zettel statt eines langen Textfelds (Notizblock). Die Wiedervorlage bleibt darunter. */}
          <NotesBoard
            notes={await listProgramNotes(client, programId)}
            programs={[{ programId, teamName: "" }]}
            filter={(["all", "me", "org", "team"] as const).find((f) => f === query.sicht) ?? "all"}
            programFilter={programId}
            back={`${base}?tab=notizen`}
            hrefFor={(f) => `${base}?tab=notizen${f !== "all" ? `&sicht=${f}` : ""}`}
            single
            locale={locale as AppLocale}
            status={query.zettel}
          />
          <AdvisorNotebook
            hideNote
            anchor={{ kind: "program", id: programId }}
            note={{ body: "", updatedAt: null }}
            followUp={await getAdvisorFollowUpFor(client, { kind: "program", id: programId })}
            saved={query.saved}
            error={query.error}
          />
          </>
        ) : tab === "aufgaben" ? (
          <ProgramTasks programId={programId} side="org" tasks={programTasks} comments={taskComments} people={taskPeople} me={user.id} isOrgOwner={orgOfProgram.isLead} locale={locale} today={berlinToday()} saved={query.taskSaved === "1"} error={query.taskError === "1"} />
        ) : tab === "ziele" ? (
          <ProgramGoals programId={programId} side="org" goals={programGoals} people={taskPeople} me={user.id} isOrgOwner={orgOfProgram.isLead} locale={locale} today={berlinToday()} saved={query.goalSaved === "1"} error={query.goalError === "1"} />
        ) : tab === "updates" ? (
          <ManageProgramUpdates programId={programId} questions={questions} due={due} updates={updates} returnTo={`${base}?tab=updates`} />
        ) : (
          <ProgramMilestones programId={programId} milestones={milestones} returnTo={`${base}?tab=meilensteine`} />
        )}
      </div>
    </main>
  );
}
