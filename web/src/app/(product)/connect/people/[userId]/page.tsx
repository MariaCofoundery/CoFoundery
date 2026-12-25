import { getConnectValues } from "@/features/values/valuesData";
import { PersonDoors } from "@/features/connect/doors/PersonDoors";
import { listDoorsOf } from "@/features/connect/doors/doorsData";
import { valueName } from "@/features/values/valuesModel";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ConnectAvatar } from "@/features/connect/ConnectAvatar";
import { requireConnectMember } from "@/features/connect/connectAccess";
import {
  getActiveConnectListingsByOwner,
  getActiveConnectProblemsByAuthor,
  getConnectPerson,
} from "@/features/connect/connectPeopleData";
import { getConnectVentures, ventureLogoUrl } from "@/features/connect/connectVentureData";
import { HeartBadge, ProfileThanksList, ThanksHeart } from "@/features/connect/thanks/ThanksBits";
import { hasHeart, listProfileThanks } from "@/features/connect/thanks/thanksData";
import { UserText } from "@/features/ui/UserText";
import { reportHref } from "@/features/moderation/reportTarget";
import { ShortProfileCard } from "@/features/strengths/ShortProfileCard";
import { getShortProfile } from "@/features/strengths/shortProfileData";
import { getExpertProfileView, isVisibleExpert } from "@/features/experts/profileData";
import { button, CARD } from "@/features/ui/design";

/**
 * Die Profilseite eines Mitglieds.
 *
 * DER FEHLENDE RAUM. Bis zum 21.09.2026 gab es nur die OEFFENTLICHE Seite
 * unter /connect/p/<slug> - und die existiert nur, wenn jemand seine
 * Sichtbarkeit ausdruecklich auf oeffentlich gestellt hat. Wer auf "nur im
 * Netzwerk" stand, war im Produkt als Profil nirgends zu sehen: In der Liste
 * stand statt eines Links ein grauer Hinweis.
 *
 * Und hier laufen die Faeden zusammen, die vorher nebeneinander lagen: Von
 * einem Menschen zu seinen Unternehmen, seinen Anzeigen und seinem Ungeloesten.
 * Vorher fuehrte von keinem dieser Dinge ein Weg zu den anderen.
 *
 * WER DAS SEHEN DARF, entscheidet die Datenbank und nicht diese Seite: Die
 * Policy auf network_profiles gibt Mitgliedern jedes AKTIVE Profil heraus. Wer
 * nicht gesehen werden will, laesst sein Profil im Entwurf - dann steht es
 * auch in keiner Liste. "Nur im Netzwerk" heisst damit endlich, was es sagt.
 *
 * Gibt es das Profil nicht, ist es nicht aktiv oder darf man es nicht sehen,
 * kommt dieselbe Antwort: nicht gefunden. Drei Faelle zu unterscheiden waere
 * eine Auskunft darueber, wer hier Mitglied ist.
 *
 * Fachleute (25.12.2026): Ist die Person bei den Fachleuten aufgenommen und fuer die betrachtende Person sichtbar
 * (get_expert_profile), steht unter dem Kopf ein Hinweis mit Link zum Fachleute-Profil. Ein Profil, zwei Teile -
 * selbst erklaerte Rollen wie "Teilt Fachwissen" sind etwas anderes als die Aufnahme durch Maria.
 */
export default async function ConnectPersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { userId } = await params;
  const { client, user } = await requireConnectMember(`/connect/people/${userId}`);
  const t = await getTranslations("connect");
  const tReport = await getTranslations("moderation.safety.report");
  const tValues = await getTranslations("profile.values");

  const person = await getConnectPerson(client, userId);
  if (!person) notFound();

  const isOwn = person.user_id === user.id;
  const thankedNow = (await searchParams).thanked === "1";
  const [heart, profileThanks] = await Promise.all([hasHeart(client, userId), listProfileThanks(client, userId)]);
  // Das Kurzprofil gibt die Zeilensicherheit nur heraus, wenn die Person das Teilen im Netzwerk eingeschaltet hat (oder es die eigene Karte ist).
  const shortProfile = await getShortProfile(client, userId);
  const [ventures, listings, problems, connectValues, expertView] = await Promise.all([
    getConnectVentures(client, userId),
    getActiveConnectListingsByOwner(client, userId),
    getActiveConnectProblemsByAuthor(client, userId),
    getConnectValues(client, userId),
    getExpertProfileView(client, userId).catch(() => null),
  ]);
  const expert = isVisibleExpert(expertView) ? expertView : null;

  // Verborgene Unternehmen sieht nur die eigene Person - das entscheidet die
  // Policy. Hier wird nur nicht gezeigt, was sie nicht herausgibt.
  const visibleVentures = ventures.filter((venture) => venture.status === "active" || isOwn);

  const card = "rounded-[24px] border border-[#e4e2f0] bg-white p-6";
  const BTN_PRIMARY = "inline-flex min-h-11 items-center justify-center rounded-control bg-action px-[18px] text-body font-semibold text-white hover:bg-action-strong";
  const BTN_QUIET = "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#f1f0f7] px-[18px] text-[15px] font-semibold text-[#0b1f3a] hover:bg-[#e9e7f4]";
  const BTN_ON_BRAND = "inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-white px-[18px] text-[15px] font-semibold text-[#4a2fb8] sm:ml-auto";
  const LABEL = "text-smallall font-semibold text-[#5f5e7a]";

  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <Link
        href="/connect/people"
        className="inline-flex min-h-11 items-center text-small font-semibold text-muted hover:text-ink"
      >
        ← {t("tabs.people")}
      </Link>

      {thankedNow ? <p role="status" className="mt-4 rounded-card bg-emerald-50 p-4 text-small text-emerald-900">{t("thanks.thankedOk")}</p> : null}

      <header className="brand-panel relative mt-4 flex flex-col gap-4 overflow-hidden rounded-panel px-6 py-8 sm:flex-row sm:items-center sm:px-9">
        <ConnectAvatar
          profile={person}
          displayName={person.display_name}
          className="h-[88px] w-[88px] shrink-0 rounded-full border-2 border-white/60 object-cover"
        />
        <div className="min-w-0">
          <h1 className="sm:text-[34px] text-title font-bold text-balance md:text-display">
            {person.display_name}
          </h1>
          {heart ? <p className="mt-1.5"><HeartBadge label={t("thanks.heart")} /></p> : null}
          {person.headline ? (
            <p className="mt-1.5 text-base leading-7 text-white opacity-95">{person.headline}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-white">
            {person.location_region ? <span>{person.location_region}</span> : null}
            {person.remote_mode ? <span>{t(`remote.${person.remote_mode}`)}</span> : null}
            {person.network_roles.map((role) => (
              <span key={role}>{t(`roles.${role}`)}</span>
            ))}
          </div>
        </div>
        {isOwn ? (
          <Link
            href="/connect/profile"
            className={BTN_ON_BRAND}
          >
            {t("actions.edit")}
          </Link>
        ) : (
          /* Seit dem 21.09.2026 geht das auch ohne Anzeige. Der Knopf steht
             oben und nicht am Ende der Seite: Er ist der Grund, warum man hier
             ist. */
          <div className="flex shrink-0 items-center gap-2 sm:ml-auto">
            <ThanksHeart userId={person.user_id} via="person" label={t("thanks.heartButton")} hint={t("thanks.heartHint")} />
            <Link
              href={`/connect/people/${person.user_id}/contact`}
              className={BTN_ON_BRAND.replace("sm:ml-auto", "")}
            >
              {t("contact.cta")}
            </Link>
          </div>
        )}
      </header>

      {expert ? (
        <section className={`mt-4 flex flex-wrap items-center justify-between gap-4 ${CARD}`} data-connect-expert-badge>
          <div className="min-w-0">
            <p className="text-body font-semibold text-ink">{t("experts.badge")}</p>
            <p className="mt-1 text-small text-ink-soft">{t("experts.badgeText")}</p>
          </div>
          <Link href={`/fachleute/${person.user_id}`} className={button("secondary", "sm")}>
            {t("experts.badgeCta")}
          </Link>
        </section>
      ) : null}

      {person.bio ? (
        <section className={`${card} mt-6`}>
          <p className="whitespace-pre-line text-base leading-[1.65] text-ink"><UserText text={person.bio} /></p>
        </section>
      ) : null}

      {shortProfile && (shortProfile.tagline || shortProfile.strengths.length > 0 || shortProfile.seeks || shortProfile.offers) ? (
        <div className="mt-4">
          <ShortProfileCard profile={shortProfile} name={person.display_name} />
        </div>
      ) : null}

      <ProfileThanksList items={profileThanks} t={t} label={t("thanks.profileTitle")} />

      {connectValues.length > 0 ? (
        <section className={`${card} mt-4`} aria-label={tValues("connectTitle")}>
          <h2 className={LABEL}>{tValues("connectTitle")}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {connectValues.map((value, index) => <li key={index} className="rounded-full bg-violet-50 px-3 py-1 text-small font-semibold text-violet-900">{valueName(value, (key) => tValues(`names.${key}`))}</li>)}
          </ul>
        </section>
      ) : null}

      {person.expertise.length || person.industries.length ? (
        <section className={`${card} mt-4`}>
          <h2 className={LABEL}>
            {t("people.expertiseTitle")}
          </h2>
          <p className="mt-2 text-body leading-7 text-ink">
            {[...person.expertise, ...person.industries].join(" · ")}
          </p>
        </section>
      ) : null}

      {/* Wofuer die Person offen ist, und wie sie angesprochen werden moechte -
          das ist der Teil, der aus einem Verzeichnis ein Netzwerk macht. */}
      {person.open_to_formats.length || person.contact_note ? (
        <section className={`${card} mt-4`}>
          <h2 className={LABEL}>
            {t("people.openToTitle")}
          </h2>
          {person.open_to_formats.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {person.open_to_formats.map((format) => (
                <span
                  key={format}
                  className="rounded-full bg-[#efeafd] px-2.5 py-0.5 text-small font-semibold text-action-ink"
                >
                  {t(`profile.openTo.${format}`)}
                </span>
              ))}
            </div>
          ) : null}
          {person.contact_note ? (
            <p className="mt-3 text-body text-ink-soft">{person.contact_note}</p>
          ) : null}
        </section>
      ) : null}

      {/* Tueren: wen diese Person erreichen kann, jede mit "Vorstellung anfragen". */}
      {!isOwn ? <PersonDoors userId={person.user_id} doors={await listDoorsOf(client, person.user_id)} card={card} label={LABEL} /> : null}

      {/* -------------------------------------------------------------------
          Die Unternehmen. Auf der Personenkarte stand bisher "2 Unternehmen"
          ohne einen Weg dorthin.
          ------------------------------------------------------------------- */}
      {visibleVentures.length ? (
        <section className="mt-8">
          <h2 className="text-2xl font-semibold tracking-tight text-ink">{t("ventures.ofPersonTitle")}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {visibleVentures.map((venture) => {
              const logo = ventureLogoUrl(venture);
              return (
                <article key={venture.id} className={card}>
                  <div className="flex items-center gap-3">
                    {logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logo}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-control object-cover"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-semibold text-ink">
                        <Link href={`/connect/ventures/${venture.id}`} className="hover:underline">
                          {venture.name}
                        </Link>
                      </h3>
                      {venture.role_label ? (
                        <p className="truncate text-xs text-muted">{venture.role_label}</p>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-3 text-body text-ink-soft">{venture.what_it_does}</p>
                  {venture.website ? (
                    <a
                      href={venture.website}
                      target="_blank"
                      rel="noreferrer noopener"
                      title={t("ventures.openLinkHint")}
                      className="mt-3 inline-flex min-h-11 items-center text-small font-semibold text-[#6d49e0] hover:underline"
                    >
                      {t("ventures.openWebsite")}
                    </a>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------------
          Anzeigen und Ungeloestes - der Weg, auf dem man wirklich in Kontakt
          kommt. Solange eine Kontaktanfrage an eine Anzeige gebunden ist, ist
          das hier der einzige; deshalb steht es nicht kleingedruckt.
          ------------------------------------------------------------------- */}
      {listings.length ? (
        <section className="mt-8">
          <h2 className="text-2xl font-semibold tracking-tight text-ink">{t("people.listingsTitle")}</h2>
          <div className="mt-3 grid gap-3">
            {listings.map((listing) => (
              <article key={listing.id} className={`${card} flex flex-wrap items-center gap-4`}>
                <div className="min-w-0 flex-1">
                  <p className={LABEL}>
                    {t(`directions.${listing.direction}`)} · {t(`categories.${listing.category}`)}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-ink">{listing.title}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/connect/listings/${listing.id}`}
                    className={BTN_QUIET}
                  >
                    {t("actions.details")}
                  </Link>
                  {!isOwn ? (
                    <Link
                      href={`/connect/listings/${listing.id}/contact`}
                      className={BTN_PRIMARY}
                    >
                      {t("contact.cta")}
                    </Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {problems.length ? (
        <section className="mt-8">
          <h2 className="text-2xl font-semibold tracking-tight text-ink">{t("people.problemsTitle")}</h2>
          <div className="mt-3 grid gap-3">
            {problems.map((problem) => (
              <article key={problem.id} className={`${card} flex flex-wrap items-center gap-4`}>
                <div className="min-w-0 flex-1">
                  <p className={LABEL}>
                    {t(`problems.intents.${problem.author_intent}`)}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-ink">{problem.title}</h3>
                </div>
                <Link
                  href={`/connect/problems/${problem.id}`}
                  className={BTN_QUIET}
                >
                  {t("actions.details")}
                </Link>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {/* Der Satz "noch nicht erreichbar" stand hier bis zum 21.09.2026 und
          ist mit dem direkten Kontakt weggefallen - wer nichts eingestellt
          hat, ist jetzt trotzdem ansprechbar. */}

      {/* Melden (Etappe 2, Schritt 2): leise am Ende, nicht neben Kontakt und Herz. */}
      {!isOwn ? (
        <p className="mt-10 text-right">
          <Link href={reportHref("profil", person.user_id, `/connect/people/${person.user_id}`)} className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
            {tReport("link")}
          </Link>
        </p>
      ) : null}
    </main>
  );
}
