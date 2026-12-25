import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ExpertHead } from "@/features/experts/ExpertCard";
import { getExpertDirectory, getExpertsDoorOpen } from "@/features/experts/requestData";
import { groupDirectory } from "@/features/experts/requestModel";
import { getMemberPhotos } from "@/features/profile/memberPhotoData";
import { CARD, chip } from "@/features/ui/design";
import { PageHeader } from "@/features/ui/PageHeader";
import { UserText } from "@/features/ui/UserText";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Alle Fachleute (Bauplan, Frage 2): nach Themenfeld gruppiert, innerhalb alphabetisch, ohne Zahlen. Wer in mehreren
 * Feldern hilft, steht in jedem. Leere Felder erscheinen nicht. Bis zum Tor fuer Mitglieder nicht da.
 * Seit Etappe B: Titelzeile unter dem Namen und der eigene Satz statt "Womit ich helfe", wenn es ihn gibt.
 */
export default async function ExpertDirectoryPage() {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/unterstuetzung/fachleute"));
  const client = await createClient();
  if (!(await getExpertsDoorOpen(client))) notFound();
  const [directory, t, tTopics, locale] = await Promise.all([
    getExpertDirectory(client),
    getTranslations("advisor.support"),
    getTranslations("advisor.offer.topics"),
    getLocale(),
  ]);
  const groups = groupDirectory(directory, locale);
  const photos = await getMemberPhotos(client, directory.map((entry) => entry.userId));

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader title={t("directoryTitle")} intro={t("directoryIntro")} back={{ href: "/unterstuetzung", label: t("title") }} />
      {groups.length === 0 ? (
        <p className="mt-6 text-body text-muted">{t("directoryEmpty")}</p>
      ) : (
        <div className="mt-8 grid gap-10">
          {groups.map(({ topic, people }) => (
            <section key={topic} aria-labelledby={`thema-${topic}`}>
              <h2 id={`thema-${topic}`} className="text-heading font-semibold text-ink">
                {tTopics(topic)}
              </h2>
              <ul className="mt-3 grid gap-3">
                {people.map((person) => (
                  <li key={person.userId} className={CARD}>
                    <ExpertHead userId={person.userId} name={person.name} tier={person.tier} photo={photos.get(person.userId)} headline={person.headline} size="sm" />
                    <p className="mt-3 line-clamp-3 text-body text-ink-soft">
                      <UserText text={person.intro ?? person.helpsWith} />
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {person.officeHours ? <span className={chip("ok")}>{t("chipOffice")}</span> : null}
                      {person.hasPackages ? <span className={chip("action")}>{t("chipPackages")}</span> : null}
                      <Link href={`/fachleute/${person.userId}`} className="ml-auto inline-flex min-h-8 items-center text-small font-semibold text-action-ink underline-offset-4 hover:underline">
                        {t("viewProfile")}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
