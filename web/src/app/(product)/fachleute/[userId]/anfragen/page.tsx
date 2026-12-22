import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ExpertHead } from "@/features/experts/ExpertCard";
import { formatEuro } from "@/features/experts/packageFormat";
import { getExpertProfileView } from "@/features/experts/profileData";
import { sendExpertRequestAction } from "@/features/experts/requestActions";
import { getMyActiveTeams } from "@/features/experts/requestData";
import { cleanSentence, isExpertTopic, isUuid, REQUEST_RESULT_KEYS } from "@/features/experts/requestModel";
import { termsPending } from "@/features/legal/termsConsent";
import { getMyTermsStatus } from "@/features/legal/termsData";
import { getMemberPhotos } from "@/features/profile/memberPhotoData";
import { button, CARD, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { PageHeader } from "@/features/ui/PageHeader";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Eine Fachperson anfragen (Etappe 2, Schritt 4): Paket oder Sprechstunde, worum es geht (hoechstens 800 Zeichen),
 * allein oder als Team, optional bis wann. Die Fachperson sieht Name, Teamname und diesen Text, sonst nichts - auch
 * nichts aus Align. Ist die Person nicht sichtbar (Tor, Pause, Sperre), gibt es die Seite nicht.
 */
export default async function ExpertRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ userId }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(userId)) notFound();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/fachleute/${userId}/anfragen`));
  if (user.id === userId) redirect(`/fachleute/${userId}`);
  const client = await createClient();
  const [profile, teams, photos, terms, t, tTopics, tTerms, locale] = await Promise.all([
    getExpertProfileView(client, userId),
    getMyActiveTeams(client, user.id),
    getMemberPhotos(client, [userId]),
    getMyTermsStatus(client),
    getTranslations("advisor.support"),
    getTranslations("advisor.offer.topics"),
    getTranslations("common.termsConsent"),
    getLocale(),
  ]);
  if (!profile || profile.paused || (profile.preview && profile.hiddenReasons.some((reason) => reason !== "gate"))) notFound();

  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : null);
  const wantsPackage = one("art") === "paket";
  const pkg = wantsPackage ? profile.packages.find((version) => version.packageId === one("paket")) ?? null : null;
  const kind: "package" | "office_hours" | null = pkg ? "package" : !wantsPackage && profile.officeHours ? "office_hours" : null;
  if (!kind) notFound();
  const topic = isExpertTopic(one("thema")) ? one("thema") : null;
  const sentence = cleanSentence(one("satz"));
  const result = one("ergebnis");
  const error = result && REQUEST_RESULT_KEYS.includes(result) ? result : null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        title={kind === "package" ? t("form.titlePackage") : t("form.titleOffice")}
        back={{ href: `/fachleute/${userId}`, label: profile.name || t("viewProfile") }}
      />

      {error ? (
        <p role="alert" className={`mt-5 ${notice("alert")}`}>
          {t(`results.${error}`)}
        </p>
      ) : null}

      <div className={`mt-6 ${CARD}`}>
        <ExpertHead userId={userId} name={profile.name} tier={profile.tier} photo={photos.get(userId)} />
        {pkg ? (
          <p className="mt-4 text-body text-ink-soft">
            <span className="font-semibold text-ink">{pkg.title}</span>
            {pkg.priceNetCents !== null ? ` · ${formatEuro(pkg.priceNetCents, locale)} ${t(pkg.vatMode === "small_business" ? "smallBusiness" : "plusVat")}` : null}
          </p>
        ) : profile.officeHours ? (
          <p className="mt-4 text-body text-ink-soft">
            {t("officeText", { minutes: profile.officeHours.minutes, rhythm: t(`rhythms.${profile.officeHours.rhythm}`) })}
          </p>
        ) : null}
      </div>

      <form action={sendExpertRequestAction} className={`mt-5 grid gap-6 ${CARD}`}>
        <input type="hidden" name="expertId" value={userId} />
        <input type="hidden" name="kind" value={kind} />
        {pkg?.packageId ? <input type="hidden" name="packageId" value={pkg.packageId} /> : null}
        {topic ? <input type="hidden" name="topic" value={topic} /> : null}

        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("form.messageLabel")}</span>
          <span className={FIELD_HINT}>{t("form.messageHint")}</span>
          <textarea name="message" required minLength={20} maxLength={800} rows={6} defaultValue={sentence ?? ""} className={FIELD} />
        </label>

        <fieldset>
          <legend className={FIELD_LABEL}>{t("form.whoLabel")}</legend>
          <div className="mt-2 grid gap-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body text-ink">
              <input type="radio" name="teamId" value="" defaultChecked className="h-5 w-5 accent-[#6D49E0]" />
              {t("form.alone")}
            </label>
            {teams.map((team) => (
              <label key={team.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-body text-ink">
                <input type="radio" name="teamId" value={team.id} className="h-5 w-5 accent-[#6D49E0]" />
                {t("form.asTeam", { team: team.name })}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="grid gap-1.5 sm:max-w-xs">
          <span className={FIELD_LABEL}>{t("form.wantedByLabel")}</span>
          <span className={FIELD_HINT}>{t("form.wantedByHint")}</span>
          <input type="date" name="wantedBy" min={today} className={FIELD} />
        </label>

        <div className={notice("neutral")}>
          <p>{t("form.privacy")}</p>
          <p className="mt-2">{t("form.cancelHint")}</p>
        </div>

        {topic ? <p className="text-small text-muted">{t("form.topic", { topic: tTopics(topic) })}</p> : null}

        {/* Nutzungsbedingungen (20270706120000): einmal noetig vor der ersten Anfrage - als Haekchen hier, kein Umweg. */}
        {termsPending(terms) ? (
          <div className="grid gap-1" data-request-terms>
            <input type="hidden" name="termsVersion" value={terms.requiredVersion} />
            <label className="flex cursor-pointer items-start gap-3 text-body text-ink">
              <input type="checkbox" name="terms" value="yes" required className="mt-1 h-5 w-5 accent-[#6D49E0]" />
              <span>
                {tTerms.rich("requestCheckbox", {
                  link: (chunks) => (
                    <a href="/nutzungsbedingungen" target="_blank" rel="noopener" className="font-medium text-action-ink underline underline-offset-2">
                      {chunks}
                    </a>
                  ),
                })}
              </span>
            </label>
            <p className={`${FIELD_HINT} pl-8`}>{tTerms("requestHint")}</p>
          </div>
        ) : null}

        <div>
          <button type="submit" className={button("primary")}>
            {t("form.send")}
          </button>
        </div>
      </form>
    </main>
  );
}
