import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { reportHref } from "@/features/moderation/reportTarget";
import { formatEuro, languageName } from "@/features/experts/packageFormat";
import { PackageDetails } from "@/features/experts/PackageDetails";
import { getExpertProfileView } from "@/features/experts/profileData";
import { BACKGROUND_KEYS } from "@/features/experts/story";
import { getExpertFeedback } from "@/features/experts/requestData";
import { getConnectPerson } from "@/features/connect/connectPeopleData";
import { getOffersLedBy } from "@/features/offers/offerData";
import { getMemberPhotos } from "@/features/profile/memberPhotoData";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { button, CARD, chip, NIGHT_PANEL, notice } from "@/features/ui/design";
import { UserText } from "@/features/ui/UserText";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * Das Profil einer Fachperson (Etappe 2, Schritt 3). Nur fuer Angemeldete, nicht in Suchmaschinen.
 * Mitglieder sehen es erst, wenn das Tor offen ist und Stufe, Zusage, Pause und Sperre passen - sonst 404, ohne zu
 * verraten, warum. Die Person selbst und Plattform-Admins sehen vorher eine Vorschau mit den Gruenden.
 * Die Marke "aufgenommen"/"Fachperson" ist keine Note. Seit Schritt 4: Sprechstunde und Pakete lassen sich anfragen,
 * und unter jedem Paket stehen die drei neuesten Rueckmeldungen - ohne Durchschnitt, ohne Note.
 * Seit 25.12.2026: Hat die Person ein aktives Netzwerkprofil, das die betrachtende Person sehen darf (RLS), fuehrt ein
 * Link dorthin - umgekehrt zeigt das Connect-Profil auf diese Seite.
 * Etappe B (25.12.2026): Kopf auf der Markenflaeche (Foto, Titelzeile, Satz, Themen, ein Haupt-Knopf), dann Ueber mich,
 * Womit ich helfe, eigener Satz und Pakete als kompakte Karten zum Aufklappen; daneben Was ich mitbringe und Sprechstunde.
 * Gehoert die Person zum Team von Made2Found, steht das offen dabei. Am Telefon bleibt der Haupt-Knopf unten sichtbar.
 * Etappe C: Leitet die Person Workshops von Made2Found, fuehrt eine Zeile dorthin (nur bei offener Tuer).
 */
export default async function ExpertProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!UUID.test(userId)) notFound();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/fachleute/${userId}`));
  const client = await createClient();
  const [profile, photos, feedback, networkProfile, ledOffers, t, tSupport, tOffers, tTopics, tReport, locale] = await Promise.all([
    getExpertProfileView(client, userId),
    getMemberPhotos(client, [userId]),
    getExpertFeedback(client, userId),
    getConnectPerson(client, userId).catch(() => null),
    getOffersLedBy(client, userId).catch(() => []),
    getTranslations("advisor.offer"),
    getTranslations("advisor.support"),
    getTranslations("advisor.offers"),
    getTranslations("advisor.offer.topics"),
    getTranslations("moderation.safety.report"),
    getLocale(),
  ]);
  if (!profile) notFound();
  const photo = photos.get(userId);
  const own = user.id === userId;
  // Anfragen: nie an sich selbst, nicht in der Pause; Admins duerfen hinter dem Tor (Probelauf), sonst nur ohne Gruende.
  const canRequest = !own && !profile.paused && profile.hiddenReasons.every((reason) => reason === "gate");
  const hasPackages = profile.tier >= 3 && profile.packages.length > 0;
  // Ein Haupt-Knopf: zuerst die kostenlose Sprechstunde, sonst zu den Paketen.
  const mainAction =
    canRequest && profile.officeHours
      ? { href: `/fachleute/${userId}/anfragen?art=sprechstunde`, label: tSupport("requestOffice") }
      : hasPackages
        ? { href: "#pakete", label: t("expertProfile.seePackages") }
        : null;
  const background = BACKGROUND_KEYS.flatMap((key) => (profile[key] ? [{ key, value: profile[key] }] : []));
  const onNightChip = "inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-micro font-semibold text-white";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      {profile.preview && profile.hiddenReasons.length > 0 ? (
        <div className={`mb-6 ${notice("wait")}`}>
          <p className="font-semibold">{t("expertProfile.previewTitle")}</p>
          <p className="mt-1">{own ? t("expertProfile.previewText") : t("expertProfile.previewAdmin")}</p>
          <ul className="mt-2 list-disc pl-5">
            {profile.hiddenReasons.map((reason) => (
              <li key={reason}>{t(`reasons.${reason}`)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <header className={`${NIGHT_PANEL} [overflow-wrap:anywhere]`} data-expert-hero>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <ProfileAvatar
            displayName={profile.name || "?"}
            avatarId={photo?.avatarId}
            imageUrl={photo?.avatarUrl}
            alt=""
            className="h-28 w-28 shrink-0 rounded-full object-cover ring-4 ring-white/15"
            fallbackClassName="flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-action text-display font-bold text-white ring-4 ring-white/15"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-display font-bold text-white">{profile.name}</h1>
            {profile.headline ? <p className="mt-1 text-heading text-night-text">{profile.headline}</p> : null}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={onNightChip}>{profile.tier >= 3 ? t("expertProfile.badgeExpert") : t("expertProfile.badgeAdmitted")}</span>
              {profile.platformTeam ? (
                <span className={onNightChip} title={t("expertProfile.teamHint")} data-expert-team-badge>
                  {t("expertProfile.teamBadge")}
                </span>
              ) : null}
              <span className={profile.paused ? onNightChip : chip("ok")}>{profile.paused ? t("expertProfile.paused") : t("expertProfile.available")}</span>
            </div>
            {profile.intro ? <p className="mt-5 max-w-2xl text-body text-white/90">{profile.intro}</p> : null}
            {profile.topics.length ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {profile.topics.map((topic) => (
                  <li key={topic} className={onNightChip}>
                    {tTopics(topic)}
                  </li>
                ))}
              </ul>
            ) : null}
            {mainAction || (profile.officeHours && !profile.paused) ? (
              <div className="mt-6 flex flex-wrap gap-2">
                {mainAction ? (
                  <Link href={mainAction.href} className={button("primary", "md", "max-[699px]:hidden")}>
                    {mainAction.label}
                  </Link>
                ) : null}
                {profile.officeHours && !profile.paused ? (
                  <a href={profile.officeHours.calendarUrl} target="_blank" rel="noopener noreferrer nofollow" className={button("onNight")}>
                    {t("expertProfile.officeCta")}
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-small text-muted">
          {/* Fuer das Team von Made2Found (auch Maria selbst) waere "Maria hat mit dieser Person gesprochen" schief. */}
          {profile.platformTeam ? t("expertProfile.teamHint") : t("expertProfile.badgeHint")}
        </p>
        {ledOffers.length ? (
          <Link
            href={ledOffers.length === 1 ? `/unterstuetzung/angebote/${ledOffers[0].slug}` : "/unterstuetzung/angebote"}
            className="inline-flex min-h-11 items-center text-small font-semibold text-action-ink underline-offset-4 hover:underline"
            data-expert-leads-offers
          >
            {tOffers("ledByLine")} →
          </Link>
        ) : null}
        {networkProfile ? (
          <Link href={`/connect/people/${userId}`} className="inline-flex min-h-11 items-center text-small font-semibold text-action-ink underline-offset-4 hover:underline" data-expert-network-link>
            {t("expertProfile.networkLink")} →
          </Link>
        ) : null}
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-8 [overflow-wrap:anywhere]">
          {profile.about ? (
            <section aria-labelledby="about-title">
              <h2 id="about-title" className="text-title font-semibold text-ink">
                {t("expertProfile.about")}
              </h2>
              <p className="mt-3 whitespace-pre-line text-body leading-relaxed text-ink-soft">
                <UserText text={profile.about} />
              </p>
            </section>
          ) : null}

          <section aria-labelledby="helps-title">
            <h2 id="helps-title" className="text-title font-semibold text-ink">
              {t("expertProfile.helps")}
            </h2>
            <p className="mt-3 whitespace-pre-line text-body leading-relaxed text-ink-soft">
              <UserText text={profile.helpsWith} />
            </p>
            <p className="mt-4 text-small text-muted">
              {t("languages")}: {profile.languages.map((code) => languageName(code, locale)).join(", ")}
            </p>
          </section>

          {profile.quote ? (
            <figure className="border-l-4 border-glow pl-5" data-expert-quote>
              <blockquote className="text-title font-medium leading-snug text-ink">
                „<UserText text={profile.quote} />“
              </blockquote>
              <figcaption className="mt-2 text-small text-muted">{profile.name}</figcaption>
            </figure>
          ) : null}

      {profile.tier >= 3 ? (
        <section id="pakete" aria-labelledby="packages-title" className="scroll-mt-24">
          <h2 id="packages-title" className="text-title font-semibold text-ink">
            {t("expertProfile.packagesTitle")}
          </h2>
          {profile.packages.length === 0 ? (
            <p className="mt-2 text-body text-muted">{t("expertProfile.noPackages")}</p>
          ) : (
            <div className="mt-3 grid gap-4">
              {profile.packages.map((version) => (
                <article key={version.id} className={`${CARD} [overflow-wrap:anywhere]`}>
                  <h3 className="text-heading font-semibold text-ink">{version.title}</h3>
                  {version.outcome ? (
                    <p className="mt-2 line-clamp-3 text-body text-ink-soft">
                      <UserText text={version.outcome} />
                    </p>
                  ) : null}
                  <p className="mt-2 text-small text-muted">
                    {[
                      version.duration,
                      version.priceNetCents !== null
                        ? t("packages.perVat", { price: formatEuro(version.priceNetCents, locale), vat: version.vatMode ? t(`packages.vat.${version.vatMode}`) : "" })
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <details className="group mt-3">
                    <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 text-small font-semibold text-action-ink [&::-webkit-details-marker]:hidden">
                      {t("expertProfile.packageMore")}
                      <span aria-hidden="true" className="transition group-open:rotate-90">›</span>
                    </summary>
                    <div className="mt-3 border-t border-line pt-4">
                      <PackageDetails version={version} locale={locale} showBroker />
                    </div>
                  </details>
                  {canRequest && version.packageId ? (
                    <Link href={`/fachleute/${userId}/anfragen?art=paket&paket=${version.packageId}`} className={`mt-4 ${button("primary", "sm")}`}>
                      {tSupport("requestPackage")}
                    </Link>
                  ) : null}
                  {feedback.some((item) => item.packageId === version.packageId) ? (
                    <div className="mt-5 border-t border-line pt-4">
                      <h4 className="text-small font-semibold text-ink">{tSupport("feedback.onPackage")}</h4>
                      <ul className="mt-2 grid gap-3">
                        {feedback
                          .filter((item) => item.packageId === version.packageId)
                          .map((item) => (
                            <li key={item.id} className="text-body text-ink-soft">
                              <p className="whitespace-pre-line">
                                <UserText text={item.body} />
                              </p>
                              <p className="mt-1 text-small text-muted">
                                {item.authorName ?? tSupport("feedback.anonymousAuthor")} ·{" "}
                                <Link href={reportHref("rueckmeldung", item.id, `/fachleute/${userId}#pakete`)} className="underline-offset-4 hover:underline">
                                  {tReport("link")}
                                </Link>
                              </p>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}
        </div>

        <aside className="grid gap-5 lg:sticky lg:top-24">
          {background.length ? (
            <section aria-labelledby="background-title" className={`${CARD} [overflow-wrap:anywhere]`} data-expert-background>
              <h2 id="background-title" className="text-heading font-semibold text-ink">
                {t("expertProfile.background")}
              </h2>
              <dl className="mt-3 grid gap-4">
                {background.map(({ key, value }) => (
                  <div key={key}>
                    <dt className="text-small font-semibold text-ink">{t(`profile.background.${key}`)}</dt>
                    <dd className="mt-0.5 whitespace-pre-line text-small text-ink-soft">
                      <UserText text={value ?? ""} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {profile.officeHours ? (
            <section aria-labelledby="office-title" className={CARD}>
              <h2 id="office-title" className="text-heading font-semibold text-ink">
                {t("expertProfile.officeTitle")}
              </h2>
              <p className="mt-1 text-body text-ink-soft">
                {t("expertProfile.officeText", { minutes: profile.officeHours.minutes, rhythm: t(`profile.rhythms.${profile.officeHours.rhythm}`) })}
              </p>
              {!profile.paused ? (
                <div className="mt-4 grid gap-2">
                  {canRequest ? (
                    <Link href={`/fachleute/${userId}/anfragen?art=sprechstunde`} className={button("secondary")}>
                      {tSupport("requestOffice")}
                    </Link>
                  ) : null}
                  <a href={profile.officeHours.calendarUrl} target="_blank" rel="noopener noreferrer nofollow" className={button("quiet")}>
                    {t("expertProfile.officeCta")}
                  </a>
                </div>
              ) : null}
            </section>
          ) : null}
        </aside>
      </div>

      {!own ? (
        <p className="mt-10 text-right">
          <Link href={reportHref("profil", userId, `/fachleute/${userId}`)} className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
            {tReport("link")}
          </Link>
        </p>
      ) : null}

      {mainAction ? (
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mt-6 rounded-card border border-line bg-surface/95 p-3 shadow-raised backdrop-blur min-[700px]:hidden" data-expert-sticky-action>
          <Link href={mainAction.href} className={button("primary", "md", "w-full")}>
            {mainAction.label}
          </Link>
        </div>
      ) : null}
    </main>
  );
}
