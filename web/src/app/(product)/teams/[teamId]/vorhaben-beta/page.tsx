import Link from "next/link";
import { WaitingNotice } from "@/features/ui/WaitingNotice";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { BetaTeamReport } from "@/features/modules/ui/BetaTeamReport";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import type { AppLocale } from "@/i18n/config";
import { compareBeta } from "@/features/modules/ventureBeta/compare";
import { hasEarlierVentureSubmission, loadBetaComparison, loadBetaReadiness } from "@/features/modules/ventureBeta/teamData";
import { getFounderTeamHomebase } from "@/features/teams/founderTeamHomebaseData";
import { TeamComparisonHeader } from "@/features/teams/TeamComparisonHeader";
import { getTeamLabel } from "@/features/teams/TeamPageHeader";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Venture Alignment (Beta) - der gemeinsame Teamreport.
 *
 * DIE DATENBANK ENTSCHEIDET. Die Seite fragt `get_assessment_team_readiness` und - nur bei `ready` -
 * `get_assessment_team_comparison`. Beides prueft Mitgliedschaft und aktive Shares selbst und liefert
 * nur die team-sichtbaren Bloecke (Allowlist). Kein Teilbericht: Entweder alle aktuellen Mitglieder sind
 * abgegeben UND haben ihren Durchlauf freigegeben, oder es gibt nichts zu sehen.
 *
 * VORHER KEINE NAMEN. Ist der Vergleich nicht bereit, steht nur „es fehlen noch Voraussetzungen" - nicht
 * wer, nicht was, nicht wie viele. Die eigene Lage ist die einzige Angabe.
 *
 * DERSELBE BERICHT FUER ALLE: Nichts hier unterscheidet Rollen. Advisors bekommen ueber diese Seite
 * nichts - die Datenbank kennt sie nicht als Mitglieder. Nur fuer freigeschaltete Konten (Beta-Gate).
 */
export default async function BetaTeamPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const { data: auth } = await getRequestUser();
  if (!auth?.user?.id) redirect(`/login?next=${encodeURIComponent(`/teams/${teamId}/vorhaben-beta`)}`);

  const client = await createClient();
  const readiness = await loadBetaReadiness(client, teamId);
  // Kein aktuelles Mitglied (oder nicht lesbar): nichts ueber das Team verraten.
  if (!readiness) return <TeamUnavailable teamId={teamId} />;

  const t = await getTranslations("ventureBeta");
  const tc = await getTranslations("teams.comparison");
  const comparison = readiness.status === "ready" ? await loadBetaComparison(client, teamId) : null;
  // Seit 07.12.2026: Wer die fruehere Fassung schon abgegeben hat, liest, dass die Fragen erweitert wurden - nicht „noch nicht begonnen“.
  const extended = readiness.status !== "ready" && readiness.own.state === "not_started" && (await hasEarlierVentureSubmission(client, auth.user.id, teamId));
  const results = comparison?.status === "ready" ? compareBeta(comparison.people) : null;

  // Die Uebungen im Team: Commitment Lab gibt es je Paar. Gibt es fuer diese Person genau EIN Paar, geht der
  // Link direkt dorthin; sonst auf die Teamseite, wo die Paare stehen. Nur gelesen, nichts angelegt.
  // Das Team wird fuer den Kopf (Menschen, Name) immer gelesen; nur gelesen, nichts angelegt.
  const [teamBase, teamLabel] = await Promise.all([
    getFounderTeamHomebase(teamId, auth.user.id, client).catch(() => null),
    getTeamLabel(client, teamId).catch(() => null),
  ]);
  const ownPairs = (teamBase?.alignment ?? []).filter((entry) => entry.participantUserIds.includes(auth.user.id));
  const links = {
    setup: `/teams/${encodeURIComponent(teamId)}/setup`,
    commitment:
      ownPairs.length === 1
        ? `/teams/${encodeURIComponent(teamId)}/commitment-lab/${encodeURIComponent(ownPairs[0]!.relationshipId)}`
        : `/teams/${encodeURIComponent(teamId)}#team-deep-dives`,
    exercises: `/teams/${encodeURIComponent(teamId)}/collaboration-lab/read-my-mind`,
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <TeamComparisonHeader
        teamId={teamId}
        teamLabel={teamLabel}
        title={t("report.title")}
        active="venture"
        members={teamBase?.members ?? []}
        allShared={Boolean(results)}
        intro={tc("intro.venture")}
      />

      {/* Das Vorhaben auf denselben Stufen wie die Arbeitsweise (09.12.2026): Kurz (Teamseite) · Je Thema (diese Seite) · Ausfuehrlich (Kapitel im
          ausfuehrlichen Bericht) · Klaeren (Klaerblatt). */}
      <div className="ws-no-print no-print mt-5">
        <TeamDepthNav teamId={teamId} current="topic" locale={(await getLocale()) as AppLocale} hrefs={{ topic: `/teams/${encodeURIComponent(teamId)}/vorhaben-beta`, full: `/teams/${encodeURIComponent(teamId)}/langbericht#s5` }} />
      </div>
      {results ? (
        <BetaTeamReport results={results} teamId={teamId} links={links} />
      ) : (
        <div className="mt-6">
          <WaitingNotice
            id="venture-waiting-title"
            title={t("report.notReadyTitle")}
            text={extended ? t("report.notReadyExtended") : t("report.notReady")}
            yourPartLabel={t("report.yourPart")}
            yourPart={
              readiness.own.state === "not_started"
                ? extended
                  ? t("team.extended")
                  : t("team.not_started")
                : readiness.own.state === "in_progress"
                  ? t("team.in_progress")
                  : readiness.own.shared
                    ? t("team.shared")
                    : t("team.completed")
            }
            action={{
              href: `/founder-alignment/vorhaben/beta?venture=${encodeURIComponent(teamId)}${readiness.own.state === "completed" ? "#teilen" : ""}`,
              label:
                readiness.own.state === "completed"
                  ? readiness.own.shared
                    ? t("team.manage")
                    : t("team.share")
                  : readiness.own.state === "in_progress"
                    ? t("team.continue")
                    : extended
                      ? t("team.extendedCta")
                      : t("team.start"),
            }}
          >
            <div className="rounded-xl border border-[#cfe8f0] bg-[#f1fafc] p-4">
              <p className="text-sm font-semibold text-[#0b1f3a]">{t("exampleTitle")}</p>
              <p className="mt-1 text-sm leading-6 text-slate-700">{t("exampleText")}</p>
              <Link href="/align/beispiel/vorhaben" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
                {t("exampleCta")} →
              </Link>
            </div>
          </WaitingNotice>
        </div>
      )}
    </main>
  );
}
