import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  buildInvitationDashboardHref,
  resolveInvitationContinueTarget,
  type InvitationContinueLabelKey,
} from "@/features/onboarding/invitationFlow";
import {
  inviteFlowDebugQueryEnabled,
  logInviteFlowDebug,
} from "@/features/onboarding/inviteFlowDebug";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { ProfileBasicsForm, type OnboardingPlan } from "@/features/profile/ProfileBasicsForm";

const INVITEE_PLANS: readonly OnboardingPlan[] = ["founder", "both"];
import { getPrimaryProfileRoleLabel, isCoreProfileComplete } from "@/features/profile/profileCompletion";
import { getProfileBasicsRow } from "@/features/profile/profileData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { button, CARD, chip } from "@/features/ui/design";
import { EntryFrame } from "@/features/ui/EntryFrame";

type WelcomeSearchParams = {
  invitationId?: string;
  token?: string;
  inviteToken?: string;
  debug?: string;
};

type InvitationRow = {
  id: string;
  status: string;
  invitee_user_id: string | null;
  invitee_email: string;
  team_context: string | null;
  inviter_display_name: string | null;
  inviter_email: string | null;
  expires_at: string;
  revoked_at: string | null;
  accepted_at: string | null;
};

function normalizeEmail(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function readToken(params: WelcomeSearchParams) {
  return (params.token ?? params.inviteToken ?? "").trim();
}

function readInvitationId(params: WelcomeSearchParams) {
  return (params.invitationId ?? "").trim();
}

type InviteT = Awaited<ReturnType<typeof getTranslations>>;

function isInvitationExpired(expiresAt: string | null | undefined) {
  if (!expiresAt) return false;
  const parsed = Date.parse(expiresAt);
  if (Number.isNaN(parsed)) return false;
  return parsed < Date.now();
}

function invitationContextMeta(teamContext: string | null | undefined, t: InviteT) {
  if (teamContext === "existing_team") {
    return {
      badge: t("context.existing.badge"),
      title: t("context.existing.title"),
      text: t("context.existing.text"),
    };
  }

  return {
    badge: t("context.preFounder.badge"),
    title: t("context.preFounder.title"),
    text: t("context.preFounder.text"),
  };
}

function renderErrorState(title: string, t: InviteT) {
  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <h1 className="text-title font-bold text-balance text-ink">{title}</h1>
      <p className="mt-3 text-body text-muted">{t("errors.loadFailed")}</p>
      <Link href="/dashboard" className={button("secondary", "md", "mt-7")}>
        {t("toDashboard")}
      </Link>
    </EntryFrame>
  );
}

function localizeNextStepLabel(labelKey: InvitationContinueLabelKey, t: InviteT) {
  return t(`nextLabels.${labelKey}`);
}

export default async function JoinWelcomePage({
  searchParams,
}: {
  searchParams: Promise<WelcomeSearchParams>;
}) {
  const t = await getTranslations("invite.welcome");
  const params = await searchParams;
  const token = readToken(params);
  const invitationId = readInvitationId(params);
  const showDebug = inviteFlowDebugQueryEnabled(params.debug);

  const supabase = await createClient();
  const {
    data: { user },
  } = await getRequestUser();
  logInviteFlowDebug("join/welcome:request", {
    invitationId,
    tokenPresent: Boolean(token),
    userId: user?.id ?? null,
    href: invitationId ? `/join/welcome?invitationId=${invitationId}` : "/join/welcome",
  });

  if (!user) {
    if (token) {
      logInviteFlowDebug("join/welcome:redirect_prepare", {
        invitationId,
        tokenPresent: true,
      });
      redirect(`/join/prepare?token=${encodeURIComponent(token)}`);
    }
    const next = invitationId
      ? `/join/welcome?invitationId=${encodeURIComponent(invitationId)}`
      : "/join/welcome";
    logInviteFlowDebug("join/welcome:redirect_login", {
      invitationId,
      next,
    });
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  // Phase 12C.0: Diese Seite nimmt nichts mehr an. Ein Token in der Adresse
  // fuehrt in den Beitrittsdialog (/join), wo die ausdrueckliche Wahl faellt -
  // ein Seitenaufruf allein darf keine Mitgliedschaft erzeugen.
  if (token) {
    redirect(`/join?token=${encodeURIComponent(token)}`);
  }

  if (!invitationId) {
    return renderErrorState(t("errors.notFound"), t);
  }

  const { data: invitationData, error: invitationError } = await supabase
    .from("invitations")
    .select(
      "id, status, invitee_user_id, invitee_email, team_context, inviter_display_name, inviter_email, expires_at, revoked_at, accepted_at"
    )
    .eq("id", invitationId)
    .maybeSingle();

  if (invitationError || !invitationData) {
    return renderErrorState(t("errors.notFound"), t);
  }

  const invitation = invitationData as InvitationRow;
  logInviteFlowDebug("join/welcome:invitation_snapshot", {
    invitationId,
    userId: user.id,
    invitation,
  });
  const userEmail = normalizeEmail(user.email);
  const isInvitee =
    invitation.invitee_user_id === user.id ||
    (userEmail.length > 0 && normalizeEmail(invitation.invitee_email) === userEmail);

  if (!isInvitee) {
    return renderErrorState(t("errors.unavailable"), t);
  }

  if (invitation.revoked_at || invitation.status === "revoked") {
    return renderErrorState(t("errors.revoked"), t);
  }

  if (invitation.status !== "accepted" && isInvitationExpired(invitation.expires_at)) {
    return renderErrorState(t("errors.expired"), t);
  }

  const profile = await getProfileBasicsRow(supabase, user.id).catch(() => null);
  const hasProfileBasics = isCoreProfileComplete(profile);

  const inviterName =
    invitation.inviter_display_name?.trim() || invitation.inviter_email?.trim() || "Co-Founder";
  const contextMeta = invitationContextMeta(invitation.team_context, t);

  const nextStep = await resolveInvitationContinueTarget(invitationId);
  logInviteFlowDebug("join/welcome:next_step", {
    invitationId,
    userId: user.id,
    nextStep,
  });
  if (!nextStep.ok) {
    return renderErrorState(t("errors.unavailable"), t);
  }
  const primaryHref = nextStep.resolvedHref;
  const primaryLabel = localizeNextStepLabel(nextStep.labelKey, t);
  const dashboardHref = buildInvitationDashboardHref(invitationId);

  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <header>
        <h1 className="text-title font-bold text-balance text-ink">{t("title")}</h1>
        <p className="mt-3 text-lead text-ink-soft">{t("invitedBy", { name: inviterName })}</p>
        <p className="mt-3 text-body text-muted">
          <span className={`${chip("glow")} mr-2 align-middle`}>{contextMeta.badge}</span>
          {contextMeta.text}
        </p>
      </header>
      <section className="mt-7 border-t border-line pt-7">
        <div>
          {showDebug ? (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <p className="font-semibold">Invite Flow Debug</p>
              <dl className="mt-2 grid gap-1">
                <div className="flex gap-2">
                  <dt className="font-medium">Invitation</dt>
                  <dd>{invitationId}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-medium">Status</dt>
                  <dd>{invitation.status}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-medium">Invitee</dt>
                  <dd>{invitation.invitee_user_id ?? "null"}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-medium">Accepted</dt>
                  <dd>{invitation.accepted_at ?? "null"}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-medium">Relationship</dt>
                  <dd>n/a</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-medium">User</dt>
                  <dd>{user.id}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-medium">Next</dt>
                  <dd>{primaryHref}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-medium">Mode</dt>
                  <dd>{nextStep.mode}</dd>
                </div>
              </dl>
            </div>
          ) : null}
          {hasProfileBasics ? (
            <section className={CARD}>
              <h2 className="text-small font-semibold text-ink">{t("profileBasicsTitle")}</h2>
              <dl className="mt-3 divide-y divide-line text-small text-ink-soft">
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">{t("profile.name")}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-ink">{profile?.display_name}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">{t("profile.role")}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-ink">{getPrimaryProfileRoleLabel(profile)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">{t("profile.focus")}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-ink">{profile?.focus_skill}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">{t("profile.intention")}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-ink">{profile?.intention}</dd>
                </div>
              </dl>
            </section>
          ) : (
            <ProfileBasicsForm
              mode="onboarding"
              initialValues={{
                display_name: profile?.display_name ?? null,
                focus_skill: profile?.focus_skill ?? null,
                intention: profile?.intention ?? null,
                roles: profile?.roles ?? null,
                avatar_id: profile?.avatar_id ?? null,
              }}
              submitLabel={primaryLabel}
              onSuccessRedirectTo={primaryHref}
              variant="accent"
              // Eingeladen in ein Founder-Team: nur Plaene mit Founder-Rolle,
              // sonst fuehrt kein Weg mehr ins eigene Team (Beta-Gate).
              plans={INVITEE_PLANS}
            />
          )}
        </div>

        <div className="mt-7 grid gap-3 sm:flex sm:flex-wrap">
          {hasProfileBasics ? (
            <Link href={primaryHref} className={button("primary")}>
              {primaryLabel}
            </Link>
          ) : null}
          <Link href={dashboardHref} className={button(hasProfileBasics ? "secondary" : "quiet")}>
            {t("later")}
          </Link>
        </div>
      </section>
    </EntryFrame>
  );
}
