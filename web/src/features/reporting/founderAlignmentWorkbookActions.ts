"use server";

import { randomBytes } from "crypto";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { getRequestLocale } from "@/i18n/getLocale";
import { buildLocaleContinuationPath } from "@/i18n/localeContinuation";
import { persistInviteBeforeMail } from "@/features/invitations/inviteDelivery";
import { createClient } from "@/lib/supabase/server";
import { sendAdvisorInviteEmail } from "@/lib/email/sendAdvisorInviteEmail";
import { toPublicAppUrl } from "@/lib/publicAppOrigin";
import { type TeamContext } from "@/features/reporting/buildExecutiveSummary";
import { sanitizeFounderAlignmentWorkbookPayload, type FounderAlignmentWorkbookPayload } from "@/features/reporting/founderAlignmentWorkbook";
import {
  buildFounderAlignmentAdvisorInvitePath,
  type FounderAlignmentWorkbookAdvisorEntry,
  hashFounderAlignmentAdvisorToken,
  type FounderAlignmentWorkbookAdvisorInviteState,
} from "@/features/reporting/founderAlignmentWorkbookAdvisor";
import { resolveRelationshipIdForInvitation, type RelationshipAdvisorRow } from "@/features/reporting/relationshipAdvisorAccess";
import { trackServerResearchEvent } from "@/features/research/server";
import { getAdvisorInviteClaimIdentityDecision } from "@/features/reporting/advisorInviteClaimIdentity";

type InvitationAccessRow = {
  id: string;
  inviter_user_id: string;
  invitee_user_id: string | null;
  invitee_email: string | null;
  label: string | null;
};

type AdvisorAccessRow = {
  invitation_id: string;
  advisor_user_id: string | null;
  advisor_name: string | null;
  token_hash: string | null;
  founder_a_approved: boolean;
  founder_b_approved: boolean;
  requested_by: string;
  approved_at: string | null;
  claimed_at: string | null;
};

type AdvisorAccessClaimRow = {
  invitation_id: string;
  advisor_user_id: string | null;
  advisor_name: string | null;
  founder_a_approved: boolean;
  founder_b_approved: boolean;
  approved_at: string | null;
  claimed_at: string | null;
};

type AdvisorInviteInvitationRow = {
  id: string;
  inviter_user_id: string;
  invitee_user_id: string | null;
  invitee_email: string | null;
  team_context: string | null;
  status: string;
};

type AdvisorInviteProfileRow = {
  user_id: string;
  display_name: string | null;
};

type AdvisorInviteReportRunRow = {
  invitation_id: string;
  created_at: string;
  payload: {
    reportType?: string | null;
  } | null;
};

type WorkbookRow = {
  payload: unknown;
  updated_at?: string | null;
};

type WorkbookViewerRole = "founderA" | "founderB" | "advisor" | "unknown";
type WorkbookFounderRole = Extract<WorkbookViewerRole, "founderA" | "founderB">;

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
type SupabaseLikeClient = Pick<SupabaseServerClient, "from">;
type SupabaseDbClient = SupabaseLikeClient & SupabaseClient;

type AdvisorProposalDebugInfo = {
  invitationId: string;
  relationshipId: string | null;
  userId: string | null;
  founderRole: WorkbookViewerRole;
  advisorName: string | null;
  advisorEmail: string;
  validationError: string | null;
  dbError: string | null;
  repairAttempted: boolean;
  repairResult: string | null;
  finalResult: string;
};

export type SaveFounderAlignmentWorkbookResult =
  | {
      ok: true;
      updatedAt: string;
    }
  | {
      ok: false;
      reason: "missing_invitation" | "not_authenticated" | "forbidden" | "save_failed" | "stale_version";
      updatedAt?: string | null;
    };

export type PrepareFounderAlignmentAdvisorInviteResult =
  | ({
      ok: true;
    } & (
      | ({
          status: "awaiting_other_founder";
        } & FounderAlignmentWorkbookAdvisorInviteState)
      | ({
          status: "invite_ready";
          inviteUrl: string;
        } & FounderAlignmentWorkbookAdvisorInviteState)
      | ({
          status: "advisor_linked";
        } & FounderAlignmentWorkbookAdvisorInviteState)
    ))
  | {
      ok: false;
      reason:
        | "missing_invitation"
        | "not_authenticated"
        | "forbidden"
        | "invite_failed";
    };

export type ProposeFounderAlignmentAdvisorResult =
  | {
      ok: true;
      entry: FounderAlignmentWorkbookAdvisorEntry;
    }
  | {
      ok: false;
      reason:
        | "missing_invitation"
        | "not_authenticated"
        | "forbidden"
        | "missing_relationship"
        | "invalid_email"
        | "save_failed";
      debug: AdvisorProposalDebugInfo;
    };

export type ApproveFounderAlignmentAdvisorProposalResult =
  | {
      ok: true;
      entry: FounderAlignmentWorkbookAdvisorEntry;
    }
  | {
      ok: false;
      reason:
        | "missing_invitation"
        | "not_authenticated"
        | "forbidden"
        | "missing_relationship"
        | "not_found"
        | "save_failed";
    };

export type SendFounderAlignmentAdvisorInviteResult =
  | {
      ok: true;
      entry: FounderAlignmentWorkbookAdvisorEntry;
      inviteUrl: string;
    }
  | {
      ok: false;
      reason:
        | "missing_invitation"
        | "not_authenticated"
        | "forbidden"
        | "missing_relationship"
        | "not_found"
        | "missing_email"
        | "not_ready"
        | "email_failed"
        | "save_failed";
      error?: string;
    };

export type CopyFounderAlignmentAdvisorInviteLinkResult =
  | {
      ok: true;
      entry: FounderAlignmentWorkbookAdvisorEntry;
      inviteUrl: string;
    }
  | {
      ok: false;
      reason:
        | "missing_invitation"
        | "not_authenticated"
        | "forbidden"
        | "missing_relationship"
        | "not_found"
        | "not_ready"
        | "save_failed";
    };

export type RevokeFounderAlignmentAdvisorAccessResult =
  | {
      ok: true;
      entry: FounderAlignmentWorkbookAdvisorEntry;
    }
  | {
      ok: false;
      reason:
        | "missing_invitation"
        | "not_authenticated"
        | "forbidden"
        | "missing_relationship"
        | "not_found"
        | "save_failed";
    };

export type FounderAlignmentAdvisorInviteLookupResult =
  | {
      status: "ready";
      invitationId: string;
      teamContext: TeamContext;
      founderAName: string;
      founderBName: string;
      founderAApproved: boolean;
      founderBApproved: boolean;
      advisorName: string | null;
      advisorLinked: boolean;
      advisorUserId: string | null;
      reportReady: boolean;
      workbookReady: boolean;
      reportType: string | null;
    }
  | {
      status: "not_found";
    };

export type ClaimFounderAlignmentAdvisorAccessResult =
  | {
      ok: true;
      row: AdvisorAccessClaimRow;
    }
  | {
      ok: false;
      reason:
        | "missing_service_role"
        | "not_authenticated"
        | "invalid_token"
        | "email_mismatch"
        | "already_claimed"
        | "update_failed";
    };

function createPrivilegedClient(): SupabaseDbClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function normalizeAdvisorEmail(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function normalizeAdvisorName(value: string | null | undefined) {
  const normalized = (value ?? "").trim().slice(0, 120);
  return normalized.length > 0 ? normalized : null;
}

function normalizeRelationshipId(value: string | null | undefined) {
  const normalized = (value ?? "").trim();
  return normalized.length > 0 ? normalized : null;
}

function resolveInvitationTeamName(label: string | null | undefined, inviteeEmail: string | null | undefined) {
  const normalizedLabel = label?.trim();
  if (!normalizedLabel) return null;

  const normalizedInviteeEmail = inviteeEmail?.trim().toLowerCase();
  if (normalizedInviteeEmail && normalizedLabel.toLowerCase() === normalizedInviteeEmail) {
    return null;
  }

  const inviteeLocalPart = normalizedInviteeEmail?.split("@")[0]?.trim();
  if (inviteeLocalPart && normalizedLabel.toLowerCase() === inviteeLocalPart) {
    return null;
  }

  return normalizedLabel;
}

function formatSupabaseError(
  error:
    | {
        code?: string | null;
        message?: string | null;
        details?: string | null;
        hint?: string | null;
      }
    | null
    | undefined
) {
  if (!error) {
    return null;
  }

  return [
    error.code?.trim(),
    error.message?.trim(),
    error.details?.trim(),
    error.hint?.trim(),
  ]
    .filter((value): value is string => Boolean(value))
    .join(" | ");
}

function advisorSuggestedByRole(
  requestedByUserId: string | null | undefined,
  founderAUserId: string | null | undefined,
  founderBUserId: string | null | undefined
): "founderA" | "founderB" | "unknown" {
  if (requestedByUserId && founderAUserId && requestedByUserId === founderAUserId) return "founderA";
  if (requestedByUserId && founderBUserId && requestedByUserId === founderBUserId) return "founderB";
  return "unknown";
}

function mapRelationshipAdvisorToWorkbookEntry(params: {
  row: RelationshipAdvisorRow;
  invitationId: string | null;
  founderAUserId: string | null;
  founderBUserId: string | null;
  founderALabel: string;
  founderBLabel: string;
}): FounderAlignmentWorkbookAdvisorEntry {
  const suggestedByRole = advisorSuggestedByRole(
    params.row.requested_by_user_id,
    params.founderAUserId,
    params.founderBUserId
  );
  const suggestedByLabel =
    suggestedByRole === "founderA"
      ? params.founderALabel
      : suggestedByRole === "founderB"
        ? params.founderBLabel
        : "Unbekannt";

  return {
    id: params.row.id,
    relationshipId: params.row.relationship_id,
    invitationId: params.invitationId ?? params.row.source_invitation_id ?? null,
    advisorName: params.row.advisor_name ?? null,
    advisorEmail: params.row.advisor_email ?? null,
    status: params.row.status,
    founderAApproved: params.row.founder_a_approved,
    founderBApproved: params.row.founder_b_approved,
    suggestedByRole,
    suggestedByLabel,
    invitedAt: params.row.invited_at ?? null,
    linkedAt: params.row.linked_at ?? null,
  };
}

async function loadInvitationAccessRow(
  invitationId: string,
  supabase: SupabaseLikeClient
): Promise<InvitationAccessRow | null> {
  const { data, error } = await supabase
    .from("invitations")
    .select("id, inviter_user_id, invitee_user_id, invitee_email, label")
    .eq("id", invitationId)
    .maybeSingle();

  if (error || !data) return null;
  return data as InvitationAccessRow;
}

async function loadAdvisorAccessRowByToken(
  token: string,
  supabase: SupabaseLikeClient
): Promise<AdvisorAccessRow | null> {
  const tokenHash = hashFounderAlignmentAdvisorToken(token);
  const { data, error } = await supabase
    .from("founder_alignment_workbook_advisors")
    .select(
      "invitation_id, advisor_user_id, advisor_name, token_hash, founder_a_approved, founder_b_approved, requested_by, approved_at, claimed_at"
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error || !data) return null;
  return data as AdvisorAccessRow;
}

async function loadRelationshipAdvisorAccessRowByToken(
  token: string,
  supabase: SupabaseLikeClient
): Promise<RelationshipAdvisorRow | null> {
  const tokenHash = hashFounderAlignmentAdvisorToken(token);
  const { data, error } = await supabase
    .from("relationship_advisors")
    .select(
      "id, relationship_id, advisor_user_id, advisor_name, advisor_email, status, founder_a_approved, founder_b_approved, approved_at, invited_at, invite_expires_at, linked_at, revoked_at, requested_by_user_id, source_invitation_id, invite_token_hash, created_at, updated_at"
    )
    .eq("invite_token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();

  if (error || !data) return null;
  return data as RelationshipAdvisorRow;
}

async function loadWorkbookRow(
  invitationId: string,
  supabase: SupabaseLikeClient
): Promise<{ payload: FounderAlignmentWorkbookPayload; updatedAt: string | null }> {
  const { data } = await supabase
    .from("founder_alignment_workbooks")
    .select("payload, updated_at")
    .eq("invitation_id", invitationId)
    .maybeSingle();

  const row = data as WorkbookRow | null;
  return {
    payload: sanitizeFounderAlignmentWorkbookPayload(row?.payload),
    updatedAt: row?.updated_at ?? null,
  };
}

export async function proposeFounderAlignmentAdvisor({
  invitationId,
  relationshipId,
  advisorName,
  advisorEmail,
}: {
  invitationId: string;
  relationshipId?: string | null;
  advisorName: string | null;
  advisorEmail: string;
}): Promise<ProposeFounderAlignmentAdvisorResult> {
  const normalizedInvitationId = invitationId.trim();
  const normalizedRelationshipId = normalizeRelationshipId(relationshipId);
  const normalizedAdvisorName = normalizeAdvisorName(advisorName);
  if (!normalizedInvitationId) {
    return {
      ok: false,
      reason: "missing_invitation",
      debug: {
        invitationId: normalizedInvitationId,
        relationshipId: null,
        userId: null,
        founderRole: "unknown",
        advisorName: normalizedAdvisorName,
        advisorEmail: normalizeAdvisorEmail(advisorEmail),
        validationError: "invitationId_missing",
        dbError: null,
        repairAttempted: false,
        repairResult: null,
        finalResult: "missing_invitation",
      },
    };
  }

  const normalizedEmail = normalizeAdvisorEmail(advisorEmail);
  const debugInfo: AdvisorProposalDebugInfo = {
    invitationId: normalizedInvitationId,
    relationshipId: null,
    userId: null,
    founderRole: "unknown",
    advisorName: normalizedAdvisorName,
    advisorEmail: normalizedEmail,
    validationError: null,
    dbError: null,
    repairAttempted: false,
    repairResult: null,
    finalResult: "started",
  };
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    debugInfo.validationError = "advisor_email_invalid";
    debugInfo.finalResult = "invalid_email";
    return { ok: false, reason: "invalid_email", debug: debugInfo };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    debugInfo.validationError = "user_not_authenticated";
    debugInfo.finalResult = "not_authenticated";
    return { ok: false, reason: "not_authenticated", debug: debugInfo };
  }
  debugInfo.userId = user.id;

  const invitation = await loadInvitationAccessRow(normalizedInvitationId, supabase);
  if (!invitation) {
    debugInfo.validationError = "invitation_not_accessible";
    debugInfo.finalResult = "forbidden";
    return { ok: false, reason: "forbidden", debug: debugInfo };
  }

  const founderRole =
    invitation.inviter_user_id === user.id
      ? "founderA"
      : invitation.invitee_user_id === user.id
        ? "founderB"
        : "unknown";
  debugInfo.founderRole = founderRole;

  if (founderRole === "unknown") {
    debugInfo.validationError = "user_not_founder_a_or_b";
    debugInfo.finalResult = "forbidden";
    return { ok: false, reason: "forbidden", debug: debugInfo };
  }

  const resolvedRelationshipId =
    normalizedRelationshipId ?? (await resolveRelationshipIdForInvitation(normalizedInvitationId, supabase));
  debugInfo.relationshipId = resolvedRelationshipId;

  if (!resolvedRelationshipId) {
    debugInfo.validationError = normalizedRelationshipId
      ? "relationship_not_accessible_in_workbook_context"
      : "relationship_not_resolved_for_invitation";
    debugInfo.finalResult = "missing_relationship";
    console.error("advisor proposal failed before save", debugInfo);
    return { ok: false, reason: "missing_relationship", debug: debugInfo };
  }

  const { data: persisted, error } = await supabase.rpc("propose_relationship_advisor", {
    p_relationship_id: resolvedRelationshipId,
    p_source_invitation_id: normalizedInvitationId,
    p_advisor_name: normalizedAdvisorName,
    p_advisor_email: normalizedEmail,
  });

  if (error || !persisted) {
    debugInfo.dbError = formatSupabaseError(error);
    debugInfo.finalResult = "save_failed";
    console.error("advisor proposal persistence failed", {
      ...debugInfo,
      existingAdvisorEntryId: null,
    });
    return { ok: false, reason: "save_failed", debug: debugInfo };
  }

  const row = persisted as RelationshipAdvisorRow;
  const founderALabel = "Founder A";
  const founderBLabel = "Founder B";

  return {
    ok: true,
    entry: mapRelationshipAdvisorToWorkbookEntry({
      row,
      invitationId: normalizedInvitationId,
      founderAUserId: invitation.inviter_user_id,
      founderBUserId: invitation.invitee_user_id,
      founderALabel,
      founderBLabel,
    }),
  };
}

export async function approveFounderAlignmentAdvisorProposal({
  invitationId,
  relationshipId,
  advisorEntryId,
}: {
  invitationId: string;
  relationshipId?: string | null;
  advisorEntryId: string;
}): Promise<ApproveFounderAlignmentAdvisorProposalResult> {
  const normalizedInvitationId = invitationId.trim();
  const normalizedEntryId = advisorEntryId.trim();
  if (!normalizedInvitationId || !normalizedEntryId) {
    return { ok: false, reason: "missing_invitation" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, reason: "not_authenticated" };
  }

  const invitation = await loadInvitationAccessRow(normalizedInvitationId, supabase);
  if (!invitation) {
    return { ok: false, reason: "forbidden" };
  }

  const founderRole =
    invitation.inviter_user_id === user.id
      ? "founderA"
      : invitation.invitee_user_id === user.id
        ? "founderB"
        : "unknown";

  if (founderRole === "unknown") {
    return { ok: false, reason: "forbidden" };
  }

  const resolvedRelationshipId =
    normalizeRelationshipId(relationshipId) ??
    (await resolveRelationshipIdForInvitation(normalizedInvitationId, supabase));
  if (!resolvedRelationshipId) {
    return { ok: false, reason: "missing_relationship" };
  }

  const { data: updated, error: updateError } = await supabase.rpc(
    "approve_relationship_advisor",
    {
      p_advisor_id: normalizedEntryId,
      p_relationship_id: resolvedRelationshipId,
    }
  );

  if (updateError || !updated) {
    return { ok: false, reason: "save_failed" };
  }

  return {
    ok: true,
    entry: mapRelationshipAdvisorToWorkbookEntry({
      row: updated as RelationshipAdvisorRow,
      invitationId: normalizedInvitationId,
      founderAUserId: invitation.inviter_user_id,
      founderBUserId: invitation.invitee_user_id,
      founderALabel: "Founder A",
      founderBLabel: "Founder B",
    }),
  };
}

async function loadRelationshipAdvisorEntryForFounder(params: {
  invitationId: string;
  relationshipId?: string | null;
  advisorEntryId: string;
  supabase: SupabaseServerClient;
  userId: string;
}): Promise<
  | {
      ok: true;
      invitation: InvitationAccessRow;
      founderRole: WorkbookFounderRole;
      relationshipId: string;
      row: RelationshipAdvisorRow;
    }
  | {
      ok: false;
      reason:
        | "missing_invitation"
        | "forbidden"
        | "missing_relationship"
        | "not_found"
        | "save_failed";
    }
> {
  const normalizedInvitationId = params.invitationId.trim();
  const normalizedEntryId = params.advisorEntryId.trim();
  if (!normalizedInvitationId || !normalizedEntryId) {
    return { ok: false, reason: "missing_invitation" };
  }

  const invitation = await loadInvitationAccessRow(normalizedInvitationId, params.supabase);
  if (!invitation) {
    return { ok: false, reason: "forbidden" };
  }

  const founderRole =
    invitation.inviter_user_id === params.userId
      ? "founderA"
      : invitation.invitee_user_id === params.userId
        ? "founderB"
        : "unknown";

  if (founderRole === "unknown") {
    return { ok: false, reason: "forbidden" };
  }

  const relationshipId =
    normalizeRelationshipId(params.relationshipId) ??
    (await resolveRelationshipIdForInvitation(normalizedInvitationId, params.supabase));
  if (!relationshipId) {
    return { ok: false, reason: "missing_relationship" };
  }

  const { data: row, error } = await params.supabase
    .from("relationship_advisors")
    .select(
      "id, relationship_id, advisor_user_id, advisor_name, advisor_email, status, founder_a_approved, founder_b_approved, approved_at, invited_at, linked_at, revoked_at, requested_by_user_id, source_invitation_id, invite_token_hash, created_at, updated_at"
    )
    .eq("id", normalizedEntryId)
    .eq("relationship_id", relationshipId)
    .maybeSingle();

  if (error) {
    return { ok: false, reason: "save_failed" };
  }

  if (!row) {
    return { ok: false, reason: "not_found" };
  }

  return {
    ok: true,
    invitation,
    founderRole,
    relationshipId,
    row: row as RelationshipAdvisorRow,
  };
}

async function loadFounderLabelsForInvitation(
  invitation: InvitationAccessRow,
  supabase: SupabaseLikeClient
): Promise<{ founderALabel: string; founderBLabel: string }> {
  const profileIds = [invitation.inviter_user_id, invitation.invitee_user_id].filter(
    (value): value is string => Boolean(value)
  );

  if (profileIds.length === 0) {
    return { founderALabel: "Founder A", founderBLabel: "Founder B" };
  }

  const { data } = await supabase
    .from("profiles")
    .select("user_id, display_name")
    .in("user_id", profileIds);

  const profileByUserId = new Map(
    ((data ?? []) as AdvisorInviteProfileRow[]).map((row) => [
      row.user_id,
      row.display_name?.trim() ?? "",
    ])
  );

  return {
    founderALabel: profileByUserId.get(invitation.inviter_user_id)?.trim() || "Founder A",
    founderBLabel:
      profileByUserId.get(invitation.invitee_user_id ?? "")?.trim() ||
      invitation.invitee_email?.split("@")[0]?.trim() ||
      "Founder B",
  };
}

async function issueRelationshipAdvisorInvite(params: {
  advisorEntryId: string;
  tokenHash: string;
  supabase: SupabaseServerClient;
}) {
  const { data, error } = await params.supabase.rpc("issue_relationship_advisor_invite", {
    p_advisor_id: params.advisorEntryId,
    p_invite_token_hash: params.tokenHash,
  });

  return error || !data
    ? { ok: false as const }
    : { ok: true as const, value: data as RelationshipAdvisorRow };
}

function mapRelationshipAdvisorEntryWithInvitation(params: {
  row: RelationshipAdvisorRow;
  invitationId: string;
  invitation: InvitationAccessRow;
  founderALabel: string;
  founderBLabel: string;
}) {
  return mapRelationshipAdvisorToWorkbookEntry({
    row: params.row,
    invitationId: params.invitationId,
    founderAUserId: params.invitation.inviter_user_id,
    founderBUserId: params.invitation.invitee_user_id,
    founderALabel: params.founderALabel,
    founderBLabel: params.founderBLabel,
  });
}

export async function sendFounderAlignmentAdvisorInvite({
  invitationId,
  relationshipId,
  advisorEntryId,
  teamContext,
}: {
  invitationId: string;
  relationshipId?: string | null;
  advisorEntryId: string;
  teamContext: TeamContext;
}): Promise<SendFounderAlignmentAdvisorInviteResult> {
  const normalizedInvitationId = invitationId.trim();
  if (!normalizedInvitationId) {
    return { ok: false, reason: "missing_invitation" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, reason: "not_authenticated" };
  }

  const loaded = await loadRelationshipAdvisorEntryForFounder({
    invitationId: normalizedInvitationId,
    relationshipId,
    advisorEntryId,
    supabase,
    userId: user.id,
  });
  if (!loaded.ok) {
    return loaded;
  }

  if (!loaded.row.advisor_email) {
    return { ok: false, reason: "missing_email" };
  }

  if (
    loaded.row.revoked_at ||
    !loaded.row.founder_a_approved ||
    !loaded.row.founder_b_approved ||
    !["approved", "invited"].includes(loaded.row.status)
  ) {
    return { ok: false, reason: "not_ready" };
  }

  const [labels, invitationContext] = await Promise.all([
    loadFounderLabelsForInvitation(loaded.invitation, supabase),
    supabase
      .from("invitations")
      .select("team_context")
      .eq("id", normalizedInvitationId)
      .maybeSingle(),
  ]);

  const token = randomBytes(24).toString("hex");
  const tokenHash = hashFounderAlignmentAdvisorToken(token);
  const locale = await getRequestLocale();
  const invitePath = buildLocaleContinuationPath(
    buildFounderAlignmentAdvisorInvitePath({ token }),
    locale
  );
  const inviteUrl = toPublicAppUrl(invitePath);
  const effectiveTeamContext =
    invitationContext.data?.team_context === "existing_team" ? "existing_team" : teamContext;
  const delivery = await persistInviteBeforeMail<RelationshipAdvisorRow>({
    persist: () =>
      issueRelationshipAdvisorInvite({
        advisorEntryId: loaded.row.id,
        tokenHash,
        supabase,
      }),
    send: () =>
      sendAdvisorInviteEmail({
        advisorEmail: loaded.row.advisor_email as string,
        advisorName: loaded.row.advisor_name,
        inviteUrl,
        founderAName: labels.founderALabel,
        founderBName: labels.founderBLabel,
        teamName: resolveInvitationTeamName(
          loaded.invitation.label,
          loaded.invitation.invitee_email
        ),
        teamContext: effectiveTeamContext,
        locale,
      }),
  });

  if (!delivery.ok) {
    return {
      ok: false,
      reason: delivery.stage === "persistence" ? "save_failed" : "email_failed",
      error: delivery.stage === "delivery" ? "email_delivery_failed" : undefined,
    };
  }

  const updated = delivery.value;

  await trackServerResearchEvent({
    eventName: "advisor_invite_sent",
    userId: user.id,
    invitationId: normalizedInvitationId,
    teamContext: effectiveTeamContext,
    properties: {
      advisorEntryId: loaded.row.id,
      resent: loaded.row.status === "invited",
    },
  });

  return {
    ok: true,
    inviteUrl,
    entry: mapRelationshipAdvisorEntryWithInvitation({
      row: updated as RelationshipAdvisorRow,
      invitationId: normalizedInvitationId,
      invitation: loaded.invitation,
      founderALabel: labels.founderALabel,
      founderBLabel: labels.founderBLabel,
    }),
  };
}

export async function revokeFounderAlignmentAdvisorAccess({
  invitationId,
  relationshipId,
  advisorEntryId,
}: {
  invitationId: string;
  relationshipId?: string | null;
  advisorEntryId: string;
}): Promise<RevokeFounderAlignmentAdvisorAccessResult> {
  const normalizedInvitationId = invitationId.trim();
  if (!normalizedInvitationId) {
    return { ok: false, reason: "missing_invitation" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, reason: "not_authenticated" };
  }

  const loaded = await loadRelationshipAdvisorEntryForFounder({
    invitationId: normalizedInvitationId,
    relationshipId,
    advisorEntryId,
    supabase,
    userId: user.id,
  });
  if (!loaded.ok) {
    return loaded;
  }

  const { data: revoked, error } = await supabase.rpc("revoke_relationship_advisor", {
    p_advisor_id: loaded.row.id,
    p_relationship_id: loaded.relationshipId,
  });
  if (error || !revoked) {
    return { ok: false, reason: "save_failed" };
  }

  const labels = await loadFounderLabelsForInvitation(loaded.invitation, supabase);
  return {
    ok: true,
    entry: mapRelationshipAdvisorEntryWithInvitation({
      row: revoked as RelationshipAdvisorRow,
      invitationId: normalizedInvitationId,
      invitation: loaded.invitation,
      founderALabel: labels.founderALabel,
      founderBLabel: labels.founderBLabel,
    }),
  };
}

export async function claimFounderAlignmentAdvisorAccess({
  invitationId,
  advisorToken,
  fallbackName,
  teamContext = null,
}: {
  invitationId: string;
  advisorToken: string;
  fallbackName: string | null;
  teamContext?: TeamContext | null;
}): Promise<ClaimFounderAlignmentAdvisorAccessResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return { ok: false, reason: "not_authenticated" };
  }

  const userId = user.id;
  const privileged = createPrivilegedClient();
  if (!privileged) {
    return { ok: false, reason: "missing_service_role" };
  }

  const tokenHash = hashFounderAlignmentAdvisorToken(advisorToken);
  const { data: relationshipAdvisorRow, error: relationshipError } = await privileged
    .from("relationship_advisors")
    .select(
      "id, relationship_id, advisor_user_id, advisor_name, advisor_email, status, founder_a_approved, founder_b_approved, approved_at, invited_at, invite_expires_at, linked_at, revoked_at, requested_by_user_id, source_invitation_id, invite_token_hash, created_at, updated_at"
    )
    .eq("source_invitation_id", invitationId)
    .eq("invite_token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();

  if (relationshipError) {
    return { ok: false, reason: "invalid_token" };
  }

  if (relationshipAdvisorRow) {
    const typedRelationshipRow = relationshipAdvisorRow as RelationshipAdvisorRow;
    const nextAdvisorName = typedRelationshipRow.advisor_name ?? fallbackName;

    if (
      typedRelationshipRow.founder_a_approved !== true ||
      typedRelationshipRow.founder_b_approved !== true
    ) {
      return { ok: false, reason: "invalid_token" };
    }

    const inviteExpired =
      !typedRelationshipRow.advisor_user_id &&
      (!typedRelationshipRow.invite_expires_at ||
        new Date(typedRelationshipRow.invite_expires_at).getTime() <= Date.now());
    if (inviteExpired) {
      return { ok: false, reason: "invalid_token" };
    }

    const identityDecision = getAdvisorInviteClaimIdentityDecision({
      invitedEmail: typedRelationshipRow.advisor_email,
      authenticatedEmail: user.email,
      linkedAdvisorUserId: typedRelationshipRow.advisor_user_id,
      authenticatedUserId: userId,
    });

    if (identityDecision === "email_mismatch") {
      return { ok: false, reason: "email_mismatch" };
    }

    if (identityDecision === "already_claimed") {
      return { ok: false, reason: "already_claimed" };
    }

    const claimedAt = typedRelationshipRow.linked_at ?? new Date().toISOString();
    let updateRelationshipQuery = privileged
      .from("relationship_advisors")
      .update({
        advisor_user_id: userId,
        advisor_name: nextAdvisorName,
        status: "linked",
        linked_at: claimedAt,
      })
      .eq("id", typedRelationshipRow.id);

    updateRelationshipQuery = typedRelationshipRow.advisor_user_id
      ? updateRelationshipQuery.eq("advisor_user_id", userId)
      : updateRelationshipQuery.is("advisor_user_id", null);

    const { data: updatedRelationshipRow, error: updateRelationshipError } =
      await updateRelationshipQuery
      .select(
        "id, relationship_id, advisor_user_id, advisor_name, advisor_email, status, founder_a_approved, founder_b_approved, approved_at, invited_at, invite_expires_at, linked_at, revoked_at, requested_by_user_id, source_invitation_id, invite_token_hash, created_at, updated_at"
      )
      .maybeSingle();

    if (updateRelationshipError || !updatedRelationshipRow) {
      return { ok: false, reason: "update_failed" };
    }

    const { payload: currentPayload } = await loadWorkbookRow(invitationId, privileged);
    const nextPayload = {
      ...currentPayload,
      advisorId: userId,
      advisorName: nextAdvisorName,
    } satisfies FounderAlignmentWorkbookPayload;

    await privileged
      .from("founder_alignment_workbooks")
      .update({
        payload: nextPayload,
        updated_by: userId,
      })
      .eq("invitation_id", invitationId);

    await trackServerResearchEvent({
      eventName: "advisor_invite_claimed",
      userId,
      invitationId,
      teamContext,
      properties: {
        hasFallbackName: Boolean(fallbackName),
        advisorFlow: "relationship_advisors",
      },
    });

    return {
      ok: true,
      row: {
        invitation_id: invitationId,
        advisor_user_id: userId,
        advisor_name: nextAdvisorName,
        founder_a_approved: typedRelationshipRow.founder_a_approved,
        founder_b_approved: typedRelationshipRow.founder_b_approved,
        approved_at: typedRelationshipRow.approved_at,
        claimed_at:
          (updatedRelationshipRow as RelationshipAdvisorRow).linked_at ?? claimedAt,
      },
    };
  }

  // Legacy advisor rows do not contain an invited email and therefore cannot satisfy the
  // identity boundary required for a secure claim. They remain readable for historical data,
  // but must be re-invited through the current relationship_advisors flow before claiming.
  return { ok: false, reason: "email_mismatch" };
}

function normalizeAdvisorInviteTeamContext(value: string | null | undefined): TeamContext {
  return value === "existing_team" ? "existing_team" : "pre_founder";
}

export async function getFounderAlignmentAdvisorInviteByToken(
  advisorToken: string
): Promise<FounderAlignmentAdvisorInviteLookupResult> {
  const normalizedToken = advisorToken.trim();
  if (!normalizedToken) {
    return { status: "not_found" };
  }

  const privileged = createPrivilegedClient();
  if (!privileged) {
    return { status: "not_found" };
  }

  const relationshipAdvisorRow = await loadRelationshipAdvisorAccessRowByToken(
    normalizedToken,
    privileged
  );
  if (
    relationshipAdvisorRow &&
    !relationshipAdvisorRow.advisor_user_id &&
    (!relationshipAdvisorRow.invite_expires_at ||
      new Date(relationshipAdvisorRow.invite_expires_at).getTime() <= Date.now())
  ) {
    return { status: "not_found" };
  }
  const advisorRow = relationshipAdvisorRow
    ? null
    : await loadAdvisorAccessRowByToken(normalizedToken, privileged);
  const invitationId =
    relationshipAdvisorRow?.source_invitation_id ?? advisorRow?.invitation_id ?? null;

  if (!invitationId) {
    return { status: "not_found" };
  }

  const [invitationResult, reportRunResult, workbookResult] = await Promise.all([
    privileged
      .from("invitations")
      .select("id, inviter_user_id, invitee_user_id, invitee_email, team_context, status")
      .eq("id", invitationId)
      .maybeSingle(),
    privileged
      .from("report_runs")
      .select("invitation_id, created_at, payload")
      .eq("invitation_id", invitationId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    privileged
      .from("founder_alignment_workbooks")
      .select("invitation_id")
      .eq("invitation_id", invitationId)
      .maybeSingle(),
  ]);

  const invitation = invitationResult.data as AdvisorInviteInvitationRow | null;
  if (!invitation) {
    return { status: "not_found" };
  }

  const profileIds = [invitation.inviter_user_id, invitation.invitee_user_id].filter(
    (value): value is string => Boolean(value)
  );
  const { data: profileRows } = await privileged
    .from("profiles")
    .select("user_id, display_name")
    .in("user_id", profileIds);

  const profileByUserId = new Map(
    ((profileRows ?? []) as AdvisorInviteProfileRow[]).map((row) => [
      row.user_id,
      row.display_name?.trim() ?? "",
    ])
  );
  const latestReportRun = reportRunResult.data as AdvisorInviteReportRunRow | null;
  const founderAApproved =
    relationshipAdvisorRow?.founder_a_approved ?? advisorRow?.founder_a_approved ?? false;
  const founderBApproved =
    relationshipAdvisorRow?.founder_b_approved ?? advisorRow?.founder_b_approved ?? false;
  const advisorUserId =
    relationshipAdvisorRow?.advisor_user_id ?? advisorRow?.advisor_user_id ?? null;
  const advisorName =
    relationshipAdvisorRow?.advisor_name ?? advisorRow?.advisor_name ?? null;

  return {
    status: "ready",
    invitationId: invitation.id,
    teamContext: normalizeAdvisorInviteTeamContext(invitation.team_context),
    founderAName: profileByUserId.get(invitation.inviter_user_id)?.trim() || "Founder A",
    founderBName:
      (invitation.invitee_user_id
        ? profileByUserId.get(invitation.invitee_user_id)?.trim()
        : invitation.invitee_email?.split("@")[0]?.trim()) || "Founder B",
    founderAApproved,
    founderBApproved,
    advisorName,
    advisorLinked: Boolean(advisorUserId),
    advisorUserId,
    reportReady: Boolean(latestReportRun),
    workbookReady: Boolean(workbookResult.data || latestReportRun),
    reportType: latestReportRun?.payload?.reportType ?? null,
  };
}
