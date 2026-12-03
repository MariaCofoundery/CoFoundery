import { parseFlowSettings, type FlowStepSetting } from "@/features/advisor/programFlowModel";
import { viewsFromDb, type ProgramView } from "@/features/advisor/programViews";
import { buildAdvisorConfirmedFounderSetup, type AdvisorConfirmedFounderSetupItem, type AdvisorConfirmedFounderSetupRow } from "@/features/teams/founderSetupAdvisorAccessModel";
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportAttendanceRow, ReportCheckInRow } from "@/features/advisor/programReport";

/**
 * Team <-> Programm (Migration 20270117120000). Gelesen wird nur ueber die
 * Funktionen der Datenbank: Sie entscheiden, wer was sieht.
 */

export type OrgTeamProgram = {
  programId: string;
  teamId: string;
  teamName: string | null;
  status: "invited" | "active";
  isActive: boolean;
  memberCount: number;
  approvedCount: number;
  contactUserIds: string[];
  isContact: boolean;
  batch: string | null;
  category: string | null;
  isAlumni: boolean;
  soloConfirmed: boolean;
  includesSetup: boolean;
};

export type TeamProgramInvite = {
  inviteId: string;
  label: string | null;
  status: "open" | "used" | "revoked";
  createdAt: string;
  expiresAt: string;
  /** Teamlink (02.12.2026): ob aus dem Link schon ein Team entstanden ist und wie viele dabei sind. Keine Namen. */
  teamFormed: boolean;
  memberCount: number;
  flowId: string | null;
};

/** Was die Einladungsseite ueber einen Teamlink zeigt (get_team_program_invite). Nennt keine Personen. */
export type TeamProgramInviteInfo = {
  orgName: string;
  teamName: string | null;
  teamFormed: boolean;
  memberCount: number;
  isMember: boolean;
  teamFull: boolean;
  views: ProgramView[];
  programEndsAt: string | null;
};

export type MyTeamProgram = {
  programId: string;
  teamId: string;
  orgName: string;
  status: "invited" | "active";
  isActive: boolean;
  iApproved: boolean;
  memberCount: number;
  approvedCount: number;
  contactNames: string[];
  adminNames: string[];
  soloConfirmed: boolean;
  includesSetup: boolean;
  /** Bis wann das Programm Zugriff hat (Pflichtangabe, ab 11/2026). */
  accessEndsAt: string | null;
  /** Der Teambericht gehört zur Teilnahme (das Programm hat es beim Code bzw. der Einladung so festgelegt). */
  includesTeamReport: boolean;
  /** Was das Programm von diesem Team sehen will (die angekreuzte Liste; bei älteren Programmen das, was die zwei Schalter öffneten). */
  views: ProgramView[];
};

export type TeamProgramInviteOption = {
  orgName: string;
  teamId: string;
  teamName: string | null;
  memberCount: number;
  /** Was das Programm sehen will und bis wann - die Person sieht es VOR der Zustimmung. */
  views: ProgramView[];
  programEndsAt: string | null;
};

export async function getOrgTeamPrograms(client: SupabaseClient, orgId: string): Promise<OrgTeamProgram[]> {
  const { data } = await client.rpc("get_org_team_programs", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    programId: row.program_id as string,
    teamId: row.team_id as string,
    teamName: (row.team_name as string | null) ?? null,
    status: row.status === "active" ? "active" : "invited",
    isActive: row.is_active === true,
    memberCount: Number(row.member_count ?? 0),
    approvedCount: Number(row.approved_count ?? 0),
    contactUserIds: (row.contact_user_ids as string[] | null) ?? [],
    isContact: row.is_contact === true,
    batch: (row.batch as string | null) ?? null,
    category: (row.category as string | null) ?? null,
    isAlumni: row.is_alumni === true,
    soloConfirmed: row.solo_confirmed === true,
    includesSetup: row.includes_setup === true,
  }));
}

export async function listTeamProgramInvites(client: SupabaseClient, orgId: string): Promise<TeamProgramInvite[]> {
  const { data } = await client.rpc("list_team_program_invites", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    inviteId: row.invite_id as string,
    label: (row.label as string | null) ?? null,
    status: row.status as TeamProgramInvite["status"],
    createdAt: row.created_at as string,
    expiresAt: row.expires_at as string,
    teamFormed: row.team_formed === true,
    memberCount: Number(row.member_count ?? 0),
    flowId: (row.flow_id as string | null) ?? null,
  }));
}

export async function getTeamProgramInvite(client: SupabaseClient, tokenHash: string): Promise<TeamProgramInviteInfo | null> {
  const { data } = await client.rpc("get_team_program_invite", { p_token_hash: tokenHash });
  const row = ((data ?? []) as Record<string, unknown>[])[0];
  if (!row) return null;
  return {
    orgName: row.org_name as string,
    teamName: (row.team_name as string | null) ?? null,
    teamFormed: row.team_formed === true,
    memberCount: Number(row.member_count ?? 0),
    isMember: row.is_member === true,
    teamFull: row.team_full === true,
    views: viewsFromDb(row.views),
    programEndsAt: (row.program_ends_at as string | null) ?? null,
  };
}

export async function getMyTeamPrograms(client: SupabaseClient): Promise<MyTeamProgram[]> {
  const { data } = await client.rpc("get_my_team_programs");
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    programId: row.program_id as string,
    teamId: row.team_id as string,
    orgName: row.org_name as string,
    status: row.status === "active" ? "active" : "invited",
    isActive: row.is_active === true,
    iApproved: row.i_approved === true,
    memberCount: Number(row.member_count ?? 0),
    approvedCount: Number(row.approved_count ?? 0),
    contactNames: ((row.contact_names as string[] | null) ?? []).filter((name) => name.length > 0),
    adminNames: ((row.admin_names as string[] | null) ?? []).filter((name) => name.length > 0),
    soloConfirmed: row.solo_confirmed === true,
    includesSetup: row.includes_setup === true,
    accessEndsAt: (row.access_ends_at as string | null) ?? null,
    includesTeamReport: row.includes_team_report === true,
    views: viewsFromDb(row.views),
  }));
}

export async function getTeamProgramInviteOptions(
  client: SupabaseClient,
  tokenHash: string,
): Promise<TeamProgramInviteOption[]> {
  const { data } = await client.rpc("get_team_program_invite_options", { p_token_hash: tokenHash });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    orgName: row.org_name as string,
    teamId: row.team_id as string,
    teamName: (row.team_name as string | null) ?? null,
    memberCount: Number(row.member_count ?? 0),
    views: viewsFromDb(row.views),
    programEndsAt: (row.program_ends_at as string | null) ?? null,
  }));
}

export type ProgramMilestone = {
  milestoneId: string;
  title: string;
  dueOn: string | null;
  targetCount: number | null;
  doneCount: number;
};

export type MilestoneDeadline = {
  programId: string;
  teamName: string | null;
  title: string;
  dueOn: string;
  targetCount: number | null;
  doneCount: number;
};

export async function listProgramMilestones(client: SupabaseClient, programId: string): Promise<ProgramMilestone[]> {
  const { data } = await client.rpc("list_team_program_milestones", { p_program_id: programId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    milestoneId: row.milestone_id as string,
    title: row.title as string,
    dueOn: (row.due_on as string | null) ?? null,
    targetCount: row.target_count === null || row.target_count === undefined ? null : Number(row.target_count),
    doneCount: Number(row.done_count ?? 0),
  }));
}

export async function getOrgMilestoneDeadlines(client: SupabaseClient, orgId: string): Promise<MilestoneDeadline[]> {
  const { data } = await client.rpc("get_org_milestone_deadlines", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    programId: row.program_id as string,
    teamName: (row.team_name as string | null) ?? null,
    title: row.milestone_title as string,
    dueOn: row.due_on as string,
    targetCount: row.target_count === null || row.target_count === undefined ? null : Number(row.target_count),
    doneCount: Number(row.done_count ?? 0),
  }));
}

export type ProgramUpdate = { updateId: string; submittedAt: string; answers: { q: string; a: string }[] };

export async function getProgramUpdateQuestions(client: SupabaseClient, programId: string): Promise<string[]> {
  const { data } = await client.rpc("list_program_update_questions", { p_program_id: programId });
  return ((data ?? []) as { question: string }[]).map((row) => row.question);
}

export async function listProgramUpdates(client: SupabaseClient, programId: string): Promise<ProgramUpdate[]> {
  const { data } = await client.rpc("list_program_updates", { p_program_id: programId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    updateId: row.update_id as string,
    submittedAt: row.submitted_at as string,
    answers: Array.isArray(row.answers) ? (row.answers as { q: string; a: string }[]) : [],
  }));
}

export async function getProgramUpdateDue(client: SupabaseClient, programId: string): Promise<string | null> {
  const { data } = await client.rpc("get_program_update_due", { p_program_id: programId });
  return typeof data === "string" ? data : null;
}

export type ProgramProfile = {
  companyName: string | null;
  founders: string | null;
  address: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

export async function getProgramProfile(client: SupabaseClient, programId: string): Promise<ProgramProfile | null> {
  const { data } = await client.rpc("get_team_program_profile", { p_program_id: programId });
  const row = ((data ?? []) as Record<string, string | null>[])[0];
  if (!row) return null;
  return {
    companyName: row.company_name ?? null,
    founders: row.founders ?? null,
    address: row.address ?? null,
    contactEmail: row.contact_email ?? null,
    contactPhone: row.contact_phone ?? null,
  };
}

export type ProgramOrgData = {
  companyName: string | null;
  legalForm: string | null;
  address: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  admittedOn: string | null;
  reference: string | null;
  note: string | null;
};

/** Stammdaten, die die Organisation zum Team fuehrt. Das Team darf sie lesen, nicht schreiben. */
export async function getProgramOrgData(client: SupabaseClient, programId: string): Promise<ProgramOrgData | null> {
  const { data } = await client.rpc("get_team_program_org_data", { p_program_id: programId });
  const row = ((data ?? []) as Record<string, string | null>[])[0];
  if (!row) return null;
  return {
    companyName: row.company_name ?? null,
    legalForm: row.legal_form ?? null,
    address: row.address ?? null,
    contactName: row.contact_name ?? null,
    contactEmail: row.contact_email ?? null,
    contactPhone: row.contact_phone ?? null,
    website: row.website ?? null,
    admittedOn: row.admitted_on ?? null,
    reference: row.reference ?? null,
    note: row.note ?? null,
  };
}

export type ProgramAccess = { programId: string; teamReview: "active" | "requested" | "none"; founderSetup: "active" | "requested" | "none" };

export async function getProgramAccess(client: SupabaseClient, orgId: string): Promise<ProgramAccess[]> {
  const { data } = await client.rpc("get_program_access_for_me", { p_org_id: orgId });
  return ((data ?? []) as Record<string, string>[]).map((row) => ({
    programId: row.program_id,
    teamReview: row.team_review === "active" ? "active" : row.team_review === "requested" ? "requested" : "none",
    founderSetup: row.founder_setup === "active" ? "active" : row.founder_setup === "requested" ? "requested" : "none",
  }));
}

export type TeamProgramCode = {
  codeId: string;
  label: string | null;
  code: string;
  uses: number;
  maxUses: number;
  accounts: number;
  expiresAt: string;
  /** Programmende, das beim Erzeugen des Codes festgelegt wurde. */
  programEndsAt: string | null;
  includesTeamReport: boolean;
  views: ProgramView[];
  status: "active" | "revoked" | "expired";
  /** Benannter Ablauf (seit 02.12.2026); ohne eigenen der Standard. */
  flowId: string | null;
};

export async function listTeamProgramCodes(client: SupabaseClient, orgId: string): Promise<TeamProgramCode[]> {
  const { data } = await client.rpc("list_team_program_codes", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    codeId: row.code_id as string,
    label: (row.label as string | null) ?? null,
    code: row.code as string,
    uses: Number(row.uses ?? 0),
    maxUses: Number(row.max_uses ?? 0),
    accounts: Number(row.accounts ?? 0),
    expiresAt: row.expires_at as string,
    programEndsAt: (row.program_ends_at as string | null) ?? null,
    includesTeamReport: row.includes_team_report === true,
    views: viewsFromDb(row.views),
    status: row.status === "revoked" ? "revoked" : row.status === "expired" ? "expired" : "active",
    flowId: (row.flow_id as string | null) ?? null,
  }));
}

export async function getTeamProgramCodeOptions(client: SupabaseClient, code: string): Promise<TeamProgramInviteOption[]> {
  const { data } = await client.rpc("get_team_program_code_options", { p_code: code });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    orgName: row.org_name as string,
    teamId: row.team_id as string,
    teamName: (row.team_name as string | null) ?? null,
    memberCount: Number(row.member_count ?? 0),
    views: viewsFromDb(row.views),
    programEndsAt: (row.program_ends_at as string | null) ?? null,
  }));
}

/** Was ein Code freigibt (Organisation, Liste, Ende) - auch ohne passendes Team, für den Neues-Team-Weg. Gleiche Versuchsbremse wie die Auswahl. */
export async function getTeamProgramCodeSummary(client: SupabaseClient, code: string): Promise<{ orgName: string; views: ProgramView[]; programEndsAt: string | null } | null> {
  const { data } = await client.rpc("get_team_program_code_summary", { p_code: code });
  const row = ((data ?? []) as Record<string, unknown>[])[0];
  if (!row) return null;
  return { orgName: row.org_name as string, views: viewsFromDb(row.views), programEndsAt: (row.program_ends_at as string | null) ?? null };
}

export type ProgramBranding = { slug: string; orgName: string; hasLogo: boolean; accent: string | null; accentB: string | null };

/** Logo und Farben der Organisation hinter einem Code - nur, was ihre oeffentliche Seite ohnehin zeigt. */
export async function getProgramBrandingForCode(client: SupabaseClient, code: string): Promise<ProgramBranding | null> {
  const { data } = await client.rpc("get_program_branding_for_code", { p_code: code });
  const row = ((data ?? []) as Record<string, unknown>[])[0];
  if (!row) return null;
  return {
    slug: row.slug as string,
    orgName: row.org_name as string,
    hasLogo: row.has_logo === true,
    accent: (row.accent as string | null) ?? null,
    accentB: (row.accent_b as string | null) ?? null,
  };
}

/** Das bestaetigte Founder Setup eines Programm-Teams - nur, wenn das Programm es einschliesst und aktiv ist. */
export async function getProgramConfirmedSetup(client: SupabaseClient, programId: string): Promise<AdvisorConfirmedFounderSetupItem[]> {
  const { data, error } = await client.rpc("get_program_confirmed_setup", { p_program_id: programId });
  if (error || !Array.isArray(data)) return [];
  return buildAdvisorConfirmedFounderSetup(data as AdvisorConfirmedFounderSetupRow[]);
}

export type ProgramEvent = {
  eventId: string;
  title: string;
  kind: "education" | "internal" | "external";
  startsAt: string;
  location: string | null;
  notes: string | null;
  todos: string | null;
  /** Format der Organisation (Masterclass, Fireside Chat ...), seit 20270324120000. */
  formatId?: string | null;
  formatLabel?: string | null;
  /** Seit 20270325120000 (statt "Art"): Ende, Wo, Fuer wen, Pflicht, Veranstalter. */
  endsAt?: string | null;
  venue?: EventVenue;
  audience?: EventAudience;
  /** Bei "ausgewaehlte Teams": welche. Nur fuer die Organisation. */
  programIds?: string[];
  mandatory?: boolean;
  host?: EventHost;
  /** Nur fuer das Team der Organisation, nie an Teams im Programm. */
  internalNote?: string | null;
  publicUrl?: string | null;
  /** Vorschlag im Event-Kalender: wartet, veroeffentlicht oder abgelehnt. */
  publicStatus?: "pending" | "published" | "rejected" | null;
  /** Aus dem Plan genommen (20270407120000). Teilnahme und Zusagen bleiben, die Auswertungen zaehlen den Termin weiter. */
  archivedAt?: string | null;
};
export type EventVenue = "onsite" | "online" | "hybrid";
export type EventAudience = "all" | "selected" | "internal";
export type EventHost = "us" | "partner";
export type MyProgramEvent = ProgramEvent & { programId: string; orgName: string; myStatus: "present" | "absent" | "excused" | null };
export type EventAttendanceRow = { programId: string; teamName: string | null; status: "present" | "absent" | "excused" | null };

const eventOf = (row: Record<string, unknown>): ProgramEvent => ({
  eventId: row.event_id as string,
  title: row.title as string,
  kind: row.kind === "internal" ? "internal" : row.kind === "external" ? "external" : "education",
  startsAt: row.starts_at as string,
  location: (row.location as string | null) ?? null,
  notes: (row.notes as string | null) ?? null,
  todos: (row.todos as string | null) ?? null,
  formatId: (row.format_id as string | null) ?? null,
  formatLabel: (row.format_label as string | null) ?? null,
  endsAt: (row.ends_at as string | null) ?? null,
  venue: row.venue === "online" || row.venue === "hybrid" ? row.venue : "onsite",
  audience: row.audience === "selected" || row.audience === "internal" ? row.audience : "all",
  programIds: Array.isArray(row.program_ids) ? (row.program_ids as string[]) : [],
  mandatory: row.mandatory === true,
  host: row.host === "partner" ? "partner" : "us",
  internalNote: (row.internal_note as string | null) ?? null,
  publicUrl: (row.public_url as string | null) ?? null,
  publicStatus: row.public_status === "pending" || row.public_status === "published" || row.public_status === "rejected" ? row.public_status : null,
  archivedAt: (row.archived_at as string | null) ?? null,
});

export type EventFormat = { formatId: string; label: string };

/** Die Formate einer Organisation (Mitglieder lesen, Inhaberin pflegt). */
export async function listEventFormats(client: SupabaseClient, orgId: string): Promise<EventFormat[]> {
  const { data, error } = await client.from("program_event_formats").select("id, label").eq("org_id", orgId).order("label", { ascending: true });
  if (error || !Array.isArray(data)) return [];
  return (data as { id: string; label: string }[]).map((row) => ({ formatId: row.id, label: row.label }));
}
const statusOf = (value: unknown) => (value === "present" || value === "absent" || value === "excused" ? value : null);

/** Die Termine im Plan - ohne die archivierten. */
export async function listProgramEvents(client: SupabaseClient, orgId: string): Promise<ProgramEvent[]> {
  return (await listProgramEventsSplit(client, orgId)).active;
}

/** Alle Termine der Organisation: die im Plan und die archivierten (juengste zuerst). */
export async function listProgramEventsSplit(client: SupabaseClient, orgId: string): Promise<{ active: ProgramEvent[]; archived: ProgramEvent[] }> {
  const { data } = await client.rpc("list_program_events", { p_org_id: orgId });
  const all = ((data ?? []) as Record<string, unknown>[]).map(eventOf);
  return { active: all.filter((event) => !event.archivedAt), archived: all.filter((event) => event.archivedAt).sort((a, b) => (a.startsAt < b.startsAt ? 1 : -1)) };
}

export async function getEventAttendance(client: SupabaseClient, eventId: string): Promise<EventAttendanceRow[]> {
  const { data } = await client.rpc("get_event_attendance", { p_event_id: eventId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    programId: row.program_id as string,
    teamName: (row.team_name as string | null) ?? null,
    status: statusOf(row.status),
  }));
}

export async function getMyProgramEvents(client: SupabaseClient): Promise<MyProgramEvent[]> {
  const { data } = await client.rpc("get_my_program_events");
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    ...eventOf(row),
    programId: row.program_id as string,
    orgName: row.org_name as string,
    myStatus: statusOf(row.my_status),
  }));
}

/**
 * Zusagen zu Veranstaltungen ("ich komme / ich kann nicht"), je Person (20270307120000).
 * `response` null heisst: noch nicht geantwortet. Nur aktuelle Mitglieder.
 */
export type EventRsvp = { programId: string; userId: string; name: string | null; response: "yes" | "no" | null };
export type MyEventRsvp = EventRsvp & { eventId: string; bySelf: boolean; isMe: boolean };

const rsvpOf = (value: unknown) => (value === "yes" || value === "no" ? value : null);

export async function getMyProgramEventRsvps(client: SupabaseClient): Promise<MyEventRsvp[]> {
  const { data } = await client.rpc("get_my_program_event_rsvps");
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    programId: row.program_id as string,
    eventId: row.event_id as string,
    userId: row.user_id as string,
    name: (row.display_name as string | null) ?? null,
    response: rsvpOf(row.response),
    bySelf: row.by_self === true,
    isMe: row.is_me === true,
  }));
}

export async function getEventRsvps(client: SupabaseClient, eventId: string): Promise<EventRsvp[]> {
  const { data } = await client.rpc("get_event_rsvps", { p_event_id: eventId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    programId: row.program_id as string,
    userId: row.user_id as string,
    name: (row.display_name as string | null) ?? null,
    response: rsvpOf(row.response),
  }));
}

/** Zahlen ohne Namen (get_org_numbers, 20270410120000): auch Gaeste mit dem Recht "Auswertung" sehen sie. Ohne das Recht: null. */
export async function getOrgNumbers(
  client: SupabaseClient,
  orgId: string
): Promise<{ teamsActive: number; eventsUpcoming: number; eventsHeld: number } | null> {
  const { data } = await client.rpc("get_org_numbers", { p_org_id: orgId });
  const row = ((data ?? []) as Record<string, unknown>[])[0];
  if (!row) return null;
  return { teamsActive: Number(row.teams_active ?? 0), eventsUpcoming: Number(row.events_upcoming ?? 0), eventsHeld: Number(row.events_held ?? 0) };
}

/** Die Zeilen der Auswertung (20270308120000); zusammengefasst wird in `programReport.ts`. */
export async function getOrgReportRows(
  client: SupabaseClient,
  orgId: string,
  range: { from: string | null; to: string | null }
): Promise<{ attendance: ReportAttendanceRow[]; checkIns: ReportCheckInRow[] }> {
  const params = { p_org_id: orgId, p_from: range.from, p_to: range.to };
  const [attendance, checkIns] = await Promise.all([
    client.rpc("get_org_report_attendance", params),
    client.rpc("get_org_report_check_ins", params),
  ]);
  const number = (value: unknown) => Number(value ?? 0);
  const nullableNumber = (value: unknown) => (value === null || value === undefined ? null : Number(value));
  return {
    attendance: ((attendance.data ?? []) as Record<string, unknown>[]).map((row) => ({
      eventId: row.event_id as string,
      title: row.title as string,
      kind: row.kind === "internal" ? "internal" : row.kind === "external" ? "external" : "education",
      startsAt: row.starts_at as string,
      programId: row.program_id as string,
      teamName: (row.team_name as string | null) ?? null,
      members: number(row.members),
      attendance: statusOf(row.attendance),
      rsvpYes: number(row.rsvp_yes),
      rsvpNo: number(row.rsvp_no),
    })),
    checkIns: ((checkIns.data ?? []) as Record<string, unknown>[]).map((row) => ({
      programId: row.program_id as string,
      teamName: (row.team_name as string | null) ?? null,
      members: number(row.members),
      checkIns: nullableNumber(row.check_ins),
      lastHeldOn: (row.last_held_on as string | null) ?? null,
      nextOn: (row.next_on as string | null) ?? null,
    })),
  };
}

/** Faellige Wiedervorlagen der eigenen Notizen an Programm-Teams (RLS: nur die eigenen), bis zu `withinDays` Tage voraus. */
export async function listDueProgramFollowUps(client: SupabaseClient, withinDays = 7): Promise<{ programId: string; dueOn: string }[]> {
  const horizon = new Date();
  horizon.setDate(horizon.getDate() + withinDays);
  const { data, error } = await client
    .from("advisor_follow_ups")
    .select("program_id, due_on")
    .not("program_id", "is", null)
    .is("completed_at", null)
    .lte("due_on", horizon.toISOString().slice(0, 10))
    .order("due_on", { ascending: true });
  if (error || !Array.isArray(data)) return [];
  return (data as { program_id: string; due_on: string }[]).map((row) => ({ programId: row.program_id, dueOn: row.due_on }));
}

export type OutcomeCatalogItem = { catalogId: string; defaultKey: string | null; title: string | null; stars: number; active: boolean };
export type ProgramOutcome = {
  catalogId: string;
  defaultKey: string | null;
  title: string | null;
  stars: number;
  outcomeId: string | null;
  achievedOn: string | null;
  note: string | null;
  confirmed: boolean;
};

export async function getOutcomeCatalog(client: SupabaseClient, orgId: string): Promise<OutcomeCatalogItem[]> {
  const { data } = await client.rpc("get_outcome_catalog", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    catalogId: row.catalog_id as string,
    defaultKey: (row.default_key as string | null) ?? null,
    title: (row.title as string | null) ?? null,
    stars: Number(row.stars ?? 1),
    active: row.active === true,
  }));
}

export async function getProgramOutcomes(client: SupabaseClient, programId: string): Promise<ProgramOutcome[]> {
  const { data } = await client.rpc("get_program_outcomes", { p_program_id: programId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    catalogId: row.catalog_id as string,
    defaultKey: (row.default_key as string | null) ?? null,
    title: (row.title as string | null) ?? null,
    stars: Number(row.stars ?? 1),
    outcomeId: (row.outcome_id as string | null) ?? null,
    achievedOn: (row.achieved_on as string | null) ?? null,
    note: (row.note as string | null) ?? null,
    confirmed: row.confirmed === true,
  }));
}

/** Sterne eines Teams: nur bestaetigte Ergebnisse zaehlen. Je Team, nie ueber Teams hinweg. */
export function countStars(outcomes: ProgramOutcome[]) {
  return outcomes.filter((entry) => entry.outcomeId && entry.confirmed).reduce((sum, entry) => sum + entry.stars, 0);
}

export type OrgReward = { rewardId: string; starsNeeded: number; title: string; description: string | null; active: boolean };
export type ProgramReward = {
  rewardId: string;
  starsNeeded: number;
  title: string;
  description: string | null;
  starsTotal: number;
  unlockedAt: string | null;
  redeemedAt: string | null;
};
export type OutcomeComment = { outcomeId: string; side: "team" | "org"; body: string };
export type CheckIn = { checkInId: string; heldOn: string; summary: string | null; nextOn: string | null };

export async function getOrgRewards(client: SupabaseClient, orgId: string): Promise<OrgReward[]> {
  const { data } = await client.rpc("get_org_rewards", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    rewardId: row.reward_id as string,
    starsNeeded: Number(row.stars_needed ?? 0),
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    active: row.active === true,
  }));
}

export async function getProgramRewards(client: SupabaseClient, programId: string): Promise<ProgramReward[]> {
  const { data } = await client.rpc("get_program_rewards", { p_program_id: programId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    rewardId: row.reward_id as string,
    starsNeeded: Number(row.stars_needed ?? 0),
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    starsTotal: Number(row.stars_total ?? 0),
    unlockedAt: (row.unlocked_at as string | null) ?? null,
    redeemedAt: (row.redeemed_at as string | null) ?? null,
  }));
}

export async function getOutcomeComments(client: SupabaseClient, programId: string): Promise<OutcomeComment[]> {
  const { data } = await client.rpc("get_outcome_comments", { p_program_id: programId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    outcomeId: row.outcome_id as string,
    side: row.side === "org" ? "org" : "team",
    body: row.body as string,
  }));
}

export async function getCheckIns(client: SupabaseClient, programId: string): Promise<CheckIn[]> {
  const { data } = await client.rpc("get_check_ins", { p_program_id: programId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    checkInId: row.check_in_id as string,
    heldOn: row.held_on as string,
    summary: (row.summary as string | null) ?? null,
    nextOn: (row.next_on as string | null) ?? null,
  }));
}

export async function getSuccessEnabled(client: SupabaseClient, orgId: string): Promise<boolean> {
  const { data } = await client.rpc("get_success_enabled", { p_org_id: orgId });
  return data === true;
}

export type OutcomeCountRow = { batch: string | null; catalogId: string; defaultKey: string | null; title: string | null; teamsTotal: number; teamsDone: number };

/**
 * Bestaetigte Ergebnisse je Batch als "x von y Teams" fuer die Uebersicht der Organisation. Nur Zaehlungen,
 * keine Sterne, keine Teamnamen; leer, wenn Erfolge aus sind. Die Datenbankfunktion bestimmt, was gezaehlt wird.
 */
export async function getOrgOutcomeCounts(client: SupabaseClient, orgId: string): Promise<OutcomeCountRow[]> {
  const { data } = await client.rpc("get_org_outcome_counts", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    batch: (row.batch as string | null) ?? null,
    catalogId: row.catalog_id as string,
    defaultKey: (row.default_key as string | null) ?? null,
    title: (row.title as string | null) ?? null,
    teamsTotal: Number(row.teams_total ?? 0),
    teamsDone: Number(row.teams_done ?? 0),
  }));
}

export type OrgProgramStars = { programId: string; stars: number; nextStars: number | null; nextTitle: string | null };

/** Sterne und naechste Belohnung je Team fuer die Karten der Organisation; leer, wenn Erfolge aus sind. Je Team, keine Summe. */
export async function getOrgProgramStars(client: SupabaseClient, orgId: string): Promise<OrgProgramStars[]> {
  const { data } = await client.rpc("get_org_program_stars", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    programId: row.program_id as string,
    stars: Number(row.stars ?? 0),
    nextStars: row.next_stars === null || row.next_stars === undefined ? null : Number(row.next_stars),
    nextTitle: (row.next_title as string | null) ?? null,
  }));
}

export type ProgramMaterial = { materialId: string; title: string; url: string; note: string | null };

const materialOf = (row: Record<string, unknown>): ProgramMaterial => ({
  materialId: row.material_id as string,
  title: row.title as string,
  url: row.url as string,
  note: (row.note as string | null) ?? null,
});

/** Links zu den Programmunterlagen der Organisation (Inhaber und Mitglieder). */
export async function listProgramMaterials(client: SupabaseClient, orgId: string): Promise<ProgramMaterial[]> {
  const { data } = await client.rpc("list_program_materials", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map(materialOf);
}

/** Die Links der Organisationen, in deren Programm das eigene Team aktiv ist. */
export async function getMyProgramMaterials(client: SupabaseClient): Promise<(ProgramMaterial & { orgName: string })[]> {
  const { data } = await client.rpc("get_my_program_materials");
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({ ...materialOf(row), orgName: row.org_name as string }));
}

export type LearningLesson = { lessonId: string; title: string; note: string | null; url: string; minutes: number | null; speaker: string | null; position: number };
export type LearningModule = { moduleId: string; title: string; description: string | null; position: number; published: boolean; lessons: LearningLesson[] };

/** Zeilen (Modul links, Lektion optional) zu Modulen mit Lektionen zusammenfassen; die Reihenfolge der Zeilen bleibt. */
function groupLearning(rows: Record<string, unknown>[]): LearningModule[] {
  const modules = new Map<string, LearningModule>();
  for (const row of rows) {
    const moduleId = row.module_id as string;
    let entry = modules.get(moduleId);
    if (!entry) {
      entry = {
        moduleId,
        title: row.module_title as string,
        description: (row.module_description as string | null) ?? null,
        position: Number(row.module_position ?? 100),
        published: row.published !== false,
        lessons: [],
      };
      modules.set(moduleId, entry);
    }
    if (row.lesson_id) {
      entry.lessons.push({
        lessonId: row.lesson_id as string,
        title: row.lesson_title as string,
        note: (row.note as string | null) ?? null,
        url: row.url as string,
        minutes: row.minutes == null ? null : Number(row.minutes),
        speaker: (row.speaker as string | null) ?? null,
        position: Number(row.lesson_position ?? 100),
      });
    }
  }
  return [...modules.values()];
}

export type ModuleShare = { moduleId: string; programId: string | null; subjectUserId: string | null };

/** Wem welches Modul freigeschaltet ist (Inhaber und Mitglieder der Organisation). */
export async function listModuleShares(client: SupabaseClient, orgId: string): Promise<ModuleShare[]> {
  const { data } = await client.rpc("list_module_shares", { p_org_id: orgId });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    moduleId: row.module_id as string,
    programId: (row.program_id as string | null) ?? null,
    subjectUserId: (row.subject_user_id as string | null) ?? null,
  }));
}

/** Der Lernbereich der Organisation, auch Entwuerfe (Inhaber und Mitglieder). */
export async function listLearning(client: SupabaseClient, orgId: string): Promise<LearningModule[]> {
  const { data } = await client.rpc("list_learning", { p_org_id: orgId });
  return groupLearning((data ?? []) as Record<string, unknown>[]);
}

/** Veroeffentlichte Module der Organisationen, in deren Programm das eigene Team aktiv ist. */
export async function getMyLearning(client: SupabaseClient): Promise<(LearningModule & { orgName: string })[]> {
  const { data } = await client.rpc("get_my_learning");
  const rows = (data ?? []) as Record<string, unknown>[];
  const orgOf = new Map(rows.map((row) => [row.module_id as string, row.org_name as string]));
  return groupLearning(rows.map((row) => ({ ...row, published: true }))).map((entry) => ({ ...entry, orgName: orgOf.get(entry.moduleId) ?? "" }));
}


/**
 * Pflicht und optional VOR dem Beitritt (03.12.2026): die Schritte des Ablaufs fuer genau diesen Code oder Link, nur seine Bereiche.
 * Leer, wenn der Code/Link nicht gilt oder die Organisation keinen Ablauf hat - dann zeigt die Seite die Liste ohne Einteilung.
 */
export async function getProgramEntrySteps(client: SupabaseClient, entry: { code: string } | { tokenHash: string }): Promise<FlowStepSetting[]> {
  const { data, error } = await client.rpc("get_program_entry_steps", "code" in entry ? { p_code: entry.code } : { p_token_hash: entry.tokenHash });
  return error ? [] : parseFlowSettings(data);
}

/** An wen eine Einladung per Mail ging (seit 03.12.2026, Variante B) - nur fuer die eigene Organisation, mit Loeschregel. */
export type ProgramInviteRecipient = { recipientId: string; kind: "code" | "invite"; entryId: string; email: string; delivered: boolean; sentAt: string };

export async function listProgramInviteRecipients(client: SupabaseClient, orgId: string): Promise<ProgramInviteRecipient[]> {
  const { data, error } = await client.rpc("list_program_invite_recipients", { p_org_id: orgId });
  if (error || !Array.isArray(data)) return [];
  return (data as Record<string, unknown>[]).flatMap((row) =>
    row.kind === "code" || row.kind === "invite"
      ? [{ recipientId: String(row.recipient_id), kind: row.kind, entryId: String(row.entry_id), email: String(row.email ?? ""), delivered: row.delivered === true, sentAt: String(row.sent_at ?? "") }]
      : [],
  );
}

/** Welche Teams ueber welchen Code/Link kamen (Codes erst seit 03.12.2026 zugeordnet). */
export type ProgramEntryTeam = { kind: "code" | "invite"; entryId: string; teamName: string | null; memberCount: number; joinedAt: string };

export async function listProgramEntryTeams(client: SupabaseClient, orgId: string): Promise<ProgramEntryTeam[]> {
  const { data, error } = await client.rpc("list_program_entry_teams", { p_org_id: orgId });
  if (error || !Array.isArray(data)) return [];
  return (data as Record<string, unknown>[]).flatMap((row) =>
    row.kind === "code" || row.kind === "invite"
      ? [{ kind: row.kind, entryId: String(row.entry_id), teamName: (row.team_name as string | null) ?? null, memberCount: Number(row.member_count ?? 0), joinedAt: String(row.joined_at ?? "") }]
      : [],
  );
}
