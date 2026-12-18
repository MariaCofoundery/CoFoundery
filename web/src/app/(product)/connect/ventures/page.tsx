import { ConnectPagination } from "@/features/connect/ConnectPagination";
import { CONNECT_PAGE_SIZE } from "@/features/connect/connectBrowsePage";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ThanksHeart } from "@/features/connect/thanks/ThanksBits";
import { requireConnectMember } from "@/features/connect/connectAccess";
import { getConnectProfilesByUserIds } from "@/features/connect/connectData";
import { getActiveConnectVentures, ventureLogoUrl } from "@/features/connect/connectVentureData";
import { ConnectPersonLink } from "@/features/connect/ConnectPersonLink";

/**
 * Die Unternehmen im Netzwerk.
 *
 * GEBAUT AM 21.09.2026. Bis dahin gab es Unternehmen nur als EIGENE, unter
 * dieser Adresse - eine Verwaltungsseite, die jetzt unter /connect/ventures/mine
 * liegt, wo sie hingehoert (sie steht in der Navigation der eigenen Sachen).
 * Hier war nichts: Auf einer Personenkarte stand "2 Unternehmen", und es
 * fuehrte kein einziger Weg dorthin.
 *
 * JEDES UNTERNEHMEN ZEIGT SEINEN MENSCHEN. Das ist der Punkt: Ein Verzeichnis
 * von Firmen waere ein Handelsregister. Was hier entsteht, ist ein Netzwerk -
 * also steht an jedem Eintrag, wer dahinter steht, und ein Klick fuehrt zu ihm.
 *
 * Sortiert nach Aktualitaet, nie nach Passung - dieselbe Linie wie bei den
 * Menschen und am Problembrett: Sobald sortiert wird, ist es eine Rangliste.
 */
export default async function ConnectVentureDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [t, params] = await Promise.all([getTranslations("connect"), searchParams]);
  const { client, user } = await requireConnectMember("/connect/ventures");

  const term = (params.q ?? "").trim();
  const venturesRows = await getActiveConnectVentures(client, term, params.page);
  const ventures = venturesRows.slice(0, CONNECT_PAGE_SIZE);

  // Der Mensch zu jedem Unternehmen, in einer Abfrage statt einer je Karte.
  // getConnectProfilesByUserIds gibt bereits eine Map zurueck.
  const ownerByUserId = await getConnectProfilesByUserIds(
    client,
    [...new Set(ventures.map((venture) => venture.owner_user_id))]
  );

  const card = "rounded-3xl border border-slate-200 bg-white p-5 sm:p-6";

  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <header className="brand-panel rounded-panel p-6 sm:p-8">
        <h1 className="mt-2 text-title font-bold text-balance md:text-display">
          {t("ventures.directoryTitle")}
        </h1>
        <p className="mt-3 max-w-2xl leading-7 text-white">{t("ventures.directoryText")}</p>
      </header>

      <form method="get" className="mt-5 flex flex-wrap gap-2">
        <input
          type="search"
          name="q"
          defaultValue={term}
          placeholder={t("ventures.searchPlaceholder")}
          aria-label={t("ventures.searchPlaceholder")}
          className="min-h-11 min-w-0 flex-1 rounded-full border border-line px-4 text-small"
        />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-small font-semibold text-ink-soft hover:bg-page"
        >
          {t("filters.apply")}
        </button>
      </form>

      {ventures.length === 0 ? (
        <section className={`${card} mt-6 text-center`}>
          <h2 className="text-lg font-semibold text-ink">
            {term ? t("ventures.emptySearch") : t("ventures.emptyDirectory")}
          </h2>
          {term ? <Link href="/connect/ventures" className="mt-4 inline-flex min-h-11 items-center rounded-full border px-5 text-small">{t("empty.reset")}</Link> : null}
          <p className="mt-2 text-small text-muted">{t("ventures.emptyDirectoryText")}</p>
          <Link
            href="/connect/ventures/mine"
            className="mt-4 inline-flex min-h-11 items-center rounded-full border border-line px-5 text-small font-semibold text-ink-soft hover:bg-page"
          >
            {t("ventures.addOwn")}
          </Link>
        </section>
      ) : (
        <section aria-label={t("ventures.directoryTitle")} className="mt-6 grid gap-4 md:grid-cols-2">
          {ventures.map((venture) => {
            const owner = ownerByUserId.get(venture.owner_user_id);
            const logo = ventureLogoUrl(venture);
            return (
              <article key={venture.id} className={card}>
                <div className="flex items-start gap-3">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logo}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-card border border-line object-contain"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-lg font-semibold text-ink">
                      <Link href={`/connect/ventures/${venture.id}`} className="hover:underline">
                        {venture.name}
                      </Link>
                    </h2>
                    {venture.role_label ? (
                      <p className="truncate text-small text-muted">{venture.role_label}</p>
                    ) : null}
                  </div>
                  {venture.owner_user_id !== user.id ? <ThanksHeart userId={venture.owner_user_id} via="venture" viaId={venture.id} label={t("thanks.heartButton")} hint={t("thanks.heartHint")} /> : null}
                </div>

                <p className="mt-3 line-clamp-3 break-words text-body text-ink-soft">{venture.what_it_does}</p>
                {venture.audience ? (
                  <p className="mt-2 line-clamp-2 break-words text-body text-muted">
                    {t("ventures.audienceLabel")}: {venture.audience}
                  </p>
                ) : null}

                {/* Die Karte kuerzt die Texte - dann muss der Weg zum ganzen
                    Eintrag sichtbar sein. Bis 29.10.2026 war der Name der einzige
                    Link; wer den Text nicht ganz sah, fand den Weg nicht. */}
                <Link
                  href={`/connect/ventures/${venture.id}`}
                  className="mt-3 inline-flex min-h-11 items-center text-small font-semibold text-action-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  {t("ventures.openDetails")}
                </Link>

                {/* Der Mensch dahinter - ohne ihn waere das ein Handelsregister. */}
                {owner ? (
                  <div className="mt-4 border-t border-line pt-4">
                    <ConnectPersonLink userId={owner.user_id} name={owner.display_name} profile={owner} headline={owner.headline} />
                  </div>
                ) : null}

                {venture.website ? (
                  <a
                    href={venture.website}
                    target="_blank"
                    rel="noreferrer noopener"
                    title={t("ventures.openLinkHint")}
                    className="mt-3 inline-flex min-h-11 items-center text-small font-semibold text-action-ink hover:underline"
                  >
                    {t("ventures.openWebsite")}
                  </a>
                ) : null}
              </article>
            );
          })}
        </section>
      )}
    <ConnectPagination path="/connect/ventures" filters={params} count={venturesRows.length} />
</main>
  );
}
