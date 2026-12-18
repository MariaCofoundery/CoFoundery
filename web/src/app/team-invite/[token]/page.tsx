import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildInvitationStartHref } from "@/features/onboarding/invitationFlow";
import {
  claimAdvisorTeamInviteFounderAction,
  recoverAdvisorTeamInviteFounderAction,
} from "@/features/dashboard/advisorTeamInviteActions";
import { needsAdvisorTeamInviteRecovery } from "@/features/dashboard/advisorTeamInviteRecovery";
import {
  fallbackLabelFromEmail,
  getAdvisorTeamInviteByToken,
  normalizeEmail,
  normalizeTeamName,
} from "@/features/dashboard/advisorTeamInviteData";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { getRequestUser } from "@/lib/supabase/server";
import { button, chip, notice } from "@/features/ui/design";
import { EntryFrame } from "@/features/ui/EntryFrame";

const PRIMARY_CTA_CLASS = button("primary", "md", "w-full");
const SECONDARY_CTA_CLASS = button("secondary", "md");

type TeamInviteT = Awaited<ReturnType<typeof getTranslations>>;

function statusCopy(error: string | undefined, t: TeamInviteT) {
  if (error === "email_mismatch") {
    return t("statusErrors.emailMismatch");
  }
  if (error === "already_claimed") {
    return t("statusErrors.alreadyClaimed");
  }
  if (error === "activation_failed") {
    return t("statusErrors.activationFailed");
  }
  if (error === "invalid_token") {
    return t("statusErrors.invalidToken");
  }
  if (error === "email_not_verified") {
    return t("statusErrors.emailNotVerified");
  }
  if (error === "recovery_failed") {
    return t("statusErrors.recoveryFailed");
  }
  return null;
}

export default async function AdvisorTeamInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const t = await getTranslations("invite.teamInvite");
  const { token } = await params;
  const resolvedSearchParams = await searchParams;
  // Phase 12C.1B: Der Seitenaufruf liest nur. Hier stand eine Finalisierung mit
  // dem Service-Role-Client - ein GET (auch Prefetch, Link-Vorschau, Crawler)
  // nahm die Einladung an und verknuepfte den Advisor. Finalisiert wird jetzt
  // ausschliesslich im zweiten ausdruecklichen Slot-Klick
  // (claimAdvisorTeamInviteFounder -> finalizeAdvisorTeamInviteCompletely).
  const invite = await getAdvisorTeamInviteByToken(token);

  if (invite.status !== "ready") {
    // Phase 12C.1C: "Zur Anmeldung" nur fuer Abgemeldete - Angemeldete
    // bekamen denselben Knopf und landeten im Kreis.
    const {
      data: { user: viewer },
    } = await getRequestUser();
    return (
      <EntryFrame corner={<PublicLanguageSwitcher />}>
        <section>
          <h1 className="text-title font-bold text-balance text-ink">{t("notFoundTitle")}</h1>
          <p className="mt-3 text-body text-muted">{t("notFoundText")}</p>
          <div className="mt-7">
            {viewer ? (
              <Link href="/dashboard" className={SECONDARY_CTA_CLASS}>
                {t("toDashboard")}
              </Link>
            ) : (
              <Link href="/login" className={SECONDARY_CTA_CLASS}>
                {t("toLogin")}
              </Link>
            )}
          </div>
        </section>
      </EntryFrame>
    );
  }

  const { row, founderSlot, slotEmail } = invite;
  const {
    data: { user },
  } = await getRequestUser();

  const loginHref = `/login?next=${encodeURIComponent(`/team-invite/${token}`)}`;
  const teamName = normalizeTeamName(row.team_name);
  const counterpartLabel =
    founderSlot === "founderA"
      ? fallbackLabelFromEmail(row.founder_b_email)
      : fallbackLabelFromEmail(row.founder_a_email);
  const founderALinked = Boolean(row.founder_a_claimed_at);
  const founderBLinked = Boolean(row.founder_b_claimed_at);
  const currentUserMatchesInvite = normalizeEmail(user?.email) === normalizeEmail(slotEmail);
  const slotAlreadyClaimed =
    founderSlot === "founderA"
      ? row.founder_a_user_id === user?.id
      : row.founder_b_user_id === user?.id;
  const slotNeedsActivation =
    Boolean(user?.id) &&
    currentUserMatchesInvite &&
    !slotAlreadyClaimed &&
    (founderSlot === "founderA" ? !row.founder_a_user_id : !row.founder_b_user_id);
  const invitationReadyForCurrentSlot = Boolean(row.invitation_id) && slotAlreadyClaimed;
  // Phase 10: Weiter ueber /join/start in den aktuellen Weg (Workstyle v0.4
  // bzw. Teamreport) - nicht mehr in den frueheren Basis-Fragebogen.
  const questionnaireHref = row.invitation_id
    ? buildInvitationStartHref(row.invitation_id)
    : null;
  const errorMessage = statusCopy(resolvedSearchParams.error, t);

  // Phase 12C.1C: Ist ein Abschluss nach dem eigenen Slot-Klick gescheitert,
  // bietet die Seite den Wiederholungsweg an - statt sofort weiterzuleiten und
  // den Abschluss nie wieder anzustossen. Nur lesen; geschrieben wird erst im
  // ausdruecklichen Klick (recoverAction).
  const needsRecovery = needsAdvisorTeamInviteRecovery(row, founderSlot, {
    userId: user?.id,
    email: user?.email,
  });

  if (!needsRecovery && invitationReadyForCurrentSlot && questionnaireHref) {
    redirect(questionnaireHref);
  }



  async function claimAction() {
    "use server";

    const result = await claimAdvisorTeamInviteFounderAction({ token });
    if (!result.ok) {
      redirect(`/team-invite/${encodeURIComponent(token)}?error=${encodeURIComponent(result.reason)}`);
    }

    redirect(buildInvitationStartHref(result.invitationId));
  }

  async function recoverAction() {
    "use server";

    const result = await recoverAdvisorTeamInviteFounderAction({ token });
    if (!result.ok) {
      redirect(`/team-invite/${encodeURIComponent(token)}?error=recovery_failed`);
    }

    redirect(buildInvitationStartHref(result.invitationId));
  }

  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <section>
        <div>
          <div>
            <h1 className="text-title font-bold text-balance text-ink">{t("title")}</h1>
            <p className="mt-3 text-body text-ink-soft">
              {row.advisor_name?.trim()
                ? t("invitedByAdvisor", { advisorName: row.advisor_name.trim() })
                : t("invitedGeneric")}
            </p>
            <p className="mt-2 text-body text-muted">{t("intro", { counterpart: counterpartLabel })}</p>
            {teamName ? <p className={`${chip("action")} mt-4`}>{t("teamProject", { teamName })}</p> : null}
          </div>

          <div className="mt-7 border-t border-line pt-5">
            <h2 className="text-small font-semibold text-ink">{t("currentStatus")}</h2>
            <dl className="mt-2 divide-y divide-line text-body">
              <StatusRow
                label={t("founderA")}
                value={founderALinked ? t("started") : t("open")}
              />
              <StatusRow
                label={t("founderB")}
                value={founderBLinked ? t("started") : t("open")}
              />
              <StatusRow
                label={t("yourSlot")}
                value={slotEmail}
              />
            </dl>
          </div>
        </div>

        <div className="mt-7 border-t border-line pt-7">
          {errorMessage ? <p role="alert" className={`mb-5 ${notice("alert")}`}>{errorMessage}</p> : null}

          {!user ? (
            <>
              <h2 className="text-heading font-semibold text-ink">{t("signInTitle")}</h2>
              <p className="mt-2 text-body text-muted">
                {t("signInText", { email: slotEmail })}
              </p>
              <div className="mt-6">
                <Link href={loginHref} className={PRIMARY_CTA_CLASS}>
                  {t("signInCta")}
                </Link>
              </div>
            </>
          ) : !currentUserMatchesInvite ? (
            <>
              <h2 className="text-heading font-semibold text-ink">{t("wrongEmailTitle")}</h2>
              <p className="mt-2 text-body text-muted">
                {t("wrongEmailText", { slotEmail, currentEmail: user.email ?? "" })}
              </p>
            </>
          ) : needsRecovery ? (
            <>
              <h2 className="text-heading font-semibold text-ink">{t("recoveryTitle")}</h2>
              <p className="mt-2 text-body text-muted">{t("recoveryText")}</p>
              <form action={recoverAction} className="mt-6">
                <button type="submit" className={PRIMARY_CTA_CLASS}>
                  {t("recoveryCta")}
                </button>
              </form>
            </>
          ) : slotNeedsActivation ? (
            <>
              <h2 className="text-heading font-semibold text-ink">{t("activateTitle")}</h2>
              <p className="mt-2 text-body text-muted">
                {t("activateText", { email: slotEmail })}
              </p>
              <form action={claimAction} className="mt-6">
                <button type="submit" className={PRIMARY_CTA_CLASS}>
                  {t("activateCta")}
                </button>
              </form>
            </>
          ) : (
            <>
              <h2 className="text-heading font-semibold text-ink">{t("waitingTitle")}</h2>
              <p className="mt-2 text-body text-muted">
                {t("waitingText", { counterpart: counterpartLabel })}
              </p>
            </>
          )}
        </div>
      </section>
    </EntryFrame>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-ink">{value}</dd>
    </div>
  );
}
