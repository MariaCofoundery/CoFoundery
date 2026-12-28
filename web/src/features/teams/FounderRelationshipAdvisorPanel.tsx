import { getTranslations } from "next-intl/server";
import type { FounderTeamHomebase } from "@/features/teams/founderTeamHomebaseModel";
import { revokeRelationshipAdvisorFromTeamAction } from "@/features/teams/founderRelationshipAdvisorActions";

const SECONDARY = "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] focus-visible:ring-offset-2";

/**
 * Bestehende Advisor-Zugaenge aus der frueheren Paar-Begleitung - nur noch zum Beenden.
 *
 * Seit 28.12.2026 laesst sich hier niemand mehr vorschlagen, freigeben oder
 * einladen; Begleitung laeuft ueber Programme. Wer frueher einen Advisor
 * freigegeben hat, muss ihn aber weiterhin selbst wieder absetzen koennen:
 * Eine Zustimmung ohne Ruecknahmeweg ist keine.
 */
export async function FounderRelationshipAdvisorPanel({
  team,
  names,
}: {
  team: FounderTeamHomebase;
  names: Map<string, string>;
}) {
  const active = team.advisors.filter((entry) => entry.status !== "revoked");
  if (active.length === 0) return null;
  const t = await getTranslations("teams.homebase.advisor");

  return (
    <section id="relationship-advisor-access" className="scroll-mt-24 rounded-card border border-line bg-surface p-5 shadow-[0_12px_30px_rgba(15,23,42,0.04)] sm:p-6" aria-labelledby="team-advisor-title">
      <h2 id="team-advisor-title" className="text-xl font-semibold text-ink">{t("title")}</h2>
      <p className="mt-2 max-w-3xl text-body text-muted">{t("description")}</p>
      <div className="mt-5 grid gap-4">
        {active.map((advisor) => {
          const [founderAId, founderBId] = advisor.participantUserIds;
          return (
            <article key={advisor.id} className="rounded-control border border-line bg-page p-4">
              <p className="text-small font-semibold text-ink">{advisor.advisorName || t("advisorFallback")}</p>
              <p className="mt-1 text-small text-muted">
                {t("pair", { names: `${names.get(founderAId) ?? t("founderA")} & ${names.get(founderBId) ?? t("founderB")}` })} · {t(`statuses.${advisor.status}`)}
              </p>
              <details className="mt-4">
                <summary className="w-fit cursor-pointer text-small font-medium text-ink-soft underline decoration-slate-300 underline-offset-4">{t("revoke")}</summary>
                <p className="mt-2 max-w-2xl text-xs leading-5 text-muted">{t("revokeDescription")}</p>
                <form action={revokeRelationshipAdvisorFromTeamAction.bind(null, team.id, advisor.relationshipId, advisor.id)} className="mt-3">
                  <button className={SECONDARY} type="submit">{t("confirmRevoke")}</button>
                </form>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}
