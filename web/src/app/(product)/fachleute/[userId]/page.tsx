import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { reportHref } from "@/features/moderation/reportTarget";
import { languageName } from "@/features/experts/packageFormat";
import { PackageDetails } from "@/features/experts/PackageDetails";
import { getExpertProfileView } from "@/features/experts/profileData";
import { getMemberPhotos } from "@/features/profile/memberPhotoData";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { button, CARD, chip, notice } from "@/features/ui/design";
import { UserText } from "@/features/ui/UserText";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * Das Profil einer Fachperson (Etappe 2, Schritt 3). Nur fuer Angemeldete, nicht in Suchmaschinen.
 * Mitglieder sehen es erst, wenn das Tor offen ist und Stufe, Zusage, Pause und Sperre passen - sonst 404, ohne zu
 * verraten, warum. Die Person selbst und Plattform-Admins sehen vorher eine Vorschau mit den Gruenden.
 * Die Marke "aufgenommen"/"Fachperson" ist keine Note. Anfragen kommen mit Schritt 4.
 */
export default async function ExpertProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!UUID.test(userId)) notFound();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/fachleute/${userId}`));
  const client = await createClient();
  const [profile, photos, t, tTopics, locale] = await Promise.all([
    getExpertProfileView(client, userId),
    getMemberPhotos(client, [userId]),
    getTranslations("advisor.offer"),
    getTranslations("advisor.offer.topics"),
    getLocale(),
  ]);
  if (!profile) notFound();
  const photo = photos.get(userId);
  const own = user.id === userId;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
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

      <header className="flex flex-wrap items-center gap-5">
        <ProfileAvatar
          displayName={profile.name || "?"}
          avatarId={photo?.avatarId}
          imageUrl={photo?.avatarUrl}
          alt=""
          className="h-20 w-20 shrink-0 rounded-full object-cover"
          fallbackClassName="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-action text-title font-bold text-white"
        />
        <div className="min-w-0">
          <h1 className="text-display font-bold text-ink">{profile.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={chip("action")}>
              {profile.tier >= 3 ? t("expertProfile.badgeExpert") : t("expertProfile.badgeAdmitted")}
            </span>
            <span className={chip(profile.paused ? "neutral" : "ok")}>{profile.paused ? t("expertProfile.paused") : t("expertProfile.available")}</span>
          </div>
        </div>
      </header>
      <p className="mt-3 text-small text-muted">{t("expertProfile.badgeHint")}</p>

      <section aria-labelledby="helps-title" className={`mt-6 ${CARD}`}>
        <h2 id="helps-title" className="text-heading font-semibold text-ink">
          {t("expertProfile.helps")}
        </h2>
        <p className="mt-2 whitespace-pre-line text-body text-ink-soft">
          <UserText text={profile.helpsWith} />
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {profile.topics.map((topic) => (
            <li key={topic} className={chip("action")}>
              {tTopics(topic)}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-small text-muted">
          {t("languages")}: {profile.languages.map((code) => languageName(code, locale)).join(", ")}
        </p>
      </section>

      {profile.officeHours ? (
        <section aria-labelledby="office-title" className={`mt-5 ${CARD} flex flex-wrap items-center justify-between gap-4`}>
          <div>
            <h2 id="office-title" className="text-heading font-semibold text-ink">
              {t("expertProfile.officeTitle")}
            </h2>
            <p className="mt-1 text-body text-ink-soft">
              {t("expertProfile.officeText", { minutes: profile.officeHours.minutes, rhythm: t(`profile.rhythms.${profile.officeHours.rhythm}`) })}
            </p>
          </div>
          {!profile.paused ? (
            <a href={profile.officeHours.calendarUrl} target="_blank" rel="noopener noreferrer nofollow" className={button("secondary")}>
              {t("expertProfile.officeCta")}
            </a>
          ) : null}
        </section>
      ) : null}

      {profile.tier >= 3 ? (
        <section aria-labelledby="packages-title" className="mt-8">
          <h2 id="packages-title" className="text-heading font-semibold text-ink">
            {t("expertProfile.packagesTitle")}
          </h2>
          {profile.packages.length === 0 ? (
            <p className="mt-2 text-body text-muted">{t("expertProfile.noPackages")}</p>
          ) : (
            <div className="mt-3 grid gap-4">
              {profile.packages.map((version) => (
                <article key={version.id} className={`${CARD} [overflow-wrap:anywhere]`}>
                  <h3 className="mb-3 text-heading font-semibold text-ink">{version.title}</h3>
                  <PackageDetails version={version} locale={locale} showBroker />
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {!own ? (
        <p className="mt-10 text-right">
          <Link href={reportHref("profil", userId, `/fachleute/${userId}`)} className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
            {(await getTranslations("moderation.safety.report"))("link")}
          </Link>
        </p>
      ) : null}
    </main>
  );
}
