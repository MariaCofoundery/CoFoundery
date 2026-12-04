import { getTranslations } from "next-intl/server";
import { ProgramExtensionForOrg } from "@/features/advisor/ProgramExtension";
import { ProgramOrgDataForm } from "@/features/advisor/ProgramOrgData";
import { TeamAccessList } from "@/features/advisor/ProgramAccess";
import type { getProgramAccess, getProgramOrgData } from "@/features/advisor/teamProgramData";
import type { getOrgProgramEnd, getOrgProgramExtension } from "@/features/advisor/programExtensionData";

type Extras = {
  programId: string;
  teamId: string;
  active: boolean;
  orgData: boolean;
  data: Awaited<ReturnType<typeof getProgramOrgData>>;
  end: Awaited<ReturnType<typeof getOrgProgramEnd>>;
  extension: Awaited<ReturnType<typeof getOrgProgramExtension>>;
  extensionStatus?: string;
  access: Awaited<ReturnType<typeof getProgramAccess>>;
  open: boolean;
};

/**
 * Verwaltung eines Teams im Programm (Umbau 04.12.2026): was man selten braucht - Programm verlaengern, Stammdaten, Freigaben des Teams.
 * Steht eingeklappt unten in der Uebersicht; vorher lag es auf „Ziele & Aufgaben“ (Stand im Programm) und „Notizen“ (Freigaben).
 * Verlaengern und Stammdaten gibt es erst mit Zustimmung des Teams, die Freigaben immer.
 */
export async function ProgramTeamAdmin({ programId, teamId, active, orgData, data, end, extension, extensionStatus, access, open }: Extras) {
  const t = await getTranslations("advisor.programTeams");
  return (
    <details id="verwaltung" open={open} className="group mt-6 scroll-mt-24 rounded-3xl border border-[#e4e2f0] bg-white" data-team-admin>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-700 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-[#0b1f3a]">{t("overview.adminTitle")}</span>
          <span className="block text-sm text-slate-600">{t("overview.adminText")}</span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-slate-500 transition-transform group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <div className="grid gap-5 px-5 pb-5">
        {active ? <ProgramExtensionForOrg programId={programId} currentEnd={end} extension={extension} status={extensionStatus} /> : null}
        {active && orgData ? <ProgramOrgDataForm programId={programId} data={data} /> : null}
        <TeamAccessList programId={programId} teamId={teamId} access={access.find((row) => row.programId === programId) ?? null} />
      </div>
    </details>
  );
}
