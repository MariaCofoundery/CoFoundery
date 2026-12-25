import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { EXPERT_LANGUAGES, languageName } from "@/features/experts/packageFormat";
import { saveExpertProfileAction } from "@/features/experts/profileActions";
import { ExpertStoryPreview } from "@/features/experts/ExpertStoryPreview";
import { getMyExpertProfile } from "@/features/experts/profileData";
import { expertProfileDraft } from "@/features/experts/profileDraft";
import { BACKGROUND_KEYS, STORY_LIMITS, storyChecklist } from "@/features/experts/story";
import { EXPERT_TOPICS } from "@/features/experts/topics";
import { getMemberPhotos } from "@/features/profile/memberPhotoData";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { button, CARD, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ERRORS = new Set(["profileInvalid", "restricted", "notAdmitted", "error"]);
const CHOICE =
  "inline-flex min-h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-small font-medium text-ink-soft transition peer-checked:border-action peer-checked:bg-action-soft peer-checked:text-action-ink peer-focus-visible:ring-2 peer-focus-visible:ring-action";

const FORM_ID = "expert-profile-form";
const SECTION_TITLE = "text-heading font-semibold text-ink";

/**
 * Das eigene Profil der Fachleute bearbeiten (Etappe 2, Schritt 3): Themenfelder, "Womit ich helfe", Sprachen,
 * kostenlose Sprechstunde. Keine Felder zu Geschlecht, Herkunft oder Alter. Das Foto kommt aus der bestehenden
 * Freigabe fuer Mitglieder (person_core), hier gibt es kein zweites.
 * Seit Etappe B (25.12.2026): zuerst der Steckbrief (Titelzeile, Satz, Ueber mich, Was ich mitbringe, eigener Satz),
 * daneben eine Live-Vorschau und "Was noch fehlt" - eine Liste offener Punkte, ohne Prozent oder Balken.
 */
export default async function ExpertProfileEditPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/anbieten/profil"));
  const client = await createClient();
  const [mine, photos, core, t, tTopics, locale, query] = await Promise.all([
    getMyExpertProfile(client),
    getMemberPhotos(client, [user.id]),
    client.from("person_core").select("display_name,headline,bio").eq("user_id", user.id).maybeSingle(),
    getTranslations("advisor.offer"),
    getTranslations("advisor.offer.topics"),
    getLocale(),
    searchParams,
  ]);
  if (!mine || mine.tier < 2) redirect("/advisor/anbieten");
  const profile = mine.profile;
  // Beim allerersten Oeffnen: vorausgefuellt aus dem eigenen Profil und dem Steckbrief der Aufnahme (Etappe D). Eine
  // Kopie zum Pruefen, erst Speichern legt sie ab; danach gilt nur noch, was im Fachleute-Profil steht.
  const admission = profile
    ? null
    : (
        await client
          .from("advisor_admissions")
          .select("topics,experience,how_i_work")
          .eq("user_id", user.id)
          .in("status", ["admitted", "direct_expert"])
          .order("decided_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      ).data;
  const draft = profile ? null : expertProfileDraft({ core: core.data, admission });
  const prefilled = draft && draft.from.length ? draft : null;
  const error = query.ergebnis && ERRORS.has(query.ergebnis) ? query.ergebnis : null;
  const photo = photos.get(user.id);
  const name = typeof core.data?.display_name === "string" ? core.data.display_name.trim() : "";
  const checklist = storyChecklist({
    story: profile,
    photo: Boolean(photo?.avatarId || photo?.avatarUrl),
    officeHours: Boolean(profile?.officeHours),
    tier: mine.tier,
    hasLivePackage: mine.packages.some((pkg) => pkg.live && !pkg.offline),
  });
  const openItems = checklist.filter((entry) => !entry.done);
  const topicLabels = Object.fromEntries(EXPERT_TOPICS.map((topic) => [topic, tTopics(topic)]));

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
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

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <form id={FORM_ID} action={saveExpertProfileAction} className={`grid gap-7 ${CARD}`}>
        {prefilled ? (
          <p role="status" className={notice("neutral")} data-expert-profile-prefilled>
            {t(`profile.prefilled.${prefilled.from.length === 2 ? "both" : prefilled.from[0]}`)}
          </p>
        ) : null}
        <section aria-labelledby="story-title" className="grid gap-5" data-expert-story-fields>
          <div>
            <h2 id="story-title" className={SECTION_TITLE}>{t("profile.storyTitle")}</h2>
            <p className="mt-1 text-body text-muted">{t("profile.storyIntro")}</p>
          </div>
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("profile.headlineLabel")}</span>
            <span className={FIELD_HINT}>{t("profile.headlineHint")}</span>
            <input type="text" name="headline" maxLength={STORY_LIMITS.headline} defaultValue={profile?.headline ?? prefilled?.headline ?? ""} className={FIELD} />
          </label>
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("profile.introLabel")}</span>
            <span className={FIELD_HINT}>{t("profile.introHint")}</span>
            <textarea name="intro" maxLength={STORY_LIMITS.intro} rows={2} defaultValue={profile?.intro ?? ""} className={FIELD} />
          </label>
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("profile.aboutLabel")}</span>
            <span className={FIELD_HINT}>{t("profile.aboutHint")}</span>
            <textarea name="about" maxLength={STORY_LIMITS.about} rows={7} defaultValue={profile?.about ?? prefilled?.about ?? ""} className={FIELD} />
          </label>
          <fieldset className="grid gap-4 rounded-card bg-page p-4 sm:p-5">
            <legend className="sr-only">{t("profile.backgroundTitle")}</legend>
            <div>
              <p aria-hidden="true" className={FIELD_LABEL}>{t("profile.backgroundTitle")}</p>
              <p className={`mt-1 ${FIELD_HINT}`}>{t("profile.backgroundIntro")}</p>
            </div>
            {BACKGROUND_KEYS.map((key) => (
              <label key={key} className="grid gap-1.5">
                <span className={FIELD_LABEL}>{t(`profile.background.${key}`)}</span>
                <textarea
                  name={key}
                  maxLength={STORY_LIMITS[key]}
                  rows={2}
                  placeholder={t(`profile.backgroundHints.${key}`)}
                  defaultValue={profile?.[key] ?? (key === "experience" || key === "approach" ? prefilled?.[key] : undefined) ?? ""}
                  className={FIELD}
                />
              </label>
            ))}
          </fieldset>
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("profile.quoteLabel")}</span>
            <span className={FIELD_HINT}>{t("profile.quoteHint")}</span>
            <textarea name="quote" maxLength={STORY_LIMITS.quote} rows={2} defaultValue={profile?.quote ?? ""} className={FIELD} />
          </label>
        </section>

        <h2 className={`border-t border-line pt-6 ${SECTION_TITLE}`}>{t("profile.basicsTitle")}</h2>
        <fieldset>
          <legend className={FIELD_LABEL}>{t("profile.topicsLabel")}</legend>
          <p className={`mt-1 ${FIELD_HINT}`}>{t("profile.topicsHint")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {EXPERT_TOPICS.map((topic) => (
              <label key={topic} className="cursor-pointer">
                <input type="checkbox" name="topics" value={topic} defaultChecked={profile ? profile.topics.includes(topic) : prefilled?.topics.includes(topic)} className="peer sr-only" />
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

      <aside className="grid gap-4 lg:sticky lg:top-24" aria-labelledby="preview-title">
        <div>
          <h2 id="preview-title" className={SECTION_TITLE}>{t("profile.previewTitle")}</h2>
          <p className="mt-1 text-small text-muted">{t("profile.previewHint")}</p>
        </div>
        <ExpertStoryPreview
          formId={FORM_ID}
          name={name}
          avatar={
            <ProfileAvatar
              displayName={name || "?"}
              avatarId={photo?.avatarId ?? undefined}
              imageUrl={photo?.avatarUrl ?? undefined}
              alt=""
              className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-white/20"
              fallbackClassName="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-action text-body font-bold text-white ring-2 ring-white/20"
            />
          }
          initial={{ headline: profile?.headline ?? prefilled?.headline ?? "", intro: profile?.intro ?? "", topics: profile?.topics ?? prefilled?.topics ?? [] }}
          topicLabels={topicLabels}
          labels={{ emptyHeadline: t("profile.previewEmptyHeadline"), emptyIntro: t("profile.previewEmptyIntro") }}
        />
        {profile ? (
          <Link href={`/fachleute/${user.id}`} className="text-small font-semibold text-action-ink underline-offset-4 hover:underline">
            {t("profile.previewOpen")} →
          </Link>
        ) : null}

        <section aria-labelledby="checklist-title" className={CARD} data-expert-checklist>
          <h2 id="checklist-title" className="text-body font-semibold text-ink">{t("profile.checklistTitle")}</h2>
          {openItems.length === 0 ? (
            <p className="mt-2 text-small text-ok">{t("profile.checklistDone")}</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {checklist.map(({ item, done }) => (
                <li key={item} className="flex items-start gap-2.5 text-small">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${done ? "bg-ok-soft text-ok" : "border border-line-strong bg-surface"}`}
                  >
                    {done ? "✓" : ""}
                  </span>
                  <span className={done ? "text-muted line-through decoration-line-strong" : "text-ink"}>
                    {t(`profile.checklist.${item}`)}
                    <span className="sr-only"> ({done ? t("profile.checklistDoneMark") : t("profile.checklistOpen")})</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-micro text-muted">{t("profile.checklistHint")}</p>
        </section>
      </aside>
      </div>
    </main>
  );
}
