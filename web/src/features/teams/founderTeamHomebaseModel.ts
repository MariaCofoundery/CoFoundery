export type FounderTeamContext = "pre_founder" | "existing_team";

export type FounderTeamMemberSummary = {
  userId: string;
  displayName: string | null;
  avatarId: string | null;
  avatarUrl: string | null;
  createdAt: string;
};

export type FounderTeamAlignmentEntry = {
  relationshipId: string;
  participantUserIds: [string, string];
  /** Die Einladung, aus der das Paar entstand - nur noch fuer die alte Paar-Begleitung (relationship_advisors). */
  sourceInvitationId: string | null;
};

export type FounderTeamAdvisorEntry = {
  id: string;
  relationshipId: string;
  participantUserIds: [string, string];
  advisorName: string | null;
  founderAApproved: boolean;
  founderBApproved: boolean;
  linkedAt: string | null;
  status: "pending" | "approved" | "invited" | "linked" | "revoked";
};

export type FounderTeamHomebase = {
  id: string;
  name: string | null;
  description?: string | null;
  /** Die letzte Namensaenderung (alter Name, wer, wann) - nur auf der Teamseite, nur fuer Mitglieder. */
  nameChange?: { previous: string; byUserId: string | null; at: string } | null;
  teamContext: FounderTeamContext;
  members: FounderTeamMemberSummary[];
  alignment: FounderTeamAlignmentEntry[];
  advisors: FounderTeamAdvisorEntry[];
};

export type FounderTeamDashboardSummary = Pick<
  FounderTeamHomebase,
  "id" | "name" | "teamContext" | "members"
> & {
  /** Freier Satz der Mitglieder zum Vorhaben; nur auf der Start-Karte. */
  description?: string | null;
};

export type FounderTeamRow = {
  id: string;
  name: string | null;
  description?: string | null;
  name_previous?: string | null;
  name_changed_by?: string | null;
  name_changed_at?: string | null;
  team_context: string;
  created_at: string;
};

export type FounderTeamMemberRow = {
  team_id: string;
  user_id: string;
  created_at: string;
};

export type RelationshipRow = {
  id: string;
  user_a_id: string;
  user_b_id: string;
  founder_team_id: string | null;
  created_at: string;
};

export type PairInvitationRow = {
  relationship_id: string;
  invitation_id: string;
  created_at: string;
};

export type RelationshipAdvisorRow = {
  id: string;
  relationship_id: string;
  advisor_name?: string | null;
  founder_a_approved?: boolean;
  founder_b_approved?: boolean;
  linked_at?: string | null;
  status: string;
};

export type DisplayNameRow = {
  user_id: string;
  display_name: string | null;
  avatar_id?: string | null;
  avatar_url?: string | null;
};

export type FounderTeamHomebaseRows = {
  team: FounderTeamRow | null;
  members: FounderTeamMemberRow[];
  relationships: RelationshipRow[];
  pairInvitations: PairInvitationRow[];
  advisors: RelationshipAdvisorRow[];
  profileNames: DisplayNameRow[];
  discoveryNames: DisplayNameRow[];
};

export function buildFounderTeamDashboardSummaries(params: {
  currentUserId: string;
  teams: FounderTeamRow[];
  members: FounderTeamMemberRow[];
  profileNames: DisplayNameRow[];
  discoveryNames: DisplayNameRow[];
}): FounderTeamDashboardSummary[] {
  const ownTeamIds = new Set(
    params.members
      .filter((member) => member.user_id === params.currentUserId)
      .map((member) => member.team_id)
  );
  const names = new Map<string, string>();
  for (const row of params.discoveryNames) {
    const name = normalizeDisplayName(row.display_name);
    if (name) names.set(row.user_id, name);
  }
  for (const row of params.profileNames) {
    const name = normalizeDisplayName(row.display_name);
    if (name) names.set(row.user_id, name);
  }

  return params.teams
    .filter((team) => ownTeamIds.has(team.id))
    .map((team) => ({
      id: team.id,
      name: normalizeDisplayName(team.name),
      description: team.description?.trim() || null,
      teamContext: normalizeTeamContext(team.team_context),
      members: params.members
        .filter((member) => member.team_id === team.id)
        .sort((left, right) => left.created_at.localeCompare(right.created_at))
        .map((member) => ({
          userId: member.user_id,
          displayName: names.get(member.user_id) ?? null,
          avatarId:
            params.profileNames.find((row) => row.user_id === member.user_id)?.avatar_id ?? null,
          avatarUrl:
            params.profileNames.find((row) => row.user_id === member.user_id)?.avatar_url ?? null,
          createdAt: member.created_at,
        })),
    }));
}

function normalizeTeamContext(value: string): FounderTeamContext {
  return value === "existing_team" ? "existing_team" : "pre_founder";
}

function normalizeDisplayName(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function latestBy<T>(rows: T[], timestamp: (row: T) => string) {
  return [...rows].sort((left, right) => {
    const leftTime = Date.parse(timestamp(left));
    const rightTime = Date.parse(timestamp(right));
    return (Number.isNaN(rightTime) ? 0 : rightTime) - (Number.isNaN(leftTime) ? 0 : leftTime);
  })[0] ?? null;
}

export function buildFounderTeamHomebaseReadModel(params: {
  currentUserId: string;
  teamId: string;
  rows: FounderTeamHomebaseRows;
}): FounderTeamHomebase | null {
  const { currentUserId, teamId, rows } = params;
  if (!rows.team || rows.team.id !== teamId) return null;

  const teamMembers = rows.members
    .filter((member) => member.team_id === teamId)
    .sort((left, right) => left.created_at.localeCompare(right.created_at));
  if (!teamMembers.some((member) => member.user_id === currentUserId)) return null;

  const memberIds = new Set(teamMembers.map((member) => member.user_id));
  const displayNames = new Map<string, string>();
  for (const row of rows.discoveryNames) {
    const name = normalizeDisplayName(row.display_name);
    if (memberIds.has(row.user_id) && name) displayNames.set(row.user_id, name);
  }
  for (const row of rows.profileNames) {
    const name = normalizeDisplayName(row.display_name);
    if (memberIds.has(row.user_id) && name) displayNames.set(row.user_id, name);
  }

  const relationships = rows.relationships.filter(
    (relationship) =>
      relationship.founder_team_id === teamId &&
      memberIds.has(relationship.user_a_id) &&
      memberIds.has(relationship.user_b_id) &&
      (relationship.user_a_id === currentUserId || relationship.user_b_id === currentUserId)
  );
  const relationshipIds = new Set(relationships.map((relationship) => relationship.id));

  const alignment = relationships.map<FounderTeamAlignmentEntry>((relationship) => ({
    relationshipId: relationship.id,
    participantUserIds: [relationship.user_a_id, relationship.user_b_id],
    sourceInvitationId:
      latestBy(
        rows.pairInvitations.filter((row) => row.relationship_id === relationship.id),
        (row) => row.created_at
      )?.invitation_id ?? null,
  }));

  const advisors = rows.advisors.flatMap<FounderTeamAdvisorEntry>((advisor) => {
    if (!relationshipIds.has(advisor.relationship_id)) return [];
    const relationship = relationships.find((row) => row.id === advisor.relationship_id);
    if (!relationship) return [];
    const status =
      advisor.status === "revoked" ||
      advisor.status === "linked" ||
      advisor.status === "approved" ||
      advisor.status === "invited"
        ? advisor.status
        : "pending";
    return [
      {
        id: advisor.id,
        relationshipId: relationship.id,
        participantUserIds: [relationship.user_a_id, relationship.user_b_id],
        advisorName: advisor.advisor_name ?? null,
        founderAApproved: advisor.founder_a_approved === true,
        founderBApproved: advisor.founder_b_approved === true,
        linkedAt: advisor.linked_at ?? null,
        status,
      },
    ];
  });

  return {
    id: rows.team.id,
    name: normalizeDisplayName(rows.team.name),
    description: rows.team.description?.trim() || null,
    nameChange: rows.team.name_previous && rows.team.name_changed_at ? { previous: rows.team.name_previous, byUserId: rows.team.name_changed_by ?? null, at: rows.team.name_changed_at } : null,
    teamContext: normalizeTeamContext(rows.team.team_context),
    members: teamMembers.map((member) => ({
      userId: member.user_id,
      displayName: displayNames.get(member.user_id) ?? null,
      avatarId: rows.profileNames.find((row) => row.user_id === member.user_id)?.avatar_id ?? null,
      avatarUrl: rows.profileNames.find((row) => row.user_id === member.user_id)?.avatar_url ?? null,
      createdAt: member.created_at,
    })),
    alignment,
    advisors,
  };
}
