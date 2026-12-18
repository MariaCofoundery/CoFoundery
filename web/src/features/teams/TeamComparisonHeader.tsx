import { getTranslations } from "next-intl/server";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { TeamPageHeader } from "@/features/teams/TeamPageHeader";
import type { FounderTeamMemberSummary } from "@/features/teams/founderTeamHomebaseModel";

type Active = "venture" | "workstyle" | "tradeoffs";

/**
 * Kopf der Vergleichsseiten im Team (Venture Alignment, Werte & Zielkonflikte).
 *
 * Wie im Entwurf „5 · Teamvergleich": oben wo man ist (Team · Teamvergleich),
 * die Frage als Titel, rechts wer dabei ist und dass alle dasselbe sehen, und
 * darunter die vier Ansichten des Vergleichs. Der Hinweis „Alle haben
 * freigegeben" steht nur, wenn der Vergleich wirklich bereit ist - die
 * Datenbank liefert ihn nur dann, und zwar erst, wenn alle aktuellen Mitglieder
 * abgegeben und geteilt haben.
 *
 * Im Druck bleibt nur die Zeile mit dem Titel stehen - Zurueck-Link, Status
 * und Reiter nicht.
 */
export async function TeamComparisonHeader({
  teamId,
  teamLabel,
  title,
  active,
  members,
  allShared,
  badge,
  intro,
  children,
}: {
  teamId: string;
  teamLabel: string | null;
  title: string;
  active: Active;
  members: FounderTeamMemberSummary[];
  allShared: boolean;
  /** „Beta": steht neben der Zeile ueber dem Titel. */
  badge?: string;
  /** Mit Einleitung steht der Titel in der Marken-Flaeche - wie auf den uebrigen Teamseiten (Werte, Staerken, Faehigkeiten). */
  intro?: string;
  /** Aktionen direkt unter den Reitern (PDF, ausfuehrliche Fassung ...). */
  children?: React.ReactNode;
}) {
  const t = await getTranslations("teams.comparison");
  return (
    <header>
      {/* Dieselbe Kopfleiste wie auf allen Teamseiten: Zurueck, Teamreiter, "Mehr" - nicht mehr eine eigene zweite Leiste. */}
      <TeamPageHeader teamId={teamId} active={active} title={title} teamLabel={teamLabel} hideTitle />
      {intro ? (
        <>
          <section className="brand-panel mt-5 rounded-panel p-6 sm:p-8">
            {badge ? <p className="mb-2"><span className="rounded-full border border-white/60 px-2.5 py-0.5 text-micro font-semibold text-white">{badge}</span></p> : null}
            <h1 className="text-title font-bold text-balance md:text-display">{title}</h1>
            <p className="mt-3 max-w-2xl text-lead text-night-text">{intro}</p>
          </section>
        </>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-5">
        {intro ? null : <div className="min-w-0">
          <p className="text-small font-medium text-muted">
            {teamLabel ? `${teamLabel} · ` : ""}
            {t("eyebrow")}
            {badge ? (
              <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-micro text-muted">{badge}</span>
            ) : null}
          </p>
          <h1 className="mt-1 text-title font-bold text-balance md:text-display">{title}</h1>
        </div>}
        {allShared && members.length > 0 ? (
          <div className="ws-no-print flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3">
            <ul className="flex -space-x-2">
              {members.map((member, index) => (
                <li key={member.userId}>
                  <ProfileAvatar
                    displayName={member.displayName ?? String(index + 1)}
                    avatarId={member.avatarId}
                    imageUrl={member.avatarUrl}
                    alt={member.displayName ?? ""}
                    className="h-9 w-9 rounded-full border-2 border-white object-cover"
                    fallbackClassName="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-violet-100 text-xs font-semibold text-violet-800"
                  />
                </li>
              ))}
            </ul>
            <p className="text-body">
              <strong className="block font-semibold text-ink">{t("allShared")}</strong>
              <span className="text-muted">{t("sameReport")}</span>
            </p>
          </div>
        ) : null}
      </div>
      {children ? <div className="ws-no-print mt-4 flex flex-wrap items-center gap-3">{children}</div> : null}
    </header>
  );
}
