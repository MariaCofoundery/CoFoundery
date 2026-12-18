import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  claimFounderAlignmentAdvisorAccess,
  getFounderAlignmentAdvisorInviteByToken,
} from "@/features/reporting/founderAlignmentWorkbookActions";
import { getProfileBasicsRow } from "@/features/profile/profileData";
import { ResearchPageTracker } from "@/features/research/ResearchPageTracker";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { button, CARD, chip, notice } from "@/features/ui/design";

const PRIMARY_CTA_CLASS = button("primary");
const SECONDARY_CTA_CLASS = button("secondary");

type AdvisorT = Awaited<ReturnType<typeof getTranslations>>;

function teamContextLabel(teamContext: "pre_founder" | "existing_team", t: AdvisorT) {
  return teamContext === "existing_team" ? t("teamContext.existingTeam") : t("teamContext.preFounder");
}

function statusChip(ready: boolean, readyLabel: string, pendingLabel: string) {
  return ready ? readyLabel : pendingLabel;
}

export default async function AdvisorInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token: rawToken } = await params;
  const resolvedSearchParams = await searchParams;
  const t = await getTranslations("advisor");
  const token = rawToken?.trim() ?? "";
  const invite = await getFounderAlignmentAdvisorInviteByToken(token);
  const actionError =
    resolvedSearchParams.error === "already_claimed"
      ? t("invite.errors.alreadyClaimed")
      : resolvedSearchParams.error === "email_mismatch" ||
          resolvedSearchParams.error === "not_authenticated"
        ? t("invite.errors.emailMismatch")
      : resolvedSearchParams.error === "invalid_token"
        ? t("invite.errors.invalidToken")
        : resolvedSearchParams.error === "update_failed"
          ? t("invite.errors.updateFailed")
          : null;

  if (invite.status !== "ready") {
    // Phase 12C.1C: "Zur Anmeldung" nur fuer Abgemeldete.
    const {
      data: { user: viewer },
    } = await getRequestUser();
    return (
      <main className="mx-auto min-h-screen w-full max-w-3xl px-5 py-12 sm:py-16">
        <section className={`${CARD} sm:p-8`}>
          <h1 className="text-title font-bold text-balance text-ink">{t("invite.notFoundTitle")}</h1>
          <p className="mt-3 max-w-2xl text-body text-muted">{t("invite.notFoundText")}</p>
          <div className="mt-7">
            {viewer ? (
              <Link href="/dashboard" className={SECONDARY_CTA_CLASS}>
                {t("invite.toStart")}
              </Link>
            ) : (
              <Link href="/login" className={SECONDARY_CTA_CLASS}>
                {t("invite.toLogin")}
              </Link>
            )}
          </div>
        </section>
      </main>
    );
  }

  const inviteData = invite;

  const {
    data: { user },
  } = await getRequestUser();

  const loginHref = `/advisor/invite/prepare?token=${encodeURIComponent(token)}`;
  const isLinkedToOtherUser = Boolean(
    user?.id && inviteData.advisorUserId && inviteData.advisorUserId !== user.id
  );
  const canClaim = Boolean(user?.id && !inviteData.advisorUserId);

  async function claimAction() {
    "use server";

    const supabase = await createClient();
    const {
      data: { user },
    } = await getRequestUser();

    if (!user) {
      redirect(loginHref);
    }

    const advisorProfile = await getProfileBasicsRow(supabase, user.id).catch(() => null);
    const profileName = advisorProfile?.display_name?.trim() ?? "";

    const result = await claimFounderAlignmentAdvisorAccess({
      invitationId: inviteData.invitationId,
      advisorToken: token,
      fallbackName: profileName || (user.email?.split("@")[0] ?? null),
      teamContext: inviteData.teamContext,
    });

    if (!result.ok) {
      redirect(`/advisor/invite/${encodeURIComponent(token)}?error=${encodeURIComponent(result.reason)}`);
    }

    redirect("/advisor/dashboard");
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-5 py-10 sm:py-14">
      <ResearchPageTracker
        eventName="advisor_invite_viewed"
        invitationId={inviteData.invitationId}
        teamContext={inviteData.teamContext}
        properties={{
          advisorLinked: inviteData.advisorLinked,
          reportReady: inviteData.reportReady,
          workbookReady: inviteData.workbookReady,
        }}
      />
      <section className={`${CARD} sm:p-8`}>
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-title font-bold text-balance text-ink md:text-display">
              {inviteData.founderAName} x {inviteData.founderBName}
            </h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={chip("action")}>{teamContextLabel(inviteData.teamContext, t)}</span>
              <span className={chip(inviteData.reportReady ? "ok" : "wait")}>
                {inviteData.reportReady ? t("invite.reportReady") : t("invite.reportPending")}
              </span>
            </div>
            <p className="mt-5 text-body text-ink-soft">{t("invite.intro")}</p>
            <p className="mt-2 text-body text-muted">{t("invite.roleText")}</p>
          </div>

          <div className="w-full max-w-sm lg:border-l lg:border-line lg:pl-6">
            <h2 className="text-small font-semibold text-ink">{t("invite.status")}</h2>
            <dl className="mt-2 divide-y divide-line text-body">
              <StatusRow
                label={t("invite.founderApprovals")}
                value={
                  inviteData.founderAApproved && inviteData.founderBApproved
                    ? t("invite.bothConfirmed")
                    : t("invite.notComplete")
                }
              />
              <StatusRow
                label={t("invite.baseAssessments")}
                value={statusChip(inviteData.reportReady, t("invite.assessable"), t("invite.inProgress"))}
              />
              <StatusRow
                label={t("invite.founderReport")}
                value={statusChip(inviteData.reportReady, t("invite.available"), t("invite.notReady"))}
              />
            </dl>
          </div>
        </div>

        <div className="mt-8 grid gap-8 border-t border-line pt-8 lg:grid-cols-[1.1fr_0.9fr]">
          <section>
            {actionError ? <p role="alert" className={`mb-5 ${notice("alert")}`}>{actionError}</p> : null}
            {isLinkedToOtherUser ? (
              <>
                <h2 className="text-heading font-semibold text-ink">
                  {t("invite.alreadyLinkedTitle")}
                </h2>
                <p className="mt-2 text-body text-muted">
                  {t("invite.alreadyLinkedText")}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/advisor/dashboard" className={SECONDARY_CTA_CLASS}>
                    {t("invite.toDashboard")}
                  </Link>
                </div>
              </>
            ) : !user ? (
              <>
                <h2 className="text-heading font-semibold text-ink">
                  {t("invite.linkProfileTitle")}
                </h2>
                <p className="mt-2 text-body text-muted">
                  {t("invite.linkProfileText")}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href={loginHref} className={PRIMARY_CTA_CLASS}>
                    {t("invite.loginAndLink")}
                  </Link>
                </div>
              </>
            ) : canClaim ? (
              <>
                <h2 className="text-heading font-semibold text-ink">
                  {t("invite.activateTitle")}
                </h2>
                <p className="mt-2 text-body text-muted">
                  {t("invite.activateText")}
                </p>
                <form action={claimAction} className="mt-6 flex flex-wrap gap-3">
                  <button type="submit" className={PRIMARY_CTA_CLASS}>
                    {t("invite.linkProfile")}
                  </button>
                </form>
              </>
            ) : (
              <>
                <h2 className="text-heading font-semibold text-ink">
                  {t("invite.activeTitle")}
                </h2>
                <p className="mt-2 text-body text-muted">
                  {t("invite.activeText")}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/advisor/dashboard" className={PRIMARY_CTA_CLASS}>
                    {t("invite.continueDashboard")}
                  </Link>
                </div>
              </>
            )}
          </section>

          <section className="lg:border-l lg:border-line lg:pl-6">
            <h2 className="text-small font-semibold text-ink">{t("invite.whatYouSee")}</h2>
            <ul className="mt-3 grid gap-3 text-body text-ink-soft">
              {(["snapshot", "workbook", "followUp"] as const).map((key) => (
                <li key={key} className="flex gap-3">
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-glow" />
                  {t(`invite.visibleItems.${key}`)}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-body text-muted">{t("invite.notVisible")}</p>
          </section>
        </div>
      </section>
    </main>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-ink">{value}</dd>
    </div>
  );
}
