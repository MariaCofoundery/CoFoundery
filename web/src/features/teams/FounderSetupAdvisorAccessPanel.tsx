import { getTranslations } from "next-intl/server";
import { revokeFounderSetupAdvisorAccessAction } from "@/features/teams/founderSetupAdvisorAccessActions";
import type { FounderSetupAdvisorAccess } from "@/features/teams/founderSetupAdvisorAccessModel";

type Props = {
  teamId: string;
  access: FounderSetupAdvisorAccess[];
};

const SECONDARY =
  "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] focus-visible:ring-offset-2";

/**
 * Bestehende Setup-Freigaben aus der frueheren Paar-Begleitung - nur noch zum Beenden.
 *
 * Seit 28.12.2026 entsteht hier keine neue Freigabe mehr (kein Vorschlagen,
 * kein Zustimmen). Was frueher freigegeben oder angefragt wurde, laesst sich
 * weiter beenden; eine Zustimmung ohne Ruecknahmeweg ist keine.
 */
export async function FounderSetupAdvisorAccessPanel({ teamId, access }: Props) {
  const grants = access.filter((entry) => entry.grantId);
  if (grants.length === 0) return null;
  const t = await getTranslations("teams.setup");

  return (
    <section
      id="advisor-setup-access"
      aria-labelledby="advisor-setup-access-title"
      className="mt-8 rounded-card border border-line bg-surface p-5 shadow-[0_12px_30px_rgba(15,23,42,0.04)] sm:p-6"
    >
      <h2 id="advisor-setup-access-title" className="text-xl font-semibold text-ink">
        {t("advisorAccess.title")}
      </h2>
      <p className="mt-2 max-w-3xl text-body text-muted">
        {t("advisorAccess.description")}
      </p>

      <div className="mt-5 grid gap-4">
        {grants.map((entry, advisorIndex) => (
          <article
            key={entry.sourceRelationshipAdvisorId}
            className="flex flex-col gap-3 rounded-control border border-line bg-page p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <h3 className="text-small font-semibold text-ink">
                {entry.advisorName ?? t("advisorAccess.advisorFallback", { index: advisorIndex + 1 })}
              </h3>
              <p className="mt-1 text-small text-muted">
                {entry.accessActive ? t("advisorAccess.active") : t("advisorAccess.pending")}
              </p>
            </div>
            <form action={revokeFounderSetupAdvisorAccessAction.bind(null, teamId, entry.grantId as string)}>
              <button type="submit" className={SECONDARY}>
                {t("advisorAccess.revoke")}
              </button>
            </form>
          </article>
        ))}
      </div>
    </section>
  );
}
