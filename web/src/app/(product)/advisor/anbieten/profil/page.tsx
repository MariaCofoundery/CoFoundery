import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { EXPERT_LANGUAGES, languageName } from "@/features/experts/packageFormat";
import { saveExpertProfileAction } from "@/features/experts/profileActions";
import { getMyExpertProfile } from "@/features/experts/profileData";
import { EXPERT_TOPICS } from "@/features/experts/topics";
import { button, CARD, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ERRORS = new Set(["profileInvalid", "restricted", "notAdmitted", "error"]);
const CHOICE =
  "inline-flex min-h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-small font-medium text-ink-soft transition peer-checked:border-action peer-checked:bg-action-soft peer-checked:text-action-ink peer-focus-visible:ring-2 peer-focus-visible:ring-action";

/**
 * Das eigene Profil der Fachleute bearbeiten (Etappe 2, Schritt 3): Themenfelder, "Womit ich helfe", Sprachen,
 * kostenlose Sprechstunde. Keine Felder zu Geschlecht, Herkunft oder Alter. Das Foto kommt aus der bestehenden
 * Freigabe fuer Mitglieder (person_core), hier gibt es kein zweites.
 */
export default async function ExpertProfileEditPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/anbieten/profil"));
  const client = await createClient();
  const [mine, t, tTopics, locale, query] = await Promise.all([
    getMyExpertProfile(client),
    getTranslations("advisor.offer"),
    getTranslations("advisor.offer.topics"),
    getLocale(),
    searchParams,
  ]);
  if (!mine || mine.tier < 2) redirect("/advisor/anbieten");
  const profile = mine.profile;
  const error = query.ergebnis && ERRORS.has(query.ergebnis) ? query.ergebnis : null;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/advisor/anbieten" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        {"← "}
        {t("profile.back")}
      </Link>
      <AdvisorPageHeader title={t("profile.title")} text={t("profile.intro")} />

      {error ? (
        <p role="alert" className={`mt-5 ${notice("alert")}`}>
          {t(`result.${error}`)}
        </p>
      ) : null}

      <form action={saveExpertProfileAction} className={`mt-6 grid gap-7 ${CARD}`}>
        <fieldset>
          <legend className={FIELD_LABEL}>{t("profile.topicsLabel")}</legend>
          <p className={`mt-1 ${FIELD_HINT}`}>{t("profile.topicsHint")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {EXPERT_TOPICS.map((topic) => (
              <label key={topic} className="cursor-pointer">
                <input type="checkbox" name="topics" value={topic} defaultChecked={profile?.topics.includes(topic)} className="peer sr-only" />
                <span className={CHOICE}>{tTopics(topic)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("profile.helpsLabel")}</span>
          <span className={FIELD_HINT}>{t("profile.helpsHint")}</span>
          <textarea name="helpsWith" required minLength={40} maxLength={600} rows={4} defaultValue={profile?.helpsWith ?? ""} className={FIELD} />
        </label>

        <fieldset>
          <legend className={FIELD_LABEL}>{t("profile.languagesLabel")}</legend>
          <p className={`mt-1 ${FIELD_HINT}`}>{t("profile.languagesHint")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {EXPERT_LANGUAGES.map((code) => (
              <label key={code} className="cursor-pointer">
                <input
                  type="checkbox"
                  name="languages"
                  value={code}
                  defaultChecked={profile ? profile.languages.includes(code) : code === locale}
                  className="peer sr-only"
                />
                <span className={CHOICE}>{languageName(code, locale)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="grid gap-4 border-t border-line pt-6">
          <legend className="sr-only">{t("profile.officeTitle")}</legend>
          <div>
            <p aria-hidden="true" className="text-heading font-semibold text-ink">{t("profile.officeTitle")}</p>
            <p className="mt-1 text-body text-muted">{t("profile.officeIntro")}</p>
          </div>
          <label className="flex cursor-pointer items-center gap-3 text-body font-semibold text-ink">
            <input type="checkbox" name="officeHours" defaultChecked={profile?.officeHours} className="h-5 w-5 rounded border-line-strong accent-[#6D49E0]" />
            {t("profile.officeOn")}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className={FIELD_LABEL}>{t("profile.minutesLabel")}</span>
              <select name="officeMinutes" defaultValue={String(profile?.officeMinutes ?? 20)} className={FIELD}>
                {[15, 20, 30, 45, 60, 90].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5">
              <span className={FIELD_LABEL}>{t("profile.rhythmLabel")}</span>
              <select name="officeRhythm" defaultValue={profile?.officeRhythm ?? "biweekly"} className={FIELD}>
                {(["weekly", "biweekly", "monthly"] as const).map((rhythm) => (
                  <option key={rhythm} value={rhythm}>
                    {t(`profile.rhythms.${rhythm}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("profile.calendarLabel")}</span>
            <span className={FIELD_HINT}>{t("profile.calendarHint")}</span>
            <input type="url" name="calendarUrl" maxLength={300} placeholder="https://" defaultValue={profile?.calendarUrl ?? ""} className={FIELD} />
          </label>
        </fieldset>

        <p className="text-small text-muted">
          {t("profile.photoHint")}{" "}
          <Link href="/profile" className="font-semibold text-action-ink underline-offset-4 hover:underline">
            {t("profile.photoLink")}
          </Link>
        </p>

        <div className="border-t border-line pt-5">
          <button type="submit" className={button("primary")}>
            {t("profile.save")}
          </button>
        </div>
      </form>
    </main>
  );
}
