import { ProgramViewsPicker } from "@/features/advisor/ProgramViewsPicker";
import { MAIL_NOTE_MAX } from "@/features/advisor/programMailNote";
import { ProgramFlowChooser } from "@/features/advisor/ProgramFlowSection";
import { assignProgramFlowAction } from "@/features/advisor/programFlowActions";
import { CODE_MAIL_MAX } from "@/features/advisor/programCodeMailModel";
import type { ProgramEntryTeam, ProgramInviteRecipient } from "@/features/advisor/teamProgramData";
import type { ProgramFlowSummaryRow } from "@/features/advisor/programFlowData";
import type { FlowStepSetting } from "@/features/advisor/programFlowModel";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { getPresentationLocale } from "@/i18n/presentationLocale";
import {
  createTeamProgramCodeAction,
  createTeamProgramInviteAction,
  revokeTeamProgramCodeAction, sendTeamProgramCodeAction, deleteProgramInviteRecipientAction,
  revokeTeamProgramInviteAction,
  setProgramMetaAction,
  removeTeamFromProgramAction,
  setTeamProgramSoloAction,
  setTeamProgramContactsAction,
} from "@/features/advisor/teamProgramActions";
import type { AdvisorOrg, OrgMember } from "@/features/advisor/orgData";
import type { OrgProgramStars, OrgTeamProgram, TeamProgramCode, TeamProgramInvite } from "@/features/advisor/teamProgramData";
import { TeamAvatar } from "@/features/advisor/TeamAvatar";
import { EmptyState } from "@/features/advisor/EmptyState";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";
import { calendarHref } from "@/features/advisor/calendar/calendarModel";

const CARD = "advisor-card p-5 sm:p-6";
const LABEL = "block text-sm font-semibold text-slate-900";
const INPUT = "mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm";
const PRIMARY = "inline-flex min-h-11 w-fit items-center rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white";
const QUIET = "inline-flex min-h-11 items-center px-2 text-sm font-medium text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline";

/**
 * Reiter "Programm": die Teams im Programm und die zwei Wege, ein Team
 * einzuladen (Link oder Mail, Code). Der Inhaber laedt ein und ordnet
 * Bezugspersonen zu; andere Mitglieder sehen nur die Teams, in denen sie
 * Bezugsperson sind. Ein Team steht erst hier, wenn jemand aus dem Team den
 * Link oder Code eingeloest hat.
 */
export async function OrgTeamProgramsSection({
  org,
  members,
  programs,
  invites,
  freshToken,
  mailState,
  inviteError,
  codes,
  codeError,
  codeMail = null,
  codeNew = null,
  stars = [],
  part = "teams",
  seatsText = null,
  lastActivity = {},
  flows = [],
  inviteRecipients = [],
  entryTeams = [],
  flowSteps = {},
}: {
  /** Benannte Programmablaeufe (02.12.2026): sobald es welche gibt, waehlt man beim Code bzw. Teamlink einen aus statt anzukreuzen. */
  flows?: ProgramFlowSummaryRow[];
  /** An wen eine Einladung per Mail ging, und welche Teams ueber Code/Link kamen (03.12.2026). */
  inviteRecipients?: ProgramInviteRecipient[];
  entryTeams?: ProgramEntryTeam[];
  /** Die Schritte jedes Ablaufs (fuer die Vorschau beim Erzeugen von Code und Teamlink). */
  flowSteps?: Record<string, FlowStepSetting[]>;
  org: AdvisorOrg;
  members: OrgMember[];
  programs: OrgTeamProgram[];
  stars?: OrgProgramStars[];
  /** Plaetze der Organisation, steht unter der Ueberschrift "Teams im Programm". */
  seatsText?: string | null;
  /** Je Team: naechster Meilenstein und letztes Update (nur Reiter "Teams im Programm"). */
  lastActivity?: Record<string, { milestone: { title: string; dueOn: string } | null; lastUpdate: string | null; openTasks?: number }>;
  /** "teams": die Karten der Teams im Programm (taeglich); "enroll": Einladungen und Codes (einmal einrichten). */
  part?: "teams" | "enroll";
  invites: TeamProgramInvite[];
  /** Nur direkt nach dem Erzeugen: der Link wird danach nie wieder gezeigt. */
  freshToken: string | null;
  /** Ergebnis des Mailversands direkt nach dem Erzeugen (sent | failed | invalid). */
  mailState: string | null;
  inviteError: string | null;
  codes: TeamProgramCode[];
  codeError: string | null;
  /** Rueckmeldung nach dem Versand eines Codes per Mail (03.12.2026): sent-N | partial-N | invalid | toomany | failed. */
  codeMail?: string | null;
  /** Der eben erzeugte Code (Id): wird in der Liste hervorgehoben. */
  codeNew?: string | null;
}) {
  const t = await getTranslations("advisor.teamProgram");
  const tFlow = await getTranslations("advisor.programFlow");
  // Datumsgrenzen für das Programmende (Berliner Kalendertag): frühestens morgen, höchstens 36 Monate, vorbelegt 12 Monate.
  const berlinDay = (offsetMonths: number, offsetDays = 0) => {
    const d = new Date();
    d.setUTCMonth(d.getUTCMonth() + offsetMonths);
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(d);
  };
  const endBounds = { min: berlinDay(0, 2), max: berlinDay(36, -1), default: berlinDay(12) };
  // Aufnehmen, Ansprechpersonen und Entfernen: das Recht "teams". Alle Startups sieht, wer die Organisation fuehrt (Admin, Koordination).
  const canTeams = org.rights.teams && org.status === "active";
  const isLead = org.isLead && org.status === "active";
  const activeMembers = members.filter((member) => member.status === "active");
  const nameOf = (userId: string) => activeMembers.find((member) => member.userId === userId)?.displayName ?? t("unnamedPerson");
  const freshUrl = freshToken && /^[0-9a-f]{48}$/.test(freshToken) ? `${getPublicAppOrigin()}/programm/einladung/${freshToken}` : null;
  // Wer ueber diesen Code/Link kam und an wen eine Mail ging (03.12.2026). Adressen nur fuer die eigene Organisation, einzeln loeschbar.
  const dayFmt = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", timeZone: "Europe/Berlin" });
  const entryDetails = (kind: "code" | "invite", entryId: string) => {
    const teams = entryTeams.filter((team) => team.kind === kind && team.entryId === entryId);
    const people = inviteRecipients.filter((recipient) => recipient.kind === kind && recipient.entryId === entryId);
    if (teams.length === 0 && people.length === 0) return null;
    return (
      <div className="mt-1.5 grid w-full gap-1 text-xs text-slate-600" data-entry-details={kind}>
        {teams.length > 0 ? (
          <p data-entry-teams>
            <b className="font-semibold text-slate-800">{t("entryTeams")}</b>{" "}
            {teams.map((team) => `${team.teamName ?? t("inviteNoLabel")} (${t("entryTeamMembers", { count: team.memberCount })})`).join(" · ")}
          </p>
        ) : null}
        {people.length > 0 ? (
          <div data-entry-recipients>
            <b className="font-semibold text-slate-800">{t("entryInvited")}</b>
            <ul className="mt-0.5 grid gap-0.5">
              {people.map((recipient) => (
                <li key={recipient.recipientId} className="flex flex-wrap items-center gap-x-2">
                  <span className="break-all text-slate-800">{recipient.email}</span>
                  <span>{recipient.sentAt ? dayFmt.format(new Date(recipient.sentAt)) : ""}{recipient.delivered ? "" : ` · ${t("recipientNotDelivered")}`}</span>
                  <form action={deleteProgramInviteRecipientAction}>
                    <input type="hidden" name="orgId" value={org.id} />
                    <input type="hidden" name="recipientId" value={recipient.recipientId} />
                    <input type="hidden" name="anchor" value={kind} />
                    <SubmitButton label={t("recipientRemove")} pendingLabel="…" className="inline-flex min-h-8 items-center px-1 text-xs font-medium text-slate-500 underline-offset-4 hover:text-rose-800 hover:underline" />
                  </form>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    );
  };
  const openInvites = invites.filter((invite) => invite.status === "open");
  const waitingCount = programs.filter((program) => !program.isActive).length;
  const locale = getPresentationLocale(await getLocale());
  const dayFormat = new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", timeZone: "UTC" });
  const dayOf = (iso: string) => dayFormat.format(new Date(`${iso}T00:00:00Z`));
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const ago = (iso: string) => relative.format(-Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000)), "day");

  return (
    <div className="grid gap-6">
      {part === "teams" ? (
      <section aria-labelledby="org-programs-title" className="grid gap-4">
        {/* Entwurf vom 05.11.2026: Zeilen statt Karten - Team, Ansprechpersonen, naechster Meilenstein, letztes
            Update. Was man an einem Team einstellt, steht aufgeklappt unter seiner Zeile. */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link href="/advisor/teams" className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline-offset-4 hover:underline">{t("backToTeams")}</Link>
            <h2 id="org-programs-title" className="text-xl font-semibold text-slate-950">{t("programsTitle")}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {[t("programsActive", { count: programs.filter((program) => program.isActive).length }), waitingCount > 0 ? t("programsWaiting", { count: waitingCount }) : null, seatsText].filter(Boolean).join(" · ")}
            </p>
          </div>
          {/* Ohne Team stehen dieselben Wege im leeren Zustand darunter - nicht zweimal. */}
          {canTeams && programs.length > 0 ? (
            <div className="flex flex-wrap gap-2.5">
              <Link href={`/advisor/organisation?org=${encodeURIComponent(org.id)}&tab=enroll#org-codes-title`} className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">{t("programCodeButton")}</Link>
              <Link href={`/advisor/organisation?org=${encodeURIComponent(org.id)}&tab=enroll#org-invite-title`} className="brand-cta inline-flex min-h-11 items-center rounded-xl px-[18px] text-sm font-semibold">+ {t("programsEmptyInvite")}</Link>
            </div>
          ) : null}
        </div>

        {programs.length === 0 ? (
          <EmptyState
            text={canTeams ? t("programsEmpty") : t("programsEmptyContact")}
            actions={canTeams ? [{ href: `/advisor/organisation?org=${encodeURIComponent(org.id)}&tab=enroll#org-invite-title`, label: t("programsEmptyInvite"), primary: true }, { href: `/advisor/organisation?org=${encodeURIComponent(org.id)}&tab=enroll#org-codes-title`, label: t("programsEmptyCode") }, { href: "/advisor/beispiel", label: t("programsEmptyExample") }] : [{ href: "/advisor/beispiel", label: t("programsEmptyExample") }]}
          />
        ) : (
          <div className="overflow-hidden rounded-[18px] border border-slate-200 bg-white">
            <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_96px] gap-4 bg-slate-50 px-5 py-3 text-[12.5px] font-semibold text-slate-600 md:grid">
              <span>{t("colTeam")}</span><span>{t("contactsLabel")}</span><span>{t("colMilestone")}</span><span>{t("colUpdate")}</span><span />
            </div>
            <ul>
              {programs.map((program) => {
                const entry = stars.find((candidate) => candidate.programId === program.programId);
                const activity = lastActivity[program.programId];
                const contacts = program.contactUserIds.map(nameOf).join(", ");
                return (
                  <li key={program.programId} className={`border-t border-slate-100 first:border-t-0 ${program.isActive ? "" : "bg-violet-50/40"}`}>
                    <div className="grid gap-x-4 gap-y-1.5 px-5 py-3.5 text-sm md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_96px] md:items-center">
                      <span className="flex min-w-0 items-center gap-3">
                        <TeamAvatar name={program.teamName ?? "?"} size={32} />
                        <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-950">{program.teamName ?? t("unnamedTeam")}</span>
                          {program.isAlumni ? <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">{t("metaAlumni")}</span> : null}
                          {entry ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">★ {entry.stars}</span> : null}
                        </span>
                        <span className="block text-[13px] text-slate-600">
                          {program.isActive
                            ? [program.batch, program.category, t("membersCount", { count: program.memberCount })].filter(Boolean).join(" · ")
                            : t("statusWaiting", { approved: program.approvedCount, total: program.memberCount })}
                        </span>
                        {entry?.nextTitle ? <span className="block text-[12.5px] text-amber-900">{t("rewardsNext", { missing: Math.max(0, (entry.nextStars ?? 0) - entry.stars), title: entry.nextTitle })}</span> : null}
                        </span>
                      </span>
                      <span className="text-[13px] text-slate-600"><span className="font-semibold text-slate-700 md:hidden">{t("contactsLabel")}: </span>{contacts || t("contactsNone")}</span>
                      <span className="text-slate-900">
                        {activity?.milestone ? (
                          <>
                            {activity.milestone.title}
                            <span className="block text-[13px] text-slate-600">{t("milestoneUntil", { date: dayOf(activity.milestone.dueOn) })}</span>
                          </>
                        ) : program.isActive ? <span className="text-[13px] text-slate-500">{t("noMilestone")}</span> : null}
                      </span>
                      <span className="text-[13px] text-slate-600">{activity ? (activity.lastUpdate ? ago(activity.lastUpdate) : t("noUpdate")) : null}</span>
                      <span>
                        {program.isActive ? (
                          <Link href={`/advisor/programm/${program.programId}`} className="inline-flex min-h-11 items-center text-[13.5px] font-semibold text-violet-800 underline-offset-4 hover:underline">{t("openTeam")} →</Link>
                        ) : null}
                      </span>
                    </div>
                    {program.isActive ? (
                      <p className="-mt-1 flex flex-wrap gap-x-4 px-5 pb-1 text-[13px]">
                        <Link href={`/advisor/teamraum/aufgaben?${new URLSearchParams({ org: org.id, team: program.programId }).toString()}`} className="inline-flex min-h-9 items-center font-medium text-violet-800 underline-offset-4 hover:underline">
                          {t("rowTasks", { count: activity?.openTasks ?? 0 })}
                        </Link>
                        <Link href={calendarHref(org.id)} className="inline-flex min-h-9 items-center font-medium text-violet-800 underline-offset-4 hover:underline">{t("rowDates")}</Link>
                      </p>
                    ) : null}
                    {isLead || program.isContact ? (
                      <details className="group px-5 pb-1">
                        <summary className="-mt-1 inline-flex min-h-10 cursor-pointer list-none items-center text-[13px] font-medium text-slate-600 underline-offset-4 hover:text-slate-950 hover:underline">{t("teamSettings")}</summary>
                        <div className="pb-4">
                      {!program.isActive && program.memberCount === 1 && (isLead || program.isContact) ? (
                        <form action={setTeamProgramSoloAction} className="mt-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3">
                          <input type="hidden" name="orgId" value={org.id} />
                          <input type="hidden" name="programId" value={program.programId} />
                          <input type="hidden" name="confirmed" value="yes" />
                          <p className="text-sm leading-6 text-violet-900">{t("soloText")}</p>
                          <SubmitButton label={t("soloConfirm")} pendingLabel="…" className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-violet-300 bg-white px-4 py-2 text-sm font-semibold text-violet-900" />
                        </form>
                      ) : null}
                      {program.soloConfirmed && program.memberCount === 1 ? <p className="mt-1 text-xs text-slate-500">{t("soloMarked")}</p> : null}

                      {isLead || program.isContact ? (
                        <form action={setProgramMetaAction} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
                          <input type="hidden" name="orgId" value={org.id} />
                          <input type="hidden" name="programId" value={program.programId} />
                          <label>
                            <span className={LABEL}>{t("metaBatch")}</span>
                            <input name="batch" maxLength={60} defaultValue={program.batch ?? ""} className={INPUT} />
                          </label>
                          <label>
                            <span className={LABEL}>{t("metaCategory")}</span>
                            <input name="category" maxLength={60} defaultValue={program.category ?? ""} className={INPUT} />
                          </label>
                          <label className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-800">
                            <input type="checkbox" name="alumni" value="yes" defaultChecked={program.isAlumni} className="h-4 w-4" />
                            {t("metaAlumni")}
                          </label>
                          <SubmitButton label={t("metaSave")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700" />
                        </form>
                      ) : null}

                      {canTeams ? (
                        <details className="mt-3 border-t border-slate-200 pt-3">
                          <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-slate-500 underline-offset-4 hover:text-rose-800 hover:underline">{t("removeTeam")}</summary>
                          <form action={removeTeamFromProgramAction} className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                            <input type="hidden" name="orgId" value={org.id} />
                            <input type="hidden" name="programId" value={program.programId} />
                            <p className="text-sm leading-6 text-rose-950">{t("removeTeamText")}</p>
                            <SubmitButton label={t("removeTeamConfirm")} pendingLabel="…" className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white" />
                          </form>
                        </details>
                      ) : null}

                      {canTeams ? (
                        <form action={setTeamProgramContactsAction} className="mt-4 border-t border-slate-200 pt-3">
                          <input type="hidden" name="orgId" value={org.id} />
                          <input type="hidden" name="programId" value={program.programId} />
                          <fieldset>
                            <legend className={LABEL}>{t("contactsLabel")}</legend>
                            <div className="mt-1 flex flex-wrap gap-x-5">
                              {activeMembers.map((member) => (
                                <label key={member.userId} className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-800">
                                  <input type="checkbox" name="contact" value={member.userId} defaultChecked={program.contactUserIds.includes(member.userId)} className="h-4 w-4" />
                                  {member.displayName ?? t("unnamedPerson")}
                                </label>
                              ))}
                            </div>
                          </fieldset>
                          <SubmitButton label={t("contactsSave")} pendingLabel="…" className="mt-1 inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700" />
                        </form>
                      ) : (
                        <p className="mt-3 border-t border-slate-200 pt-3 text-sm text-slate-600">
                          {t("contactsLabel")}: {program.contactUserIds.map(nameOf).join(", ") || t("contactsNone")}
                        </p>
                      )}
                        </div>
                      </details>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <details className="rounded-[14px] border border-slate-200 bg-white px-[18px]">
          <summary className="flex min-h-12 cursor-pointer items-center text-sm font-medium text-slate-700">{t("retentionQuestion")}</summary>
          <div className="grid gap-2 pb-4 text-sm leading-6 text-slate-700">
            <p>{t("sectionText")}</p>
            <p>{t("retentionText")}</p>
          </div>
        </details>
      </section>
      ) : null}

      {part === "enroll" && canTeams ? (
        <p className="text-sm leading-6 text-slate-600">
          {t("enrollOtherWay")}{" "}
          <Link href="/advisor/einladen" className="font-semibold text-violet-800 underline-offset-4 hover:underline">{t("enrollOtherWayLink")}</Link>
        </p>
      ) : null}
      {/* Ohne das Recht "Teams aufnehmen" (Coach, 03.12.2026): kein "Hier nimmst du Teams auf", sondern wo die eigenen Teams stehen. */}
      {part === "enroll" && !canTeams ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-700" data-enroll-coach>
          {t("enrollCoach")}{" "}
          <Link href="/advisor/teams" className="font-semibold text-violet-800 underline-offset-4 hover:underline">{t("enrollCoachLink")}</Link>
        </p>
      ) : null}

      {part === "enroll" && canTeams ? (
        <section aria-labelledby="org-invite-title" className="grid gap-4 md:grid-cols-2">
          <div className={CARD}>
            <h2 id="org-invite-title" className="scroll-mt-24 text-lg font-semibold text-slate-950">{t("inviteCardTitle")}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{t("inviteCardText")}</p>
            {inviteError === "limit" ? <p role="alert" className="mt-3 text-sm text-rose-800">{t("inviteLimit")}</p> : null}
            {inviteError === "end" ? <p role="alert" className="mt-3 text-sm text-rose-800">{t("codeEndInvalid")}</p> : null}
            {inviteError === "views" ? <p role="alert" className="mt-3 text-sm text-rose-800">{t("viewsEmpty")}</p> : null}
            {mailState ? (
              <p role="status" className="mt-3 text-sm text-slate-700">
                {mailState === "sent" ? t("inviteMailSent") : mailState === "invalid" ? t("inviteMailInvalid") : t("inviteMailFailed")}
              </p>
            ) : null}
            {freshUrl ? (
              <div role="status" className="mt-4 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3">
                <p className="text-sm font-semibold text-violet-900">{t("inviteShownOnce")}</p>
                <input readOnly value={freshUrl} aria-label={t("inviteCreate")} className="mt-2 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm text-slate-800" />
              </div>
            ) : null}
            {openInvites.length > 0 ? (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="text-sm font-semibold text-slate-900">{t("invitesTitle")}</h3>
                <ul className="mt-1 divide-y divide-slate-100">
                  {openInvites.map((invite) => (
                    <li key={invite.inviteId} className="flex flex-wrap items-center justify-between gap-2 py-1 text-sm">
                      <span className="min-w-0 text-slate-800">
                        {invite.label ?? t("inviteNoLabel")}
                        <span className="block text-xs text-slate-500">
                          {invite.teamFormed ? t("inviteTeamFormed", { count: invite.memberCount }) : t("inviteTeamOpen")} · {t("inviteExpires", { date: invite.expiresAt.slice(0, 10) })}
                        </span>
                      </span>
                      {entryDetails("invite", invite.inviteId)}
                      {flows.length > 0 && !invite.teamFormed ? (
                        <form action={assignProgramFlowAction} className="flex items-center gap-1.5" data-invite-flow>
                          <input type="hidden" name="orgId" value={org.id} />
                          <input type="hidden" name="kind" value="invite" />
                          <input type="hidden" name="entryId" value={invite.inviteId} />
                          <select name="flowId" defaultValue={invite.flowId ?? undefined} aria-label={tFlow("choose")} className="min-h-9 max-w-[12rem] rounded-lg border border-slate-300 bg-white px-2 text-xs">
                            {flows.map((f) => <option key={f.flowId} value={f.flowId}>{f.name}</option>)}
                          </select>
                          <SubmitButton label={tFlow("change")} pendingLabel="…" className={QUIET} />
                        </form>
                      ) : null}
                      <form action={revokeTeamProgramInviteAction}>
                        <input type="hidden" name="orgId" value={org.id} />
                        <input type="hidden" name="inviteId" value={invite.inviteId} />
                        <SubmitButton label={t("inviteRevoke")} pendingLabel="…" className={QUIET} />
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {/* Neuer Teamlink: eingeklappt, damit die vorhandenen Links zuerst stehen (03.12.2026). */}
            <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3" open={openInvites.length === 0 || Boolean(inviteError)} data-invite-create>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-violet-800">{t("inviteNewOpen")}</summary>
              <form action={createTeamProgramInviteAction} className="mt-3 grid gap-3">
              <input type="hidden" name="orgId" value={org.id} />
              {/* Teamlink (02.12.2026): die Bezeichnung ist der Name des einen Teams, das aus dem Link entsteht. */}
              <label>
                <span className={LABEL}>{t("inviteLabel")}</span>
                <input name="label" maxLength={60} className={INPUT} />
                <span className="mt-1 block text-xs leading-5 text-slate-500">{t("inviteLabelHint")}</span>
              </label>
              <label>
                <span className={LABEL}>{t("inviteEmail")}</span>
                <input name="email" type="email" maxLength={200} autoComplete="off" className={INPUT} />
                <span className="mt-1 block text-xs leading-5 text-slate-500">{t("inviteEmailHint")}</span>
              </label>
              <label>
                <span className={LABEL}>{t("mailNoteLabel")}</span>
                <textarea name="note" rows={3} maxLength={MAIL_NOTE_MAX} autoComplete="off" placeholder={t("mailNotePlaceholder")} className={INPUT} />
                <span className="mt-1 block text-xs leading-5 text-slate-500">{t("mailNoteHint", { max: MAIL_NOTE_MAX })}</span>
              </label>
              <label>
                <span className={LABEL}>{t("codeProgramEnd")}</span>
                <input type="date" name="programEnd" required min={endBounds.min} max={endBounds.max} defaultValue={endBounds.default} className={INPUT} />
                <span className="mt-1 block text-xs leading-5 text-slate-500">{t("codeProgramEndHint")}</span>
              </label>
              {/* Was das Programm sehen will: genau diese Liste sehen die Teams beim Beitritt und stimmen ihr zu (Accelerator-Programm, 01.12.2026). */}
              {flows.length > 0 ? <ProgramFlowChooser flows={flows} steps={flowSteps} locale={locale} idPrefix="invite" editHref={`/advisor/organisation?org=${encodeURIComponent(org.id)}&tab=flow`} /> : <ProgramViewsPicker idPrefix="invite-views" />}
              <SubmitButton label={t("inviteCreate")} pendingLabel="…" className={PRIMARY} />
            </form>
            </details>
          </div>

          <div className={CARD}>
            <h2 id="org-codes-title" className="scroll-mt-24 text-lg font-semibold text-slate-950">{t("codesTitle")}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{t("codesText")}</p>
            {codeError === "limit" ? <p role="alert" className="mt-3 text-sm text-rose-800">{t("codeLimit")}</p> : null}
            {codeError === "end" ? <p role="alert" className="mt-3 text-sm text-rose-800">{t("codeEndInvalid")}</p> : null}
            {codeError === "views" ? <p role="alert" className="mt-3 text-sm text-rose-800">{t("viewsEmpty")}</p> : null}
            {codeMail ? (
              <p role="status" data-code-mail-state className={`mt-3 rounded-xl border px-3 py-2 text-sm ${codeMail.startsWith("sent-") ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-950"}`}>
                {codeMail.startsWith("sent-")
                  ? t("codeMailSent", { count: Number(codeMail.slice(5)) || 0 })
                  : codeMail.startsWith("partial-")
                    ? t("codeMailPartial", { count: Number(codeMail.slice(8)) || 0 })
                    : codeMail === "invalid" ? t("codeMailInvalid") : codeMail === "toomany" ? t("codeMailTooMany", { max: CODE_MAIL_MAX }) : t("codeMailFailed")}
              </p>
            ) : null}
            {codes.length > 0 ? (
              <div className="mt-4" data-codes-overview>
                <h3 className="text-sm font-semibold text-slate-900">{t("codesYours", { count: codes.length })}</h3>
                <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100" aria-labelledby="org-codes-title">
                {codes.map((entry) => (
                  <li key={entry.codeId} id={`code-${entry.codeId}`} data-code-new={codeNew === entry.codeId ? "true" : undefined} className={`flex flex-wrap items-center justify-between gap-2 py-2 text-sm ${codeNew === entry.codeId ? "rounded-xl bg-violet-50 px-3 ring-1 ring-violet-200" : ""}`}>
                    <span className="min-w-0">
                      <span className="block font-mono text-base font-semibold tracking-[.18em] text-slate-950">
                        {entry.code.slice(0, 4)}-{entry.code.slice(4)}
                        {codeNew === entry.codeId ? <span className="ml-2 rounded-full bg-violet-600 px-2 py-[1px] align-middle font-sans text-[11px] font-semibold tracking-normal text-white">{t("codeNewBadge")}</span> : null}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {entry.label ? `${entry.label} · ` : ""}
                        {t("codeUses", { uses: entry.uses, max: entry.maxUses })} · {t("codeAccounts", { accounts: entry.accounts, max: entry.maxUses * 5 })} · {t("codeExpires", { date: entry.expiresAt.slice(0, 10) })}{entry.programEndsAt ? ` · ${t("codeProgramEndsOn", { date: entry.programEndsAt.slice(0, 10) })}` : ""}{entry.views.length > 0 ? ` · ${t("codeViews", { list: entry.views.map((view) => t(`views.items.${view}.title`)).join(", ") })}` : entry.includesTeamReport ? ` · ${t("codeWithTeamReport")}` : ""}
                        {entry.status === "revoked" ? ` · ${t("codeRevoked")}` : entry.status === "expired" ? ` · ${t("codeExpired")}` : ""}
                      </span>
                    </span>
                    {entryDetails("code", entry.codeId)}
                    {flows.length > 0 && entry.status === "active" ? (
                      <form action={assignProgramFlowAction} className="flex items-center gap-1.5" data-code-flow>
                        <input type="hidden" name="orgId" value={org.id} />
                        <input type="hidden" name="kind" value="code" />
                        <input type="hidden" name="entryId" value={entry.codeId} />
                        <select name="flowId" defaultValue={entry.flowId ?? undefined} aria-label={tFlow("choose")} className="min-h-9 max-w-[12rem] rounded-lg border border-slate-300 bg-white px-2 text-xs">
                          {flows.map((f) => <option key={f.flowId} value={f.flowId}>{f.name}</option>)}
                        </select>
                        <SubmitButton label={tFlow("change")} pendingLabel="…" className={QUIET} />
                      </form>
                    ) : null}
                    {entry.status === "active" ? (
                      <details className="w-full" data-code-send>
                        <summary className="inline-flex min-h-9 cursor-pointer items-center text-xs font-semibold text-violet-800 underline-offset-4 hover:underline">{t("codeMailSend")}</summary>
                        <form action={sendTeamProgramCodeAction} className="mt-2 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <input type="hidden" name="orgId" value={org.id} />
                          <input type="hidden" name="codeId" value={entry.codeId} />
                          <label>
                            <span className={LABEL}>{t("codeMailLabelLater")}</span>
                            <textarea name="recipients" rows={2} maxLength={4000} required autoComplete="off" placeholder={t("codeMailPlaceholder")} className={INPUT} />
                            <span className="mt-1 block text-xs leading-5 text-slate-500">{t("codeMailHint", { max: CODE_MAIL_MAX })}</span>
                          </label>
                          <label>
                            <span className={LABEL}>{t("mailNoteLabel")}</span>
                            <textarea name="note" rows={3} maxLength={MAIL_NOTE_MAX} autoComplete="off" placeholder={t("mailNotePlaceholder")} className={INPUT} />
                            <span className="mt-1 block text-xs leading-5 text-slate-500">{t("mailNoteHint", { max: MAIL_NOTE_MAX })}</span>
                          </label>
                          <SubmitButton label={t("codeMailSendButton")} pendingLabel="…" className={PRIMARY} />
                        </form>
                      </details>
                    ) : null}
                    {entry.status === "active" ? (
                      <form action={revokeTeamProgramCodeAction}>
                        <input type="hidden" name="orgId" value={org.id} />
                        <input type="hidden" name="codeId" value={entry.codeId} />
                        <SubmitButton label={t("codeRevoke")} pendingLabel="…" className={QUIET} />
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">{t("codesNone")}</p>
            )}
            {/* Neuer Code: eingeklappt, damit die vorhandenen Codes zuerst stehen (03.12.2026). Offen, wenn es noch keinen gibt oder etwas schiefging. */}
            <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3" open={codes.length === 0 || Boolean(codeError)} data-code-create>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-violet-800">{t("codeNewOpen")}</summary>
              <form action={createTeamProgramCodeAction} className="mt-3 grid gap-3">
              <input type="hidden" name="orgId" value={org.id} />
              <label>
                <span className={LABEL}>{t("codeLabel")}</span>
                <input name="label" maxLength={120} className={INPUT} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className={LABEL}>{t("codeMaxUses")}</span>
                  <input name="maxUses" inputMode="numeric" defaultValue="10" className={INPUT} />
                </label>
                <label>
                  <span className={LABEL}>{t("codeValidDays")}</span>
                  <input name="validDays" inputMode="numeric" defaultValue="90" className={INPUT} />
                </label>
              </div>
              {/* Programmende: Pflichtangabe, mit 12 Monaten vorbelegt. Bis dahin hat das Programm Zugriff auf das, was Teams
                  freigeben; danach endet er von selbst. */}
              <label>
                <span className={LABEL}>{t("codeProgramEnd")}</span>
                <input type="date" name="programEnd" required min={endBounds.min} max={endBounds.max} defaultValue={endBounds.default} className={INPUT} />
                <span className="mt-1 block text-xs leading-5 text-slate-500">{t("codeProgramEndHint")}</span>
              </label>
              {flows.length > 0 ? <ProgramFlowChooser flows={flows} steps={flowSteps} locale={locale} idPrefix="code" editHref={`/advisor/organisation?org=${encodeURIComponent(org.id)}&tab=flow`} /> : <ProgramViewsPicker idPrefix="code-views" />}
              {/* Gleich per Mail verschicken (03.12.2026): optional, je Adresse eine eigene Mail, nichts wird gespeichert. */}
              <label data-code-recipients>
                <span className={LABEL}>{t("codeMailLabel")}</span>
                <textarea name="recipients" rows={2} maxLength={4000} autoComplete="off" placeholder={t("codeMailPlaceholder")} className={INPUT} />
                <span className="mt-1 block text-xs leading-5 text-slate-500">{t("codeMailHint", { max: CODE_MAIL_MAX })}</span>
              </label>
              <label>
                <span className={LABEL}>{t("mailNoteLabel")}</span>
                <textarea name="note" rows={3} maxLength={MAIL_NOTE_MAX} autoComplete="off" placeholder={t("mailNotePlaceholder")} className={INPUT} />
                <span className="mt-1 block text-xs leading-5 text-slate-500">{t("mailNoteHint", { max: MAIL_NOTE_MAX })}</span>
              </label>
              <SubmitButton label={t("codeCreate")} pendingLabel="…" className={PRIMARY} />
            </form>
            </details>
          </div>
        </section>
      ) : null}
    </div>
  );
}
