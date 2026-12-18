import { redirect } from "next/navigation";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { getTranslations } from "next-intl/server";
import { CoFounderInviteForm } from "@/features/dashboard/CoFounderInviteForm";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { PageHeader } from "@/features/ui/PageHeader";

export default async function NewInvitePage({ searchParams }: { searchParams: Promise<{ team?: string }> }) {
  const { team: teamId } = await searchParams;
  const t = await getTranslations("dashboard.coFounderInvitePage");
  const {
    data: { user },
  } = await getRequestUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(teamId ? `/invite/new?team=${teamId}` : "/invite/new")}`);
  }

  let freeSlots = 3;
  let targetTeam: { id: string; name: string; context: "pre_founder" | "existing_team" } | undefined;
  if (teamId) {
    const { getFounderTeamHomebase } = await import("@/features/teams/founderTeamHomebaseData");
    const team = await getFounderTeamHomebase(teamId, user.id, await createClient());
    if (!team) return <TeamUnavailable teamId={teamId} />;
    if (team.members.length >= 4) redirect(`/teams/${teamId}`);
    freeSlots = Math.max(1, 4 - team.members.length);
    targetTeam = { id: team.id, name: team.name ?? team.members.map(m => m.displayName ?? "Founder").join(" + "), context: team.teamContext };
  }

  // Phase 10: Kein Hinweis "du laedst in die bisherige Fassung ein" mehr -
  // jede Einladung fuehrt ueber /join/start in den aktuellen Weg
  // (resolveInvitationContinueTarget), unabhaengig von der Fassung der
  // einladenden Person.

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-5 py-10 sm:py-14">
      {/* Phase 12C.1C: Aus dem Team heraus geoeffnet fuehrt der Weg zurueck ins Team. */}
      <PageHeader
        back={{
          href: targetTeam ? `/teams/${encodeURIComponent(targetTeam.id)}` : "/dashboard",
          label: targetTeam ? t("backToTeam") : t("backToDashboard"),
        }}
        title={t("title")}
        intro={targetTeam ? t("leadTeam", { name: targetTeam.name }) : t("lead")}
      />
      <div className="mt-8">
        <CoFounderInviteForm targetTeam={targetTeam} freeSlots={freeSlots} />
      </div>
    </main>
  );
}
