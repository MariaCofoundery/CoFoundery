import { currentTeamForInvitation } from "@/features/teams/currentJourneyData";
import { logInviteFlowDebug } from "@/features/onboarding/inviteFlowDebug";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { CURRENT_WORKSTYLE_HREF } from "@/features/instruments/workstyle/current";

/** Weiter geht es immer in die Arbeitsweise - im Team, wenn es eins gibt, sonst allein. */
export type InvitationContinueLabelKey = "align";

export type InvitationContinueResolution =
  | {
      ok: true;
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
export function buildInvitationAlignHref(invitationId: string) {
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
  if (teamId) return { ok: true, invitationId: normalizedInvitationId, labelKey: "align", label: "Euer Zusammenspiel", resolvedHref: `/teams/${teamId}/workstyle`, entryHref: buildInvitationStartHref(normalizedInvitationId) };
  // Ohne Team (noch nicht angenommen, verlassen, Platz voll): Die Datenbank sagt, wie es um die Einladung steht. Bis
  // 28.12.2026 entschied hier das alte v1-Modell mit Boegen und Berichtslaeufen - und schrieb dabei sogar in die Datenbank.
  if (!user) return { ok: false, invitationId: normalizedInvitationId, reason: "not_authenticated", fallbackHref };
  const { data: state, error } = await client.rpc("get_invitation_decision_state", { p_invitation_id: normalizedInvitationId });
  logInviteFlowDebug("invitationFlow:decision_state", { invitationId: normalizedInvitationId, state, error: error?.message ?? null });
  if (state !== "accepted") {
    const reason = state === "expired" || state === "revoked" ? state : state === "pending" ? "not_accepted" : "invitation_not_found";
    return { ok: false, invitationId: normalizedInvitationId, reason, fallbackHref };
  }

  return { ok: true, invitationId: normalizedInvitationId, labelKey: "align", label: "Wie du arbeitest", resolvedHref: buildInvitationAlignHref(normalizedInvitationId), entryHref: buildInvitationStartHref(normalizedInvitationId) };
}
