import { ConnectParticipationSection } from "@/features/connect/ConnectParticipationSection";
import { AdminModerationLink } from "@/features/moderation/AdminModerationLink";
import { getOwnOutlivableContent } from "@/features/connect/connectProblemData";
import { PersonAccessSection } from "@/features/advisor/PersonAccessSection";
import { getPersonAccessRequesters } from "@/features/advisor/personAccessData";
import { TeamReviewSection } from "@/features/advisor/TeamReviewSection";
import { getMyTeamReviewRequests } from "@/features/advisor/teamReviewData";
import { redirect } from "next/navigation";
import { AppIcon, type IconName } from "@/features/ui/Icons";
import { getTranslations } from "next-intl/server";
import { canAccessAccountSettings } from "@/features/account/accountAccess";
import { AccountAccessSection } from "@/features/account/AccountAccessSection";
import { isAccountStatus } from "@/features/account/accountStatus";
import {
  AccountDataSection,
  AccountPreferencesSection,
} from "@/features/account/AccountPreferencesSection";
import {
  isNotificationEmailOptIn,
  isNotificationKind,
  type NotificationEmailOptIn,
  type NotificationKind,
} from "@/features/account/notificationKinds";
import { AiAvailabilitySection } from "@/features/ai/AiAvailabilitySection";
import { getAiAvailability, getOwnPendingAiJobCount } from "@/features/ai/aiAvailability";
import { ResearchConsentSettings } from "@/features/research/ResearchConsentSettings";
import { getResearchConsentState } from "@/features/research/consent";
import { normalizeLocale, type AppLocale } from "@/i18n/config";
import { ACCOUNT_CARD, ACCOUNT_SECONDARY, AccountHead } from "@/features/account/accountUi";
import { DeleteAccountSection } from "@/features/account/DeleteAccountSection";
import { getDashboardRoleViews } from "@/features/dashboard/dashboardRoleData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { NewsletterAsk } from "@/features/newsletter/NewsletterAsk";
import { getNewsletterState } from "@/features/newsletter/newsletterData";
import { QuietHoursSection, getMyQuietHours } from "@/features/notifications/QuietHoursSection";
import { DeliveryRhythmSection, getMyDeliveryRhythm } from "@/features/notifications/DeliveryRhythmSection";
import { getPresentationLocale } from "@/i18n/presentationLocale";
import { InviteLinkPanel } from "@/features/personalInvite/InviteLinkPanel";
import { getMyInviteLink, getMySignupSource } from "@/features/personalInvite/inviteLinkData";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; connectError?: string; quiet?: string; delivery?: string; newsletter?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getRequestUser();

  if (!user) redirect("/login?next=/account");

  const phoneT = await getTranslations("profile.welcomeLetter.phone");
  const newsletterT = await getTranslations("dashboard");
  const [
    params,
    roleViews,
    membershipResult,
    t,
    personAccessRequesters,
    teamReviewRequests,
    preferences,
    optedOutRows,
    emailOptInRows,
    researchConsentState,
    pendingInvitations,
    aiAvailable,
    pendingAiJobs,
  ] = await Promise.all([
    searchParams,
    getDashboardRoleViews(user.id).catch(() => ({ hasFounder: false, hasAdvisor: false, roles: [] })),
    supabase.rpc("has_network_account"),
    getTranslations("dashboard"),
    getPersonAccessRequesters(supabase),
    getMyTeamReviewRequests(supabase),
    Promise.resolve(
      supabase.from("person_core").select("locale").eq("user_id", user.id).maybeSingle()
    )
      .then(({ data }) => data)
      .catch(() => null),
    Promise.resolve(supabase.from("notification_opt_outs").select("kind").eq("user_id", user.id))
      .then(({ data }) => data ?? [])
      .catch((): { kind: string }[] => []),
    // Und die Zustimmungen. Eigene Tabelle, weil hier die ABWESENHEIT einer
    // Zeile "nein" heisst - oben heisst sie "ja".
    Promise.resolve(supabase.from("notification_opt_ins").select("kind").eq("user_id", user.id))
      .then(({ data }) => data ?? [])
      .catch((): { kind: string }[] => []),
    getResearchConsentState(supabase, user.id).catch(() => "unknown" as const),
    // Offene Einladungen an die AKTUELLE Adresse. Die Policy auf invitations
    // (invitations_select_invitee) ordnet ueber die Mailadresse zu - nach einem
    // Wechsel greift sie nicht mehr. Die Zeilen sind durch genau diese Policy
    // sichtbar, es braucht also keinen privilegierten Zugriff. (Bis 03.11.2026
    // stand hier die seit Februar geloeschte Tabelle participants: immer 0.)
    Promise.resolve(
      supabase
        .from("invitations")
        .select("id", { count: "exact", head: true })
        .is("invitee_user_id", null)
        .is("accepted_at", null)
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        // Ausdruecklich, obwohl die Policy dasselbe tut: Eine Abfrage, deren
        // Ergebnis sich erst aus der Zeilensicherheit ergibt, liest sich beim
        // naechsten Mal wie ein Fehler. invitee_email ist per Constraint klein und getrimmt.
        .eq("invitee_email", (user.email ?? "").trim().toLowerCase())
    )
      .then(({ count }) => count ?? 0)
      .catch(() => 0),
    getAiAvailability(supabase).catch(() => false),
    getOwnPendingAiJobCount(supabase).catch(() => 0),
  ]);
  // Nur bekannte Schluessel an t() geben - ein manipulierter Parameter wuerde
  // sonst als roher Schluesselpfad auf der Seite landen.
  const status = isAccountStatus(params.status) ? params.status : null;
  const quietT = await getTranslations("notices.quiet");
  const hasConnectAccount = membershipResult.data === true;
  const accountLocale: AppLocale | null = preferences?.locale ? normalizeLocale(preferences.locale) : null;
  const optedOut = (optedOutRows as { kind: string }[])
    .map((row) => row.kind)
    .filter(isNotificationKind) as NotificationKind[];
  const emailOptIns = (emailOptInRows as { kind: string }[])
    .map((row) => row.kind)
    .filter(isNotificationEmailOptIn) as NotificationEmailOptIn[];
  // Was eine Loeschung ueberdauern koennte. Ohne Connect-Konto gibt es das
  // nicht, dann wird auch nicht danach gefragt.
  const outlivable = hasConnectAccount
    ? await getOwnOutlivableContent(supabase, user.id).catch(() => null)
    : null;

  if (!canAccessAccountSettings({ ...roleViews, hasConnect: hasConnectAccount })) redirect("/start");

  // Einladungslink (Etappe 1): nur mit Link; im laufenden Programm gibt es weder Abschnitt noch Menuepunkt.
  const [inviteLink, signupSource] = await Promise.all([getMyInviteLink(supabase), getMySignupSource(supabase)]);
  const inviteT = await getTranslations("invite.personal.link");
  const showInviteSection = inviteLink.state === "ok";

  const navItems: { id: string; label: string; icon: IconName; danger?: boolean }[] = [
    { id: "anmeldung", label: t("account.access.title"), icon: "person" },
    { id: "sprache", label: t("account.locale.title"), icon: "globe" },
    { id: "post", label: t("account.notifications.title"), icon: "bell" },
    { id: "feierabend", label: quietT("title"), icon: "clock" },
    ...(showInviteSection ? [{ id: "einladen", label: inviteT("title"), icon: "link" as const }] : []),
    ...(hasConnectAccount ? [{ id: "connect", label: t("account.nav.connect"), icon: "link" as const }] : []),
    { id: "daten", label: t("account.data.title"), icon: "download" },
    { id: "handy", label: phoneT("navLabel"), icon: "phone" },
    { id: "hilfe", label: t("account.help.nav"), icon: "chat" },
    { id: "loeschen", label: t("account.nav.delete"), icon: "warn", danger: true },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10 md:px-8">
      <h1 className="mt-1.5 text-[34px] font-semibold leading-[1.2] tracking-tight text-ink">{t("utilities.account")}</h1>
      <p className="mt-1.5 max-w-xl text-base leading-7 text-muted">{t("account.sharedText")}</p>
      {/* Die Beta-Phase steht hier, wo man seine Einstellungen liest: Funktionen koennen sich aendern. */}
      <p className="mt-4 inline-flex max-w-xl items-start gap-2 rounded-card bg-[#fdecc8] px-4 py-2.5 text-small leading-6 text-[#7a4300]" role="note">{t("account.betaNote")}</p>

      <div className="mt-7 grid items-start gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* Die Navigation springt zu den Abschnitten - sie ist eine Liste von Ankern, keine Statusanzeige. */}
        <nav aria-label={t("utilities.account")} className="sticky top-5 hidden flex-col gap-1 lg:flex">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`flex min-h-11 items-center gap-2.5 rounded-control px-3.5 text-body font-semibold transition-colors hover:bg-[#f5f2fe] ${item.danger ? "text-[#a3195b]" : "text-ink-soft"}`}
            >
              <AppIcon name={item.icon} className="h-[18px] w-[18px]" />
              {item.label}
            </a>
          ))}
        </nav>

        <div className="min-w-0 [&>section:first-child]:mt-0">
          <AccountAccessSection
            email={user.email ?? null}
            pendingInvitations={pendingInvitations}
            status={status}
          />
          <AccountPreferencesSection
            locale={accountLocale}
            optedOut={optedOut}
            emailOptIns={emailOptIns}
            showSuggestionTest={hasConnectAccount}
            showAdvisorKinds={roleViews.hasAdvisor}
            status={status}
          />

          {/* Der Newsletter "Aus dem Netzwerk": eigene Zustimmung, nie vorangekreuzt, mit Bestaetigung per Mail. */}
          <div className={`${ACCOUNT_CARD} mt-5`} id="newsletter">
            {["asked", "stopped", "error"].includes(params.newsletter ?? "") ? <p role="status" className={`mb-3 rounded-card p-3 text-small ${params.newsletter === "error" ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>{newsletterT(`newsletter.${params.newsletter}`)}</p> : null}
            <NewsletterAsk state={await getNewsletterState(supabase, user.id)} source="settings" returnTo="/account" t={newsletterT} tone="plain" />
          </div>

          {/* Rhythmus (20270510120000): direkt unter den Benachrichtigungen, dort entscheidet man, was kommt - hier, wie. */}
          <DeliveryRhythmSection rhythm={await getMyDeliveryRhythm(supabase)} status={params.delivery ?? null} />

          {/* Feierabend (20270317120000): direkt nach den Benachrichtigungen, dort sucht man ihn. */}
          <QuietHoursSection quiet={await getMyQuietHours(supabase)} status={params.quiet ?? null} locale={getPresentationLocale(accountLocale ?? "de")} />

          {showInviteSection ? (
            <section id="einladen" className={`${ACCOUNT_CARD} mt-5`}>
              <AccountHead icon="link" tone="violet" title={inviteT("title")} text={inviteT("text")} />
              <div className="mt-4">
                <InviteLinkPanel link={inviteLink} />
              </div>
              {signupSource.source === "invite" ? (
                <p className="mt-4 text-small text-muted">
                  {signupSource.inviterName ? inviteT("invitedBy", { name: signupSource.inviterName }) : inviteT("invitedBySomeone")}
                </p>
              ) : null}
            </section>
          ) : null}

          <ConnectParticipationSection error={params.connectError === "1"} />
          <AccountDataSection>
            <ResearchConsentSettings initialState={researchConsentState} />
            {/* Wo gerechnet wird, gehoert zu "deine Daten" - nicht in eine
                technische Ecke. */}
            <AiAvailabilitySection available={aiAvailable} pendingJobs={pendingAiJobs} />
          </AccountDataSection>

          {/* WER DICH BEGLEITET, neu am 23.09.2026. Ohne diese Stelle gibt es
              keine Einwilligung, nur eine Unterschrift: Wer nicht sehen kann, wer
              Zugang hat und wofuer, hat nicht zugestimmt, sondern einmal
              geklickt. */}
          <PersonAccessSection requesters={personAccessRequesters} />

          {/* EINE ANDERE FRAGE ALS DIE NACH DEM EIGENEN PROFIL, deshalb ein
              eigener Abschnitt: Hier entsteht eine Aussage ueber das Verhaeltnis
              zwischen Menschen, die es vorher nicht gab. */}
          <TeamReviewSection requests={teamReviewRequests} />

          <section id="handy" className={`${ACCOUNT_CARD} mt-5 flex flex-wrap items-center gap-4`}>
            <div className="min-w-0 flex-[1_1_300px]">
              <AccountHead icon="phone" tone="violet" title={phoneT("title")} text={phoneT("text")} />
            </div>
            <a href="/made2found-aufs-handy.pdf" target="_blank" rel="noopener" className={ACCOUNT_SECONDARY}>
              {phoneT("link")}
            </a>
          </section>

          {/* Stand bis 04.11.2026 nur eingeklappt auf der Startseite. */}
          <section id="hilfe" className={`${ACCOUNT_CARD} mt-5 flex flex-wrap items-center gap-4`}>
            <div className="min-w-0 flex-[1_1_300px]">
              <AccountHead icon="chat" tone="teal" title={t("account.help.title")} text={t("account.help.text")} />
            </div>
            <a href={`mailto:hello@cofoundery.de?subject=${encodeURIComponent(t("account.help.subject"))}`} className={ACCOUNT_SECONDARY}>
              {t("actions.contactSupport")}
            </a>
          </section>

          <section id="loeschen" className={`${ACCOUNT_CARD} mt-5 !border-[#f3c9dd] !bg-[#fffafc]`}>
            <DeleteAccountSection
              outlivable={
                outlivable ?? {
                  problems: 0,
                  approaches: 0,
                  problemsPreferKeeping: false,
                  approachesPreferKeeping: false,
                }
              }
            />
          </section>
          <AdminModerationLink />
        </div>
      </div>
    </main>
  );
}
