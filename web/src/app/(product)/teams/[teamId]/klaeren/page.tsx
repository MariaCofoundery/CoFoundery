import { redirect } from "next/navigation";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { getRequestLocale } from "@/i18n/getLocale";
import { getProductTeam } from "@/features/reporting/workstyle/data";
import { getFounderTeamHomebase } from "@/features/teams/founderTeamHomebaseData";
import { getFounderSetup } from "@/features/teams/founderSetupData";
import { KlaerBlatt } from "@/features/teams/KlaerBlatt";
import { loadBetaClarifyItems } from "@/features/modules/ventureBeta/clarify";
import { BETA_BLOCKS } from "@/features/modules/ventureBeta/registry";
import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import { getTeamLabel } from "@/features/teams/TeamPageHeader";
import { getTeamCapabilityForTeam } from "@/features/capability/capabilityTeamData";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * "Vor dem Gründen klären": ein druckbares Blatt aus dem Teambericht (nur was alle geteilt haben, `getProductTeam`) und dem Founder Setup.
 * Nur für Mitglieder. Ist der Teambericht noch nicht bereit, steht hier nur der Founder-Setup-Teil.
 */
export const metadata = { robots: { index: false, follow: false } };

export default async function KlaerenPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const base = `/teams/${encodeURIComponent(teamId)}`;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`${base}/klaeren`, {}));

  const client = await createClient();
  const [team, locale, home] = await Promise.all([
    getProductTeam(client, teamId),
    getRequestLocale(),
    getFounderTeamHomebase(teamId, user.id, client).catch(() => null),
  ]);
  if (!home) return <TeamUnavailable teamId={teamId} />;
  const [setup, teamLabel, clarify, tBeta, capability] = await Promise.all([
    getFounderSetup(teamId, user.id, client).catch(() => null),
    getTeamLabel(client, teamId).catch(() => null),
    loadBetaClarifyItems(client, teamId, locale as AppLocale).catch(() => ({ status: "waiting" as const })),
    getTranslations("ventureBeta"),
    // Dieselbe Quelle wie die Team-Startseite: was Mitglieder bisher mit dem Team geteilt haben (Durchsicht 30.11.2026).
    getTeamCapabilityForTeam(client, teamId, user.id, "–").catch(() => null),
  ]);
  // Je Block ein Punkt, mit der ersten Frage, die der Vergleich zum Klären oder Besprechen einstuft (nie mehr als sechs Blöcke).
  const ventureItems =
    clarify.status === "ready"
      ? BETA_BLOCKS.flatMap((block) => {
          const first = clarify.items.find((item) => item.blockKey === block.key);
          return first ? [{ key: block.key, title: (tBeta as unknown as (k: string) => string)(`blocks.${block.key}.title`), question: first.prompt }] : [];
        })
      : null;

  return (
    <main className="report-print-root mx-auto min-h-screen w-full max-w-4xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0">
      <div className="ws-no-print mb-6">
        <TeamDepthNav teamId={teamId} current="clarify" locale={locale} />
      </div>
      <KlaerBlatt
        team={team && team !== "not_ready" ? team : null}
        setup={setup}
        venture={ventureItems}
        teamId={teamId}
        teamLabel={teamLabel}
        locale={locale}
        backHref={base}
        capability={capability ? { people: capability.people, areas: capability.areas, contributing: capability.contributing, memberCount: capability.memberCount } : null}
      />
    </main>
  );
}
