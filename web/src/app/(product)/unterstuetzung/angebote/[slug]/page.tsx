import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { getMyActiveTeams } from "@/features/experts/requestData";
import { termsPending } from "@/features/legal/termsConsent";
import { getMyTermsStatus } from "@/features/legal/termsData";
import { sendOfferRequestAction } from "@/features/offers/offerActions";
import { getMyCoordinatedOrgs, getOffer } from "@/features/offers/offerData";
import { OFFER_LIMITS, OFFER_RESULT_KEYS, PREFERRED_FORMATS, SLUG_PATTERN } from "@/features/offers/offerModel";
import { getMemberPhotos } from "@/features/profile/memberPhotoData";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { button, CARD, FIELD, FIELD_HINT, FIELD_LABEL, NIGHT_PANEL, notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { psychologyPage } from "@/data/psychologyPage";
import { AUTHOR_PATH } from "@/features/seo/structuredData";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const CHOICE =
  "inline-flex min-h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-small font-medium text-ink-soft transition peer-checked:border-action peer-checked:bg-action-soft peer-checked:text-action-ink peer-focus-visible:ring-2 peer-focus-visible:ring-action";

/**
 * Ein Angebot von Made2Found (Etappe C, 20270709120000) mit Anfrage. Entwuerfe nur fuer Admins als Vorschau; fuer
 * Mitglieder 404, ohne zu verraten, warum. Eine Anfrage ist keine Buchung: Name, E-Mail, auf Wunsch Team oder Programm
 * und der Text gehen an das Team von Made2Found. Fuer ein Programm darf nur anfragen, wer es koordiniert.
 */
export default async function OfferPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ergebnis?: string }> }) {
  const { slug } = await params;
  if (!SLUG_PATTERN.test(slug)) notFound();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/unterstuetzung/angebote/${slug}`));
  const client = await createClient();
  const [offer, query] = await Promise.all([getOffer(client, slug), searchParams]);
  if (!offer) notFound();
  const [teams, orgs, terms, photos, t, tTerms] = await Promise.all([
    getMyActiveTeams(client, user.id),
    getMyCoordinatedOrgs(client, user.id),
    getMyTermsStatus(client),
    getMemberPhotos(client, offer.leads.map((lead) => lead.userId)),
    getTranslations("advisor.offers"),
    getTranslations("common.termsConsent"),
  ]);
  const result = OFFER_RESULT_KEYS.find((key) => key === query.ergebnis && key !== "sent" && key !== "withdrawn") ?? null;
  const facts: Array<[string, string]> = [
    [t("detail.duration"), offer.duration ?? ""],
    [t("detail.format"), offer.formats.map((format) => t(`formats.${format}`)).join(", ")],
    [t("detail.audience"), offer.audience.map((audience) => t(`audience.${audience}`)).join(", ")],
    [t("detail.price"), offer.priceNote ?? t("detail.priceOnRequest")],
  ];

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      {offer.preview ? (
        <div className={`mb-6 ${notice("wait")}`} data-offer-preview>
          <p className="font-semibold">{t("detail.previewTitle")}</p>
          <p className="mt-1">{t("detail.previewText")}</p>
        </div>
      ) : null}

      <Link href="/unterstuetzung/angebote" className="mb-3 inline-flex min-h-8 items-center gap-1.5 text-small font-medium text-muted hover:text-action-ink">
        ← {t("detail.back")}
      </Link>

      <header className={`${NIGHT_PANEL} [overflow-wrap:anywhere]`} data-offer-hero>
        <p className="text-small font-semibold text-night-label">
          {[offer.area ? t(`areas.${offer.area}.name`) : null, offer.number !== null ? String(offer.number).padStart(2, "0") : null].filter(Boolean).join(" · ")}
        </p>
        <h1 className="mt-2 max-w-3xl text-display font-bold text-white">{offer.title}</h1>
        {offer.focus ? <p className="mt-2 text-heading text-night-text">{offer.focus}</p> : null}
        <p className="mt-4 max-w-2xl text-body text-white/90">{offer.summary}</p>
        {!offer.myOpenRequest ? (
          <a href="#anfrage" className={`mt-6 ${button("primary")}`}>
            {t("detail.requestTitle")}
          </a>
        ) : null}
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-8 [overflow-wrap:anywhere]">
          {offer.body ? (
            <section aria-labelledby="about-title">
              <h2 id="about-title" className="text-title font-semibold text-ink">
                {t("detail.about")}
              </h2>
              <p className="mt-3 whitespace-pre-line text-body leading-relaxed text-ink-soft">{offer.body}</p>
            </section>
          ) : null}

          {offer.leads.length ? (
            <section aria-labelledby="leads-title" data-offer-leads>
              <h2 id="leads-title" className="text-heading font-semibold text-ink">
                {t("detail.ledBy")}
              </h2>
              <ul className="mt-3 flex flex-wrap gap-4">
                {offer.leads.map((lead) => {
                  const photo = lead.photo ? photos.get(lead.userId) : undefined;
                  return (
                    <li key={lead.userId} className="flex items-center gap-3">
                      <ProfileAvatar
                        displayName={lead.name || "?"}
                        avatarId={photo?.avatarId ?? undefined}
                        imageUrl={photo?.avatarUrl ?? undefined}
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-full object-cover"
                        fallbackClassName="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-action text-small font-bold text-white"
                      />
                      <div>
                        <p className="text-body font-semibold text-ink">{lead.name}</p>
                        {lead.expert ? (
                          <Link href={`/fachleute/${lead.userId}`} className="text-small font-semibold text-action-ink underline-offset-4 hover:underline">
                            {t("detail.leadExpert")} →
                          </Link>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : (
            // Ohne eingetragene Leitung leitet Maria (wie auf der oeffentlichen Workshop-Seite) - kein leerer Platz.
            <section aria-labelledby="leads-title" data-offer-leads data-offer-lead-default>
              <h2 id="leads-title" className="text-heading font-semibold text-ink">
                {t("detail.ledBy")}
              </h2>
              <div className="mt-3 flex items-center gap-3">
                <Image src="/brand/maria.jpg" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-full object-cover" />
                <div>
                  <p className="text-body font-semibold text-ink">{psychologyPage.maria.name}</p>
                  <p className="text-small text-ink-soft">{psychologyPage.maria.role}</p>
                  <Link href={AUTHOR_PATH} className="text-small font-semibold text-action-ink underline-offset-4 hover:underline">
                    {psychologyPage.maria.more}
                  </Link>
                </div>
              </div>
            </section>
          )}

          <section id="anfrage" aria-labelledby="request-title" className="scroll-mt-24">
            <h2 id="request-title" className="text-title font-semibold text-ink">
              {t("detail.requestTitle")}
            </h2>
            {offer.myOpenRequest ? (
              <div className={`mt-3 ${notice("action")}`} data-offer-already-open>
                <p>{t("detail.alreadyOpen")}</p>
                <Link href="/unterstuetzung/anfragen#angebote" className="mt-2 inline-flex font-semibold text-action-ink underline underline-offset-2">
                  {t("detail.alreadyOpenCta")}
                </Link>
              </div>
            ) : (
              <>
                <p className="mt-1 text-body text-muted">{t("detail.requestIntro")}</p>
                {result ? (
                  <p role="alert" className={`mt-4 ${notice("alert")}`}>
                    {t(`results.${result}`)}
                  </p>
                ) : null}
                <form action={sendOfferRequestAction} className={`mt-4 grid gap-6 ${CARD}`} data-offer-request-form>
                  <input type="hidden" name="offerId" value={offer.id} />
                  <input type="hidden" name="slug" value={offer.slug} />

                  {teams.length || orgs.length ? (
                    <label className="grid gap-1.5">
                      <span className={FIELD_LABEL}>{t("detail.forLabel")}</span>
                      <select name="for" defaultValue="self" className={FIELD}>
                        <option value="self">{t("detail.forSelf")}</option>
                        {teams.length ? (
                          <optgroup label={t("detail.forTeam")}>
                            {teams.map((team) => (
                              <option key={team.id} value={`team:${team.id}`}>
                                {team.name}
                              </option>
                            ))}
                          </optgroup>
                        ) : null}
                        {orgs.length ? (
                          <optgroup label={t("detail.forProgram")}>
                            {orgs.map((org) => (
                              <option key={org.id} value={`program:${org.id}`}>
                                {org.name}
                              </option>
                            ))}
                          </optgroup>
                        ) : null}
                      </select>
                    </label>
                  ) : (
                    <input type="hidden" name="for" value="self" />
                  )}

                  <label className="grid gap-1.5">
                    <span className={FIELD_LABEL}>{t("detail.messageLabel")}</span>
                    <span className={FIELD_HINT}>{t("detail.messageHint")}</span>
                    <textarea name="message" required minLength={20} maxLength={OFFER_LIMITS.message} rows={5} className={FIELD} />
                  </label>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <fieldset>
                      <legend className={FIELD_LABEL}>{t("detail.formatLabel")}</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {PREFERRED_FORMATS.map((format) => (
                          <label key={format} className="cursor-pointer">
                            <input type="radio" name="format" value={format} defaultChecked={format === "either"} className="peer sr-only" />
                            <span className={CHOICE}>{t(`detail.formats.${format}`)}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <label className="grid content-start gap-1.5">
                      <span className={FIELD_LABEL}>{t("detail.sizeLabel")}</span>
                      <input type="number" name="groupSize" min={1} max={500} inputMode="numeric" className={`${FIELD} max-w-32`} />
                      <span className={FIELD_HINT}>{t("detail.sizeHint")}</span>
                    </label>
                  </div>

                  <p className={notice("neutral")}>{t("detail.privacy")}</p>

                  {/* Nutzungsbedingungen (20270706120000): einmal noetig vor der ersten Anfrage - als Haekchen hier. */}
                  {termsPending(terms) ? (
                    <div className="grid gap-1" data-request-terms>
                      <input type="hidden" name="termsVersion" value={terms.requiredVersion ?? ""} />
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
                      {t("detail.send")}
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>

        <aside className={`${CARD} lg:sticky lg:top-24`} data-offer-facts>
          <dl className="grid gap-4">
            {facts
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt className="text-small font-semibold text-ink">{label}</dt>
                  <dd className="mt-0.5 text-body text-ink-soft">{value}</dd>
                </div>
              ))}
          </dl>
        </aside>
      </div>

      <p className="mt-12 border-t border-line pt-5 text-small text-muted">{t("practiceNote")}</p>
    </main>
  );
}
