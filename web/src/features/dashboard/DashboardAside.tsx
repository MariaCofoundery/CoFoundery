import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { alignPartHref } from "@/features/align/alignModel";
import { button } from "@/features/ui/design";
import { NewsletterAsk, type NewsletterState } from "@/features/newsletter/NewsletterAsk";

export type ProfileParts = { work: boolean; can: boolean; strengths: boolean; direction: boolean };

export type StandTeam = {
  id: string;
  name: string;
  setup: { total: number; settled: number; awaitingConfirmation: number } | null;
  everyday: boolean;
  testProjectClosed: boolean;
};

const BOX = "rounded-card border border-line bg-surface px-5 py-5 sm:px-[22px]";
const CHIP_LINK = "inline-flex min-h-9 items-center rounded-full bg-surface px-3 text-small font-semibold text-action-ink hover:bg-action-soft";
// Titel in den Feldern: normal geschrieben, kein gesperrtes Label (Stilregeln v2).
const BOX_TITLE = "text-body font-semibold text-ink";

/**
 * Die leise Spalte neben dem naechsten Schritt. Alles hier ist freiwillig:
 * nichts davon ist eine Aufgabe, nichts wird hervorgehoben.
 *
 *   Dein Stand        Welche Profilteile fertig sind, und fuer das gewaehlte
 *                     Team, was vereinbart ist - Zahlen als Tatsachen, ohne
 *                     "von", ohne Balken.
 *   Naechstes Gespraech  Eine Frage aus dem eigenen Teambericht.
 *   Ohne Team         Einladen und Find, statt eines leeren Stands.
 */
export async function DashboardAside({
  parts,
  team,
  otherTeams,
  conversation,
  showInvite = true,
  setupOpen = false,
  newsletter = null,
  className = "",
  waiting = null,
}: {
  parts: ProfileParts;
  team: StandTeam | null;
  otherTeams: { id: string; name: string }[];
  conversation: { label: string; question: string } | null;
  /** Ist "Co-Founder einladen" schon der naechste Schritt, steht es hier nicht noch einmal. */
  showInvite?: boolean;
  /** Das Profil-Setup hat noch offene Schritte: ein stiller Link dorthin. */
  setupOpen?: boolean;
  /** Platz im Raster der Startseite (Entwurf 17.11.2026). */
  className?: string;
  /** "Wartet auf dich": steht als letzter Abschnitt im getoenten Feld. */
  waiting?: React.ReactNode;
  /** Stand des Newsletters; null = Karte nicht zeigen (bestaetigt: nichts mehr zu fragen). */
  newsletter?: NewsletterState | null;
}) {
  const t = await getTranslations("dashboard.start");
  const tDash = await getTranslations("dashboard");
  const keys = ["work", "can", "strengths", "direction"] as const;
  const done = keys.filter((key) => parts[key]).map((key) => t(`stand.parts.${key}`));
  const open = keys.filter((key) => !parts[key]).map((key) => t(`stand.parts.${key}`));
  const teamPath = team ? `/teams/${encodeURIComponent(team.id)}` : null;
  // Jeder offene Teil fuehrt direkt dorthin (statt eines allgemeinen "Zum Profil").
  const openParts = keys.filter((key) => !parts[key]);

  return (
    <aside aria-label={t("stand.title")} className={`flex min-w-0 flex-col gap-5 ${className}`}>
      <div className="rounded-panel bg-action-soft p-5 sm:p-[22px]" data-dashboard-panel>
        <section aria-labelledby="dashboard-stand-title">
          <div className="flex items-center gap-3.5">
            <Image src="/brand/mia.png" alt="" width={203} height={286} className="h-[76px] w-auto shrink-0 rounded-control border border-white/80 shadow-card" />
            <div className="min-w-0">
              <h2 id="dashboard-stand-title" className={BOX_TITLE}>{t("stand.title")}</h2>
              <p className="mt-0.5 text-heading font-semibold text-ink">{open.length === 0 ? t("stand.profileAllDone") : t("stand.openCount", { count: open.length })}</p>
            </div>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {keys.map((key) => (
              <li key={key}>
                {parts[key] ? (
                  <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ok-soft px-3 text-small font-semibold text-ok">
                    <span aria-hidden="true">✓</span>{t(`stand.parts.${key}`)}
                    <span className="sr-only"> – {t("stand.partDone")}</span>
                  </span>
                ) : (
                  <Link href={alignPartHref(key, "open")} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-action/40 px-3 text-small font-semibold text-action-ink hover:bg-surface/70">
                    <span aria-hidden="true">○</span>{t(`stand.parts.${key}`)}
                    <span className="sr-only"> – {t("stand.partOpen")}</span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 flex flex-wrap items-center gap-x-4">
            {setupOpen ? <Link href="/welcome/profil" className="inline-flex min-h-11 items-center text-body font-semibold text-action-ink hover:underline">{t("stand.setupProfile")}</Link> : null}
            <Link href="/me/profile" className="inline-flex min-h-11 items-center text-body text-action-ink hover:underline">{t("stand.toProfile")}</Link>
            <Link href="/fragebogen" className="inline-flex min-h-11 items-center text-body text-action-ink hover:underline">{t("stand.allQuestionnaires")}</Link>
          </p>
        </section>

        {team ? (
          <>
            <hr className="my-4 border-action/15" />
            <section aria-labelledby="dashboard-team-title" data-dashboard-team>
              <h2 id="dashboard-team-title" className={BOX_TITLE}>{t("stand.teamTitle")}</h2>
              <Link href={teamPath!} className="mt-2.5 flex items-center gap-3 rounded-xl py-1 hover:bg-white/60">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-heading font-semibold text-action-ink">{team.name.trim()[0]?.toUpperCase() ?? "T"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-heading font-semibold text-ink">{team.name}</span>
                  <span className="block text-small text-muted">
                    {team.everyday
                      ? [t("stand.teamAllSettled"), team.testProjectClosed ? t("stand.testProjectClosed") : null].filter(Boolean).join(" · ")
                      : team.setup
                        ? [
                            t("stand.teamSettled", { settled: team.setup.settled }),
                            team.setup.awaitingConfirmation > 0 ? t("stand.teamAwaiting", { count: team.setup.awaitingConfirmation }) : null,
                          ]
                            .filter(Boolean)
                            .join(", ")
                        : null}
                  </span>
                </span>
                <span aria-hidden="true" className="text-heading text-muted">&rsaquo;</span>
              </Link>
              {team.everyday ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-small font-semibold text-muted">{t("stand.maybe")}</span>
                  <Link href={`${teamPath}/finanzierung`} className={CHIP_LINK}>{t("stand.financing")}</Link>
                  <Link href={`${teamPath}/zielkonflikte`} className={CHIP_LINK}>{t("stand.tradeoffs")}</Link>
                </div>
              ) : null}
              {otherTeams.length > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-small font-semibold text-muted">{t("stand.otherTeams")}</span>
                  {otherTeams.map((other) => (
                    <Link key={other.id} href={`/dashboard?team=${encodeURIComponent(other.id)}`} className={CHIP_LINK}>{other.name}</Link>
                  ))}
                </div>
              ) : null}
            </section>
          </>
        ) : null}

        {waiting ? (<><hr className="my-4 border-action/15" />{waiting}</>) : null}
      </div>

      {conversation && teamPath ? (
        <section aria-labelledby="dashboard-talk-title" className="rounded-card border border-line bg-surface px-5 py-5 sm:px-[22px]">
          <h2 id="dashboard-talk-title" className={BOX_TITLE}>{t("talk.title")}</h2>
          <p className="mt-2 text-lead text-ink">{conversation.question}</p>
          <p className="mt-2 text-small text-muted">{t("talk.from", { label: conversation.label })}</p>
          <Link href={`${teamPath}/workstyle`} className="mt-1 inline-flex min-h-10 items-center text-body text-action-ink hover:underline">{t("talk.link")}</Link>
        </section>
      ) : null}

      {!team ? (
        <>
          {showInvite ? (
          <section aria-labelledby="dashboard-solo-invite" className={BOX}>
            <h2 id="dashboard-solo-invite" className={BOX_TITLE}>{t("solo.inviteTitle")}</h2>
            <p className="mt-2 text-body text-ink-soft">{t("solo.inviteText")}</p>
            <Link href="/invite/new" className={button("secondary", "md", "mt-4")}>{t("solo.inviteCta")}</Link>
          </section>
          ) : null}
          <section aria-labelledby="dashboard-solo-find" className={BOX}>
            <h2 id="dashboard-solo-find" className={BOX_TITLE}>{t("solo.findTitle")}</h2>
            <p className="mt-2 text-body text-ink-soft">{t("solo.findText")}</p>
            <Link href="/discovery" className="mt-1 inline-flex min-h-10 items-center text-body text-action-ink hover:underline">{t("solo.findCta")}</Link>
          </section>
        </>
      ) : null}
          {newsletter && newsletter !== "confirmed" ? <NewsletterAsk state={newsletter} source="dashboard" returnTo="/dashboard" t={tDash} /> : null}
    </aside>
  );
}
