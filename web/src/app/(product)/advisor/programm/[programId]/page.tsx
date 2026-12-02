import { ProgramExtensionForOrg } from "@/features/advisor/ProgramExtension";
import { getOrgProgramEnd, getOrgProgramExtension } from "@/features/advisor/programExtensionData";
import Link from "next/link";
import { berlinToday } from "@/lib/berlinTime";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProgramTeamHeader, programTeamHref } from "@/features/advisor/ProgramTeamHeader";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { AdvisorNotebook } from "@/features/advisor/AdvisorNotebook";
import { getAdvisorFollowUpFor, getAdvisorNoteFor } from "@/features/advisor/notebookData";
import { ProgramCheckIn } from "@/features/advisor/ProgramCheckIn";
import { ProgramRewards } from "@/features/advisor/ProgramRewards";
import { ProgramOverviewTiles } from "@/features/advisor/ProgramOverviewTiles";
import { ProgramOutcomes } from "@/features/advisor/ProgramOutcomes";
import { ProgramSetupView } from "@/features/advisor/ProgramSetupView";
import { ProgramMilestones } from "@/features/advisor/ProgramMilestones";
import { ManageProgramUpdates } from "@/features/advisor/ProgramUpdates";
import { ProgramOrgDataForm } from "@/features/advisor/ProgramOrgData";
import { hasOrgFeature } from "@/features/advisor/orgFeatures";
import { ProgramProfileView } from "@/features/advisor/ProgramProfile";
import { TeamAccessList } from "@/features/advisor/ProgramAccess";
import { getMyAdvisorOrgs, getOrgMembers } from "@/features/advisor/orgData";
import {
  getOrgTeamPrograms,
  getProgramAccess,
  getProgramConfirmedSetup,
  getCheckIns,
  getOutcomeComments,
  getProgramOutcomes,
  getProgramRewards,
  getSuccessEnabled,
  getProgramOrgData,
  getProgramProfile,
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
 * Ein Team im Programm, aus Sicht der Bezugsperson oder des Inhabers.
 *
 * Es steht, was das Team ins Programm einbringt: Stand der Zustimmung,
 * Bezugspersonen, Meilensteine - und das gemeinsam bestaetigte Founder Setup,
 * weil die Zustimmung zum Programm es ausdruecklich einschliesst (nur lesend,
 * nur bestaetigte Punkte). Arbeitsweisen und Team-Review sind eigene Freigaben
 * und stehen hier nicht.
 */
export default async function AdvisorProgramTeamPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams?: Promise<{ extension?: string; tab?: string; saved?: string; error?: string; taskSaved?: string; taskError?: string; goalSaved?: string; goalError?: string }>;
}) {
  const { programId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(programId)) notFound();
  const query = (await searchParams) ?? {};
  const tabParam = query.tab;
  // Team-Arbeitsplatz (02.12.2026): eine Seite je Team. Ohne Reiter geht es in die Uebersicht, das Founder Setup hat seinen eigenen Reiter.
  // Rueckmeldungen nach dem Speichern (?extension=, ?saved=, ?error=) bleiben auf dem Stand im Programm.
  if (!tabParam && !query.extension && !query.saved && !query.error) redirect(programTeamHref(programId, "overview"));
  if (tabParam === "setup") redirect(programTeamHref(programId, "setup"));
  const requestedTab = tabParam === "meilensteine" || tabParam === "updates" || tabParam === "freigaben" || tabParam === "setup" || tabParam === "notizen" || tabParam === "erfolge" || tabParam === "aufgaben" || tabParam === "ziele" ? tabParam : "overview";
  const t = await getTranslations("advisor.teamProgram");
  const locale = await getLocale();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/programm/${programId}`));

  const client = await createClient();
  const orgs = await getMyAdvisorOrgs(client);
  // Die Datenbank liefert nur Programme, die diese Person sehen darf.
  let program = null;
  let orgOfProgram = null;
  for (const org of orgs) {
    const found = (await getOrgTeamPrograms(client, org.id)).find((entry) => entry.programId === programId);
    if (found) {
      program = found;
      orgOfProgram = org;
      break;
    }
  }
  if (!program || !orgOfProgram) notFound();
  // Erfolge nur, wenn die Organisation sie eingeschaltet hat - vorher war der Reiter per URL trotzdem offen.
  const successEnabled = await getSuccessEnabled(client, orgOfProgram.id);
  const tab = requestedTab === "erfolge" && !successEnabled ? "overview" : requestedTab;
  // Solange das Team noch nicht zugestimmt hat, gibt es nur Notizen und Freigaben - beide haengen nicht an der Zustimmung.
  const opensWhileWaiting = tab === "notizen" || tab === "freigaben";

  const [members, milestones, questions, updates, due, profile, orgData, accessRows, setupItems, outcomes, outcomeComments, rewards, checkIns] = await Promise.all([
    getOrgMembers(client, orgOfProgram.id),
    program.isActive && (tab === "meilensteine" || tab === "overview") ? listProgramMilestones(client, programId) : Promise.resolve([]),
    program.isActive && tab === "updates" ? getProgramUpdateQuestions(client, programId) : Promise.resolve([]),
    program.isActive && tab === "updates" ? listProgramUpdates(client, programId) : Promise.resolve([]),
    program.isActive && (tab === "updates" || tab === "overview") ? getProgramUpdateDue(client, programId) : Promise.resolve(null),
    program.isActive && tab === "overview" ? getProgramProfile(client, programId) : Promise.resolve(null),
    program.isActive && tab === "overview" ? getProgramOrgData(client, programId) : Promise.resolve(null),
    tab === "freigaben" ? getProgramAccess(client, orgOfProgram.id) : Promise.resolve([]),
    program.isActive && tab === "setup" ? getProgramConfirmedSetup(client, programId) : Promise.resolve([]),
    program.isActive && tab === "erfolge" ? getProgramOutcomes(client, programId) : Promise.resolve([]),
    program.isActive && tab === "erfolge" ? getOutcomeComments(client, programId) : Promise.resolve([]),
    program.isActive && tab === "erfolge" ? getProgramRewards(client, programId) : Promise.resolve([]),
    program.isActive && tab === "overview" ? getCheckIns(client, programId) : Promise.resolve([]),
  ]);
  const [programTasks, taskPeople, programGoals] = program.isActive && (tab === "aufgaben" || tab === "ziele")
    ? await Promise.all([tab === "aufgaben" ? listProgramTasks(client, programId) : Promise.resolve([]), getProgramTaskPeople(client, programId), tab === "ziele" ? listProgramGoals(client, programId) : Promise.resolve([])])
    : [[], [], []];
  const taskComments = tab === "aufgaben" ? await listProgramTaskComments(client, programTasks.map((task) => task.id)) : [];
  const nameOf = (userId: string) => members.find((member) => member.userId === userId)?.displayName ?? t("unnamedPerson");
  const base = `/advisor/programm/${programId}`;

  const tabs: [string, string, string][] = [
    ["overview", t("tabOverview"), `${base}?tab=overview`],
    ["meilensteine", t("tabMilestones"), `${base}?tab=meilensteine`],
    ["updates", t("tabUpdates"), `${base}?tab=updates`],
    ...(successEnabled ? ([["erfolge", t("tabOutcomes"), `${base}?tab=erfolge`]] as [string, string, string][]) : []),
    ["aufgaben", t("tabTasks"), `${base}?tab=aufgaben`],
    ["ziele", t("tabGoals"), `${base}?tab=ziele`],
    ["setup", t("tabSetup"), `${base}?tab=setup`],
    ["freigaben", t("tabAccess"), `${base}?tab=freigaben`],
    ["notizen", t("tabNotes"), `${base}?tab=notizen`],
  ];
  // Gemeinsamer Kopf des Team-Arbeitsplatzes: dieselben Stammdaten wie auf allen Teamseiten.
  const [meta, headerChecklist, tw] = await Promise.all([getProgramMeta(client, programId), getProgramChecklist(client, programId), getTranslations("advisor.programTeams.workspace")]);
  const headerNames = headerChecklist?.members.map((m) => m.name) ?? [];
  const facts = [program.batch, program.category, program.isAlumni ? t("metaAlumni") : null].filter(Boolean).join(" · ");
  const contactNames = program.contactUserIds.map(nameOf).join(", ");
  const openMilestones = milestones.filter((milestone) => milestone.targetCount === null || milestone.doneCount < milestone.targetCount).length;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {meta ? (
        <ProgramTeamHeader
          meta={meta}
          active={tab === "notizen" || tab === "freigaben" ? "notes" : "work"}
          names={headerNames}
          locale={locale}
          sub={tab === "notizen" || tab === "freigaben"
            ? { label: tw("notesLabel"), active: tab, items: [["notizen", t("tabNotes")], ["freigaben", t("tabAccess")]].map(([key, label]) => ({ key, label, href: `${base}?tab=${key}` })) }
            : { label: tw("workLabel"), active: tab, items: tabs.filter(([key]) => !["setup", "freigaben", "notizen"].includes(key)).map(([key, label, href]) => ({ key, label: key === "overview" ? tw("stand") : label, href })) }}
        />
      ) : null}
      <p className="mt-3 text-sm text-slate-600">
        <span className={`mr-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${program.isActive ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
          {program.isActive ? t("statusActive") : t("statusWaiting", { approved: program.approvedCount, total: program.memberCount })}
        </span>
        {[facts, contactNames ? `${t("contactsLabel")}: ${contactNames}` : null].filter(Boolean).join(" · ")}
      </p>

      <nav aria-label={t("teamLinks")} className="mt-4 flex flex-wrap gap-x-5">
        <Link href={`/advisor/organisation?org=${orgOfProgram.id}&tab=program`} className="inline-flex min-h-11 items-center text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
          ← {t("backToOrg")}
        </Link>
        <Link href={`/advisor/teamraum/aufgaben?${new URLSearchParams({ org: orgOfProgram.id, team: programId }).toString()}`} className="inline-flex min-h-11 items-center text-sm font-medium text-violet-800 underline-offset-4 hover:underline">{t("teamTasks")}</Link>
        <Link href={calendarHref(orgOfProgram.id)} className="inline-flex min-h-11 items-center text-sm font-medium text-violet-800 underline-offset-4 hover:underline">{t("teamDates")}</Link>
      </nav>

      <div className="mt-2">
        {!program.isActive && !opensWhileWaiting ? (
          <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {t("teamPageInactive")} ({t("statusWaiting", { approved: program.approvedCount, total: program.memberCount })})
          </p>
        ) : tab === "overview" ? (
          <div className="grid gap-4">
            <ProgramExtensionForOrg programId={programId} currentEnd={await getOrgProgramEnd(client, programId)} extension={await getOrgProgramExtension(client, programId)} status={query.extension} />
            <ProgramOverviewTiles memberCount={program.memberCount} openMilestones={openMilestones} contactCount={program.contactUserIds.length} due={due} />
            {/* Gespraech zum Stand: im Ueberblick und unabhaengig von Erfolgen (seit 05.11.2026). */}
            <ProgramCheckIn programId={programId} checkIns={checkIns} returnTo={`${base}?tab=overview`} />
            <ProgramProfileView profile={profile} />
            {hasOrgFeature(orgOfProgram, "orgdata") ? <ProgramOrgDataForm programId={programId} data={orgData} /> : null}
          </div>
        ) : tab === "erfolge" ? (
          <div className="grid gap-8">
            <ProgramOutcomes programId={programId} outcomes={outcomes} mode="org" returnTo={`${base}?tab=erfolge`} comments={outcomeComments} />
            <ProgramRewards programId={programId} rewards={rewards} mode="org" returnTo={`${base}?tab=erfolge`} />
          </div>
        ) : tab === "notizen" ? (
          <>
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-600">{t("notesEndNote")}</p>
          <AdvisorNotebook
            anchor={{ kind: "program", id: programId }}
            note={await getAdvisorNoteFor(client, { kind: "program", id: programId })}
            followUp={await getAdvisorFollowUpFor(client, { kind: "program", id: programId })}
            saved={query.saved}
            error={query.error}
          />
          </>
        ) : tab === "aufgaben" ? (
          <ProgramTasks programId={programId} side="org" tasks={programTasks} comments={taskComments} people={taskPeople} me={user.id} isOrgOwner={orgOfProgram.isLead} locale={locale} today={berlinToday()} saved={query.taskSaved === "1"} error={query.taskError === "1"} />
        ) : tab === "ziele" ? (
          <ProgramGoals programId={programId} side="org" goals={programGoals} people={taskPeople} me={user.id} isOrgOwner={orgOfProgram.isLead} locale={locale} today={berlinToday()} saved={query.goalSaved === "1"} error={query.goalError === "1"} />
        ) : tab === "setup" ? (
          <ProgramSetupView items={setupItems} includesSetup={program.includesSetup} locale={locale} />
        ) : tab === "freigaben" ? (
          <TeamAccessList programId={programId} teamId={program.teamId} access={accessRows.find((row) => row.programId === programId) ?? null} />
        ) : tab === "updates" ? (
          <ManageProgramUpdates programId={programId} questions={questions} due={due} updates={updates} returnTo={`${base}?tab=updates`} />
        ) : (
          <ProgramMilestones programId={programId} milestones={milestones} returnTo={`${base}?tab=meilensteine`} />
        )}
      </div>
    </main>
  );
}
