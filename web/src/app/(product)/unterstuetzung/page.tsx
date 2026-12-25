import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ExpertHead } from "@/features/experts/ExpertCard";
import { formatEuro } from "@/features/experts/packageFormat";
import { getExpertProfileView } from "@/features/experts/profileData";
import { askForSupportAction } from "@/features/experts/requestActions";
import { getExpertDirectory, getExpertsDoorOpen } from "@/features/experts/requestData";
import { activeTopics, cleanSentence, isExpertTopic, readSuggestionSearch, REQUEST_RESULT_KEYS } from "@/features/experts/requestModel";
import { getOffersDoorOpen } from "@/features/offers/offerData";
import { getMemberPhotos } from "@/features/profile/memberPhotoData";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { PageHeader } from "@/features/ui/PageHeader";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const CHOICE =
  "inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-small font-medium text-ink-soft transition peer-checked:border-action peer-checked:bg-action-soft peer-checked:text-action-ink peer-focus-visible:ring-2 peer-focus-visible:ring-action";

/**
 * Die Tuer "Fachleute" (Etappe 2, Schritt 4): erst eine Frage, kein Katalog. Die Antwort fuehrt zu hoechstens drei
 * Wegen - eine Person mit kostenloser Sprechstunde, ein passendes Paket, ein Gesuch im Netzwerk. Wer zuerst erscheint,
 * entscheidet nur, wer am laengsten nicht vorgeschlagen wurde (suggest_experts). Keine Zahlen, keine Rangliste.
 * Bis zum Tor ist die Seite fuer Mitglieder nicht da (404); Admins sehen sie fuer den Probelauf.
 * Zwei Tueren (25.12.2026): Oben steht in einem Satz, was Fachleute sind und wofuer es das Netzwerk gibt.
 * Etappe C: Unten ein Hinweis auf die Workshops von Made2Found, wenn deren Tuer offen ist.
 */
export default async function SupportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/unterstuetzung"));
  const client = await createClient();
  const [open, offersOpen, query] = await Promise.all([getExpertsDoorOpen(client), getOffersDoorOpen(client), searchParams]);
  // Etappe C: Ist nur die Tuer zu den Workshops offen, fuehrt "Unterstuetzung" direkt dorthin.
  if (!open && offersOpen) redirect("/unterstuetzung/angebote");
  if (!open) notFound();

  const [directory, t, tOffers, tTopics, locale] = await Promise.all([
    getExpertDirectory(client),
    getTranslations("advisor.support"),
    getTranslations("advisor.offers"),
    getTranslations("advisor.offer.topics"),
    getLocale(),
  ]);
  const topics = activeTopics(directory);
  const suggestion = readSuggestionSearch(query);
  const preselected = suggestion?.topic ?? (isExpertTopic(query.thema) ? query.thema : null);
  const sentence = cleanSentence(typeof query.satz === "string" ? query.satz : null);
  const result = typeof query.ergebnis === "string" && (REQUEST_RESULT_KEYS.includes(query.ergebnis) || query.ergebnis === "chooseTopic") ? query.ergebnis : null;

  const [office, pkgOwner] = await Promise.all([
    suggestion?.officeUserId ? getExpertProfileView(client, suggestion.officeUserId) : Promise.resolve(null),
    suggestion?.packageUserId ? getExpertProfileView(client, suggestion.packageUserId) : Promise.resolve(null),
  ]);
  const pkg = pkgOwner?.packages.find((version) => version.packageId === suggestion?.packageId) ?? null;
  const photos = await getMemberPhotos(client, [office?.userId, pkgOwner?.userId].filter((id): id is string => Boolean(id)));
  const satz = sentence ? `&satz=${encodeURIComponent(sentence)}` : "";
  const topicParam = suggestion ? `&thema=${suggestion.topic}` : "";

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        actions={
          <Link href="/unterstuetzung/anfragen" className={`whitespace-nowrap ${button("secondary", "sm")}`}>
            {t("myRequests")}
          </Link>
        }
      />

      <p className="mt-5 text-small text-ink-soft" data-support-two-doors>
        {t("twoDoors")}{" "}
        <Link href="/connect" className="font-semibold text-action-ink underline underline-offset-2">
          {t("twoDoorsCta")}
        </Link>
      </p>

      {result ? (
        <p role="alert" className={`mt-5 ${notice("alert")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}

      <form action={askForSupportAction} className={`mt-6 grid gap-6 ${CARD}`}>
        <fieldset>
          <legend className="text-heading font-semibold text-ink">{t("question")}</legend>
          <p className={`mt-1 ${FIELD_HINT}`}>{t("topicHint")}</p>
          {topics.length === 0 ? (
            <p className="mt-3 text-body text-muted">{t("noTopics")}</p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {topics.map((topic) => (
                <label key={topic} className="cursor-pointer">
                  <input type="radio" name="topic" value={topic} required defaultChecked={preselected === topic} className="peer sr-only" />
                  <span className={CHOICE}>{tTopics(topic)}</span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("sentenceLabel")}</span>
          <span className={FIELD_HINT}>{t("sentenceHint")}</span>
          <input type="text" name="sentence" maxLength={200} defaultValue={sentence ?? ""} className={FIELD} />
        </label>
        <div>
          <button type="submit" className={button("primary")} disabled={topics.length === 0}>
            {t("ask")}
          </button>
        </div>
      </form>

      {suggestion ? (
        <section id="vorschlaege" aria-labelledby="suggestions-title" className="mt-10 scroll-mt-24">
          <h2 id="suggestions-title" className="text-heading font-semibold text-ink">
            {t("suggestionsTitle", { topic: tTopics(suggestion.topic) })}
          </h2>
          <div className="mt-4 grid gap-4">
            {office?.officeHours ? (
              <article className={CARD}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <ExpertHead userId={office.userId} name={office.name} tier={office.tier} photo={photos.get(office.userId)} />
                  <span className={chip("ok")}>{t("free")}</span>
                </div>
                <p className="mt-4 text-body font-semibold text-ink">{t("officeTitle")}</p>
                <p className="mt-1 text-body text-ink-soft">
                  {t("officeText", { minutes: office.officeHours.minutes, rhythm: t(`rhythms.${office.officeHours.rhythm}`) })}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/fachleute/${office.userId}/anfragen?art=sprechstunde${topicParam}${satz}`} className={button("primary", "sm")}>
                    {t("requestOffice")}
                  </Link>
                  <Link href={`/fachleute/${office.userId}`} className={button("quiet", "sm")}>
                    {t("viewProfile")}
                  </Link>
                </div>
              </article>
            ) : null}

            {pkgOwner && pkg?.packageId ? (
              <article className={CARD}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <ExpertHead userId={pkgOwner.userId} name={pkgOwner.name} tier={pkgOwner.tier} photo={photos.get(pkgOwner.userId)} />
                  <span className={chip("action")}>{t("paid")}</span>
                </div>
                <p className="mt-4 text-body font-semibold text-ink">{pkg.title}</p>
                <p className="mt-1 text-body text-ink-soft">{pkg.outcome}</p>
                <p className="mt-2 text-small text-muted">
                  {[pkg.duration, pkg.priceNetCents !== null ? `${formatEuro(pkg.priceNetCents, locale)} ${t(pkg.vatMode === "small_business" ? "smallBusiness" : "plusVat")}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/fachleute/${pkgOwner.userId}/anfragen?art=paket&paket=${pkg.packageId}${topicParam}${satz}`} className={button("primary", "sm")}>
                    {t("requestPackage")}
                  </Link>
                  <Link href={`/fachleute/${pkgOwner.userId}#pakete`} className={button("quiet", "sm")}>
                    {t("viewPackage")}
                  </Link>
                </div>
              </article>
            ) : null}

            <article className={CARD}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-body font-semibold text-ink">{office?.officeHours || pkg ? t("networkTitle") : t("noneTitle")}</p>
                <span className={chip("ok")}>{t("free")}</span>
              </div>
              <p className="mt-1 text-body text-ink-soft">{office?.officeHours || pkg ? t("networkText") : t("noneText")}</p>
              <div className="mt-4">
                <Link href="/connect/listings/new?direction=seeking&category=expertise" className={button("secondary", "sm")}>
                  {t("networkCta")}
                </Link>
              </div>
            </article>
          </div>
          <p className="mt-4 text-small text-muted">{t("fairness")}</p>
        </section>
      ) : null}

      {offersOpen ? (
        <section aria-labelledby="offers-card-title" className={`mt-10 ${CARD}`} data-support-offers-card>
          <h2 id="offers-card-title" className="text-heading font-semibold text-ink">
            {tOffers("supportCard.title")}
          </h2>
          <p className="mt-1 text-body text-ink-soft">{tOffers("supportCard.text")}</p>
          <Link href="/unterstuetzung/angebote" className={`mt-4 ${button("secondary", "sm")}`}>
            {tOffers("supportCard.cta")}
          </Link>
        </section>
      ) : null}

      <p className="mt-10">
        <Link href="/unterstuetzung/fachleute" className="inline-flex min-h-11 items-center text-body font-semibold text-action-ink underline-offset-4 hover:underline">
          {t("allExperts")} →
        </Link>
      </p>
    </main>
  );
}
