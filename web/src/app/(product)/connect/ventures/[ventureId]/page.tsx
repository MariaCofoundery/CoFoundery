import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ConnectPersonLink } from "@/features/connect/ConnectPersonLink";
import { requireConnectMember } from "@/features/connect/connectAccess";
import { getConnectProfilesByUserIds } from "@/features/connect/connectData";
import { getConnectVenture, getConnectVentures, ventureLogoUrl } from "@/features/connect/connectVentureData";
import { ThanksHeart } from "@/features/connect/thanks/ThanksBits";
import { UserText } from "@/features/ui/UserText";

/**
 * Die Seite eines Unternehmens.
 *
 * GEMELDET AM 21.09.2026: Im Highlight-Feld stand ein Unternehmen, und der
 * Klick fuehrte auf das Profil des Menschen. "Cool waere doch, dass man eben
 * auch auf diese kleine Unternehmensseite kommt." Es gab sie nicht - jeder Weg
 * zu einem Unternehmen endete bei seiner Inhaberin.
 *
 * DAS UNTERNEHMEN ZUERST, der Mensch danach. Das ist die Reihenfolge, um die es
 * geht: Wer auf ein Unternehmen klickt, will wissen, worum es geht und fuer wen
 * es ist - nicht zuerst, wer dahintersteht. Der Mensch steht deshalb unten,
 * vollstaendig verlinkt, und nicht statt der Sache.
 *
 * "FUER WEN IST DAS" IST DAS WICHTIGSTE FELD, so steht es auch im Formular:
 * Daran erkennt jemand beim Lesen, ob er jemanden kennt, fuer den das passt.
 * Deshalb steht es hier abgesetzt und nicht im Fliesstext.
 *
 * Wer das sehen darf, entscheidet die Policy auf network_ventures: Mitglieder
 * sehen jedes aktive Unternehmen eines aktiven Profils, die eigenen immer.
 * Nicht vorhanden, nicht aktiv, nicht erlaubt - dieselbe Antwort.
 */
export default async function ConnectVenturePage({
  params,
}: {
  params: Promise<{ ventureId: string }>;
}) {
  const { ventureId } = await params;
  const { client, user } = await requireConnectMember(`/connect/ventures/${ventureId}`);
  const t = await getTranslations("connect");

  const venture = await getConnectVenture(client, ventureId);
  if (!venture) notFound();

  const isOwn = venture.owner_user_id === user.id;
  // Ein verborgenes Unternehmen sieht nur die eigene Person - die Policy gibt
  // es heraus, hier wird es nur nicht Fremden gezeigt.
  if (venture.status !== "active" && !isOwn) notFound();

  const [owners, siblings] = await Promise.all([
    getConnectProfilesByUserIds(client, [venture.owner_user_id]),
    getConnectVentures(client, venture.owner_user_id),
  ]);
  const owner = owners.get(venture.owner_user_id) ?? null;
  const others = siblings.filter(
    (entry) => entry.id !== venture.id && (entry.status === "active" || isOwn)
  );

  const logo = ventureLogoUrl(venture);
  const card = "rounded-3xl border border-slate-200 bg-white p-5 sm:p-6";

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <Link
        href="/connect/ventures"
        className="inline-flex min-h-11 items-center text-small font-semibold text-muted hover:text-ink"
      >
        ← {t("tabs.ventures")}
      </Link>

      <header className="mt-4 brand-panel flex flex-col gap-4 rounded-panel p-6 sm:flex-row sm:items-start sm:p-8">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            alt=""
            className="h-16 w-16 shrink-0 rounded-card border border-white/40 bg-surface object-contain"
          />
        ) : null}
        <div className="min-w-0">
          <h1 className="text-title font-bold text-balance md:text-display">{venture.name}</h1>
          {venture.role_label ? (
            <p className="mt-2 text-small text-white">
              {t("ventures.roleLabel")}: {venture.role_label}
            </p>
          ) : null}
        </div>
        {isOwn ? (
          <Link
            href={`/connect/ventures/mine?edit=${venture.id}`}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-surface px-4 text-small font-semibold text-action-ink sm:ml-auto"
          >
            {t("actions.edit")}
          </Link>
        ) : (
          <ThanksHeart userId={venture.owner_user_id} via="venture" viaId={venture.id} label={t("thanks.heartButton")} hint={t("thanks.heartHint")} />
        )}
      </header>

      <section className={`${card} mt-6`}>
        <h2 className="text-xs font-semibold text-muted">
          {t("ventures.whatItDoes")}
        </h2>
        <p className="mt-2 whitespace-pre-line text-body text-ink-soft">
          <UserText text={venture.what_it_does} />
        </p>
      </section>

      {/* Abgesetzt, mit dem Rahmen, den das Formular schon benutzt: Das ist das
          Feld, an dem jemand erkennt, ob er jemanden kennt, fuer den das passt. */}
      <section className="mt-4 rounded-card border border-l-4 border-line border-l-violet-400 bg-surface p-5 sm:p-6">
        <h2 className="text-xs font-semibold text-action-ink">
          {t("ventures.audience")}
        </h2>
        <p className="mt-2 whitespace-pre-line text-body text-ink-soft">
          <UserText text={venture.audience} />
        </p>
      </section>

      {venture.motivation ? (
        <section className={`${card} mt-4`}>
          <h2 className="text-xs font-semibold text-muted">
            {t("ventures.motivation")}
          </h2>
          <p className="mt-2 whitespace-pre-line text-body text-ink-soft">
            <UserText text={venture.motivation} />
          </p>
        </section>
      ) : null}

      {venture.website ? (
        <a
          href={venture.website}
          target="_blank"
          rel="noreferrer noopener"
          title={t("ventures.openLinkHint")}
          className="mt-4 inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-small font-semibold text-action-ink hover:bg-page"
        >
          {t("ventures.openWebsite")}
        </a>
      ) : null}

      {/* ------------------------------------------------------------------
          Der Mensch dahinter - unten und nicht oben. Ohne ihn waere das ein
          Handelsregistereintrag; vor der Sache waere es das falsche Thema.
          ------------------------------------------------------------------ */}
      {owner ? (
        <section className="mt-8 border-t border-line pt-6">
          <h2 className="text-xs font-semibold text-muted">
            {t("ventures.personBehind")}
          </h2>
          <ConnectPersonLink
            userId={owner.user_id}
            name={owner.display_name}
            profile={owner}
            headline={owner.headline}
            className="mt-3 rounded-card border border-line p-4 transition hover:border-violet-300"
            nameClassName="font-semibold text-slate-900"
            headlineClassName="text-sm text-slate-600"
          />

          {others.length > 0 ? (
            <div className="mt-4">
              <p className="text-xs font-semibold text-muted">
                {t("ventures.alsoByPerson")}
              </p>
              <ul className="mt-2 grid gap-1">
                {others.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      href={`/connect/ventures/${entry.id}`}
                      className="text-small font-medium text-action-ink hover:underline"
                    >
                      {entry.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
