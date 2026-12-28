import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { acceptPledgeAction, enableAdvisorRoleAction, requestAdmissionAction, withdrawAdmissionAction } from "@/features/experts/actions";
import { setExpertPauseAction } from "@/features/experts/profileActions";
import { ExpertAgreementCard } from "@/features/experts/ExpertAgreementCard";
import { getMyExpertRequests } from "@/features/experts/requestData";
import { getMyExpertProfile, type MyExpertProfile } from "@/features/experts/profileData";
import { EXPERT_PLEDGE_ITEMS } from "@/features/experts/pledge";
import { getMyAdvisorStanding, type AdvisorStanding } from "@/features/experts/standing";
import { TierPath } from "@/features/experts/TierPath";
import { EXPERT_TOPICS } from "@/features/experts/topics";
import { PushNotificationSection } from "@/features/notifications/PushNotificationSection";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Anbieten - "Dein Weg als Fachperson" (Etappe 2, Schritt 1; Bauplan vom 20.12.2026, Vorschau vom 21.12.2026).
 *
 * Der eigene Stand 1 angemeldet -> 2 aufgenommen -> 3 Fachperson, und was als Naechstes dran ist:
 *   Stufe 1: Kodex bestaetigen, Steckbrief schicken, warten (Gespraech), oder die Begruendung einer Absage lesen.
 *   Stufe 2/3: zuerst die Zusage zur Erreichbarkeit und das Handy (Willkommen), danach der Block Erreichbarkeit.
 * Ab Stufe 2 (Schritt 3): Profil und Pakete als zwei Karten mit eigenen Seiten, die Pause im Block Erreichbarkeit.
 * Anfragen, Erinnerung und automatische Pause kommen mit Schritt 4.
 *
 * Moment dieser Seite ist der Weg im Kopf: Der Balken im Logo-Verlauf fuellt sich einmal. Das ist der EIGENE Stand,
 * kein Vergleich mit anderen. Keine zweite Markenflaeche (der Kopf ist schon eine).
 *
 * Die Begruendung einer Entscheidung steht nur hier, nie in der Mail.
 */

/** Wie Vorschlaege zustande kommen (P2B Art. 5), in der Reihenfolge der Regel in suggest_experts. */
const RANKING_ITEMS = ["topic", "order", "skip", "office", "nothing"] as const;

const RESULT_TONE: Record<string, "ok" | "alert"> = {
  sent: "ok",
  withdrawn: "ok",
  pledged: "ok",
  roleOn: "ok",
  error: "alert",
  topics: "alert",
  length: "alert",
  link: "alert",
  agree: "alert",
  blocked: "alert",
  profileSaved: "ok",
  paused: "ok",
  resumed: "ok",
  pauseInvalid: "alert",
  restricted: "alert",
  agreementConfirmed: "ok",
  agreementError: "alert",
  notAdmitted: "alert",
};

function berlinDate(value: string | null, locale: string) {
  if (!value) return "";
  // Ein reines Datum (Wartezeit) gilt als Kalendertag; Mittag verhindert, dass es beim Umrechnen auf den Vortag rutscht.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(date);
}

type Phase = "unavailable" | "founderOnly" | "role" | "kodex" | "form" | "open" | "later" | "wait" | "closed" | "welcome" | "admitted" | "expert";

function phaseOf(standing: AdvisorStanding | null): Phase {
  if (!standing) return "unavailable";
  if (standing.tier >= 2) return !standing.pledgeOk ? "welcome" : standing.tier === 3 ? "expert" : "admitted";
  switch (standing.blocker) {
    case "founder_only":
      return "founderOnly";
    case "not_advisor":
      // Ohne Advisor-Rolle (z. B. im Einstieg nur "Gruenden" gewaehlt): die Rolle hier einschalten koennen, statt still umzuleiten.
      return "role";
    case "kodex":
      return "kodex";
    case "open":
      return standing.admission?.status === "later" ? "later" : "open";
    case "wait":
      return "wait";
    case "closed":
      return "closed";
    default:
      return "form";
  }
}

export default async function AdvisorOfferPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/anbieten"));

  const client = await createClient();
  const [standing, expert, requests, t, locale, query] = await Promise.all([
    getMyAdvisorStanding(client),
    getMyExpertProfile(client),
    getMyExpertRequests(client),
    getTranslations("advisor.offer"),
    getLocale(),
    searchParams,
  ]);
  const phase = phaseOf(standing);
  const admission = standing?.admission ?? null;
  const result = query.ergebnis && RESULT_TONE[query.ergebnis] ? query.ergebnis : null;
  const lead =
    phase === "wait"
      ? t("lead.wait", { date: berlinDate(admission?.retryAfter ?? null, locale) })
      : t(`lead.${phase}`);
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null;
  // Die Zeilen von Maria: bei einer Aufnahme ein freundlicher Satz (freiwillig), bei einer Absage die Begruendung (Pflicht).
  const decisionMessage = admission?.message && admission.status !== "open" && admission.status !== "later" ? admission.message : null;

  const phoneSetup = (
    <div className="grid gap-3">
      <p className="text-small text-ink-soft">{t("reach.iphone")}</p>
      <p className="text-small text-ink-soft">{t("reach.android")}</p>
      <p className="text-small text-muted">{t("reach.then")}</p>
      <PushNotificationSection vapidPublicKey={vapidPublicKey} />
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <AdvisorPageHeader title={t("title")} text={lead}>
        {standing && phase !== "role" ? <TierPath standing={standing} locale={locale} /> : null}
      </AdvisorPageHeader>

      {result ? (
        <p role={RESULT_TONE[result] === "alert" ? "alert" : "status"} className={`mt-5 ${notice(RESULT_TONE[result])}`}>
          {t(`result.${result}`)}
        </p>
      ) : null}

      {phase === "role" ? (
        <section aria-labelledby="role-title" className={`mt-6 ${CARD}`}>
          <h2 id="role-title" className="text-heading font-semibold text-ink">
            {t("role.title")}
          </h2>
          <p className="mt-2 text-body text-ink-soft">{t("role.text")}</p>
          <form action={enableAdvisorRoleAction} className="mt-5">
            <button type="submit" className={button("primary")}>
              {t("role.cta")}
            </button>
          </form>
        </section>
      ) : null}

      {phase === "kodex" ? (
        <div className="mt-6">
          <Link href="/kodex" className={button("primary")}>
            {t("kodexCta")}
          </Link>
        </div>
      ) : null}

      {phase === "form" ? (
        <section aria-labelledby="steckbrief-title" className={`mt-6 ${CARD}`}>
          <h2 id="steckbrief-title" className="text-heading font-semibold text-ink">
            {t("form.title")}
          </h2>
          <form action={requestAdmissionAction} className="mt-5 grid gap-6">
            <fieldset>
              <legend className={FIELD_LABEL}>{t("form.topicsLabel")}</legend>
              <p className={`mt-1 ${FIELD_HINT}`}>{t("form.topicsHint")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {EXPERT_TOPICS.map((topic) => (
                  <label key={topic} className="cursor-pointer">
                    <input type="checkbox" name="topics" value={topic} className="peer sr-only" />
                    <span className="inline-flex min-h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-small font-medium text-ink-soft transition peer-checked:border-action peer-checked:bg-action-soft peer-checked:text-action-ink peer-focus-visible:ring-2 peer-focus-visible:ring-action">
                      {t(`topics.${topic}`)}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="grid gap-1.5">
              <span className={FIELD_LABEL}>{t("form.experienceLabel")}</span>
              <span className={FIELD_HINT}>{t("form.experienceHint")}</span>
              <textarea name="experience" required minLength={20} maxLength={1200} rows={4} className={FIELD} />
              <span className="text-micro text-muted">{t("form.length")}</span>
            </label>
            <label className="grid gap-1.5">
              <span className={FIELD_LABEL}>{t("form.howLabel")}</span>
              <span className={FIELD_HINT}>{t("form.howHint")}</span>
              <textarea name="howIWork" required minLength={20} maxLength={1200} rows={4} className={FIELD} />
              <span className="text-micro text-muted">{t("form.length")}</span>
            </label>
            <label className="grid gap-1.5">
              <span className={FIELD_LABEL}>{t("form.linkLabel")}</span>
              <span className={FIELD_HINT}>{t("form.linkHint")}</span>
              <input type="url" name="link" maxLength={300} placeholder="https://" className={FIELD} />
            </label>
            <div className="flex flex-wrap items-center gap-4 border-t border-line pt-5">
              <button type="submit" className={button("primary")}>
                {t("form.submit")}
              </button>
              <p className="max-w-md text-small text-muted">{t("form.privacy")}</p>
            </div>
          </form>
        </section>
      ) : null}

      {(phase === "open" || phase === "later") && admission ? (
        <section aria-labelledby="steckbrief-title" className={`mt-6 ${CARD}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="steckbrief-title" className="text-heading font-semibold text-ink">
              {t("open.title")}
            </h2>
            <span className="text-small text-muted">{t("open.sentOn", { date: berlinDate(admission.createdAt, locale) })}</span>
          </div>
          <ul className="mt-4 flex flex-wrap gap-2">
            {admission.topics.map((topic) => (
              <li key={topic} className={chip("action")}>
                {t(`topics.${topic}`)}
              </li>
            ))}
          </ul>
          <form action={withdrawAdmissionAction} className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <button type="submit" className={button("secondary", "sm")}>
              {t("open.withdraw")}
            </button>
            <span className="text-small text-muted">{t("open.withdrawHint")}</span>
          </form>
        </section>
      ) : null}

      {decisionMessage && admission ? (
        <section aria-labelledby="decision-title" className={`mt-6 ${CARD}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="decision-title" className="text-heading font-semibold text-ink">
              {admission.status === "declined" ? t("decision.reasonTitle") : t("decision.fromMaria")}
            </h2>
            <span className="text-small text-muted">{t("decision.decidedOn", { date: berlinDate(admission.decidedAt, locale) })}</span>
          </div>
          <p className="mt-3 max-w-2xl whitespace-pre-line text-body text-ink-soft">{decisionMessage}</p>
        </section>
      ) : null}

      {phase === "welcome" ? (
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <section aria-labelledby="pledge-title" className={CARD}>
            <span className={chip("action")}>{t("pledge.step", { n: 1 })}</span>
            <h2 id="pledge-title" className="mt-3 text-heading font-semibold text-ink">
              {t("pledge.title")}
            </h2>
            <p className="mt-1 text-body text-muted">{t("pledge.intro")}</p>
            <ol className="mt-4 grid list-decimal gap-2.5 pl-5 text-body text-ink-soft">
              {EXPERT_PLEDGE_ITEMS.map((item) => (
                <li key={item}>{t(`pledge.items.${item}`)}</li>
              ))}
            </ol>
            <form action={acceptPledgeAction} className="mt-5 grid gap-4 border-t border-line pt-5">
              <label className="flex cursor-pointer items-center gap-3 text-body font-semibold text-ink">
                <input type="checkbox" name="agree" value="yes" required className="h-5 w-5 rounded border-line-strong accent-[#6D49E0]" />
                {t("pledge.agree")}
              </label>
              <button type="submit" className={button("primary", "md", "w-fit")}>
                {t("pledge.submit")}
              </button>
            </form>
          </section>
          <section aria-labelledby="phone-title" className={CARD}>
            <span className={chip("neutral")}>{t("pledge.step", { n: 2 })}</span>
            <h2 id="phone-title" className="mt-3 text-heading font-semibold text-ink">
              {t("reach.phoneTitle")}
            </h2>
            <p className="mt-1 mb-4 text-body text-muted">{t("reach.phoneText")}</p>
            {phoneSetup}
          </section>
        </div>
      ) : null}

      {(phase === "admitted" || phase === "expert") && expert ? <OfferOverview expert={expert} userId={user.id} /> : null}

      {phase === "admitted" || phase === "expert" ? (
        <section id="anfragen" aria-labelledby="requests-card" className={`mt-5 scroll-mt-24 ${CARD}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 id="requests-card" className="text-heading font-semibold text-ink">
                {t("overview.requestsTitle")}
              </h2>
              <p className="mt-1 text-body text-muted">
                {requests.received.length === 0
                  ? t("overview.requestsNone")
                  : t("overview.requestsOpen", { count: requests.received.filter((request) => request.status === "open").length })}
              </p>
            </div>
            <Link href="/advisor/anbieten/anfragen" className={button(requests.received.some((request) => request.status === "open") ? "primary" : "secondary", "sm")}>
              {t("overview.requestsManage")}
            </Link>
          </div>
          {/* Offenlegung der Reihenfolge gegenueber Fachleuten (P2B-Verordnung Art. 5); gleiche Regel wie suggest_experts. */}
          <details className="mt-4 border-t border-line pt-4" data-ranking-rule>
            <summary className="cursor-pointer text-small font-semibold text-action-ink">{t("ranking.title")}</summary>
            <ul className="mt-3 grid list-disc gap-2 pl-5 text-small text-ink-soft">
              {RANKING_ITEMS.map((item) => (
                <li key={item}>{t(`ranking.items.${item}`)}</li>
              ))}
            </ul>
          </details>
        </section>
      ) : null}

      {phase === "admitted" || phase === "expert" ? <ExpertAgreementCard client={client} /> : null}

      {phase === "admitted" || phase === "expert" ? (
        <section id="erreichbarkeit" aria-labelledby="reach-title" className={`mt-6 scroll-mt-24 ${CARD}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="reach-title" className="text-heading font-semibold text-ink">
              {t("reach.title")}
            </h2>
            <span className="text-small text-muted">{t("reach.hint")}</span>
          </div>
          <ul className="mt-4 divide-y divide-line">
            <li className="flex flex-wrap items-center gap-3 py-4">
              <div className="min-w-0 grow">
                <p className="text-body font-semibold text-ink">{t("reach.mailTitle")}</p>
                <p className="text-small text-muted">{t("reach.mailText")}</p>
              </div>
              <span className={chip("ok")}>{t("reach.mailOn")}</span>
            </li>
            <li className="grid gap-3 py-4">
              <div>
                <p className="text-body font-semibold text-ink">{t("reach.phoneTitle")}</p>
                <p className="text-small text-muted">{t("reach.phoneText")}</p>
              </div>
              {phoneSetup}
            </li>
            <li className="grid gap-3 py-4">
              <div>
                <p className="text-body font-semibold text-ink">{t("reach.pauseTitle")}</p>
                <p className="text-small text-muted">{t("reach.pauseText")}</p>
              </div>
              <PauseControl expert={expert} locale={locale} />
            </li>
          </ul>
          <details className="mt-2 border-t border-line pt-4">
            <summary className="cursor-pointer text-small font-semibold text-action-ink">
              {t("pledge.done")}: {t("pledge.title")}
            </summary>
            <ol className="mt-3 grid list-decimal gap-2 pl-5 text-small text-ink-soft">
              {EXPERT_PLEDGE_ITEMS.map((item) => (
                <li key={item}>{t(`pledge.items.${item}`)}</li>
              ))}
            </ol>
          </details>
        </section>
      ) : null}
    </main>
  );
}

/** Profil und Pakete auf einen Blick (Schritt 3). Zustaende als Chips, keine Zahlen ueber andere. */
async function OfferOverview({ expert, userId }: { expert: MyExpertProfile; userId: string }) {
  const t = await getTranslations("advisor.offer");
  const live = expert.packages.filter((pkg) => pkg.live && !pkg.offline).length;
  const review = expert.packages.filter((pkg) => pkg.open?.state === "review").length;
  const returned = expert.packages.filter((pkg) => pkg.open?.state === "returned").length;
  // Das Tor allein ist kein Grund, den die Person beheben kann; es steht trotzdem da, damit niemand raetselt.
  const reasons = expert.hiddenReasons;
  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      <section aria-labelledby="profile-card" className={CARD}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="profile-card" className="text-heading font-semibold text-ink">
            {t("overview.profileTitle")}
          </h2>
          {expert.profile && reasons.length === 0 ? <span className={chip("ok")}>{t("overview.visible")}</span> : null}
        </div>
        {!expert.profile ? <p className="mt-2 text-body text-muted">{t("overview.profileMissing")}</p> : null}
        {expert.profile && reasons.length > 0 ? (
          <div className="mt-3">
            <p className="text-small font-semibold text-ink">{t("overview.hiddenTitle")}</p>
            <ul className="mt-1 list-disc pl-5 text-small text-ink-soft">
              {reasons.map((reason) => (
                <li key={reason}>{t(`reasons.${reason}`)}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/advisor/anbieten/profil" className={button(expert.profile ? "secondary" : "primary", "sm")}>
            {expert.profile ? t("overview.profileEdit") : t("overview.profileCreate")}
          </Link>
          {expert.profile ? (
            <Link href={`/fachleute/${userId}`} className={button("quiet", "sm")}>
              {t("overview.preview")}
            </Link>
          ) : null}
        </div>
      </section>
      <section id="pakete" aria-labelledby="packages-card" className={`${CARD} scroll-mt-24`}>
        <h2 id="packages-card" className="text-heading font-semibold text-ink">
          {t("overview.packagesTitle")}
        </h2>
        <p className="mt-2 text-body text-muted">
          {expert.packages.length === 0 ? t("overview.packagesNone") : t("overview.packagesCount", { live, review, returned })}
        </p>
        {expert.tier < 3 ? <p className="mt-2 text-small text-muted">{t("overview.tier2Packages")}</p> : null}
        <div className="mt-5">
          <Link href="/advisor/anbieten/pakete" className={button("secondary", "sm")}>
            {t("overview.packagesManage")}
          </Link>
        </div>
      </section>
    </div>
  );
}

/** Pause selbst setzen, optional bis zu einem Tag. Automatische Pause (Schritt 4) mit eigenem Satz. */
async function PauseControl({ expert, locale }: { expert: MyExpertProfile | null; locale: string }) {
  const t = await getTranslations("advisor.offer");
  if (!expert?.profile) return <p className="text-small text-muted">{t("pause.noProfile")}</p>;
  const profile = expert.profile;
  if (expert.paused) {
    return (
      <form action={setExpertPauseAction} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="paused" value="0" />
        <span className={chip("neutral")}>
          {profile.pauseKind === "auto"
            ? t("pause.pausedAuto")
            : profile.pauseUntil
              ? t("pause.pausedUntil", { date: berlinDate(profile.pauseUntil, locale) })
              : t("pause.pausedSelf", { date: berlinDate(profile.pausedAt, locale) })}
        </span>
        <button type="submit" className={button("primary", "sm")}>
          {t("pause.end")}
        </button>
      </form>
    );
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
  return (
    <form action={setExpertPauseAction} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="paused" value="1" />
      <span className={`${chip("ok")} self-center`}>{t("pause.active")}</span>
      <label className="grid gap-1">
        <span className={FIELD_LABEL}>{t("pause.untilLabel")}</span>
        <input type="date" name="until" min={today} className={FIELD} aria-describedby="pause-until-hint" />
      </label>
      <button type="submit" className={button("secondary", "sm")}>
        {t("pause.start")}
      </button>
      <span id="pause-until-hint" className={`basis-full ${FIELD_HINT}`}>
        {t("pause.untilHint")}
      </span>
    </form>
  );
}
