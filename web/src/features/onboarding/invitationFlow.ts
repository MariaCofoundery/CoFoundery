import { currentTeamForInvitation } from "@/features/teams/currentJourneyData";
import { getInvitationJoinDecision } from "@/features/reporting/actions";
import { logInviteFlowDebug } from "@/features/onboarding/inviteFlowDebug";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { CURRENT_WORKSTYLE_HREF } from "@/features/instruments/workstyle/current";

type InvitationJoinMode = "needs_questionnaires" | "choice_existing_or_update" | "report_ready";
export type InvitationContinueLabelKey =
  | "report"
  | "completion"
  | "base"
  | "values"
  /** Die neuen Bögen — für Einladungen von Menschen ohne die bisherige Fassung. */
  | "align";

export type InvitationContinueResolution =
  | {
      ok: true;
      mode: InvitationJoinMode;
      invitationId: string;
      labelKey: InvitationContinueLabelKey;
      label: string;
      resolvedHref: string;
      entryHref: string;
    }
  | {
      ok: false;
      invitationId: string;
      reason: string;
      detail?: string;
      fallbackHref: string;
    };

export function buildInvitationDashboardHref(invitationId: string) {
  return `/dashboard?invitationId=${encodeURIComponent(invitationId)}`;
}

/**
 * Der Weg in die neuen Bögen — mit der Einladung im Gepäck.
 *
 * Die Kennung kommt mit, damit auf der anderen Seite steht, warum man dort
 * ist: „Du bist über die Einladung von … hier." Ohne sie landet jemand in
 * einem Fragebogen, den er nicht gesucht hat.
 */
function buildInvitationAlignHref(invitationId: string) {
  return `${CURRENT_WORKSTYLE_HREF}&invitationId=${encodeURIComponent(invitationId)}`;
}

export function buildInvitationStartHref(invitationId: string) {
  return `/join/start?invitationId=${encodeURIComponent(invitationId)}`;
}

export async function resolveInvitationContinueTarget(
  invitationId: string
): Promise<InvitationContinueResolution> {
  const normalizedInvitationId = invitationId.trim();
  const fallbackHref = buildInvitationDashboardHref(normalizedInvitationId);
  logInviteFlowDebug("invitationFlow:resolve_start", {
    invitationId: normalizedInvitationId,
    fallbackHref,
  });

  if (!normalizedInvitationId) {
    return {
      ok: false,
      invitationId: normalizedInvitationId,
      reason: "invitation_not_found",
      fallbackHref,
    };
  }

  const client = await createClient();
  const { data: { user } } = await getRequestUser();
  const teamId = user ? await currentTeamForInvitation(client, user.id, normalizedInvitationId) : null;
  if (teamId) return { ok: true, invitationId: normalizedInvitationId, mode: "needs_questionnaires", labelKey: "align", label: "Euer Zusammenspiel", resolvedHref: `/teams/${teamId}/workstyle`, entryHref: buildInvitationStartHref(normalizedInvitationId) };
  const decision = await getInvitationJoinDecision(normalizedInvitationId);
  logInviteFlowDebug("invitationFlow:join_decision", {
    invitationId: normalizedInvitationId,
    decision,
  });
  if (!decision.ok) {
    return {
      ok: false,
      invitationId: normalizedInvitationId,
      reason: decision.reason,
      detail: decision.detail,
      fallbackHref,
    };
  }

  return { ok: true, invitationId: normalizedInvitationId, mode: decision.mode, labelKey: "align", label: "Wie du arbeitest", resolvedHref: buildInvitationAlignHref(normalizedInvitationId), entryHref: buildInvitationStartHref(normalizedInvitationId) };
}
