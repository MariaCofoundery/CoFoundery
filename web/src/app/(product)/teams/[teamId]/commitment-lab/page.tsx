import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { PairLabEntry } from "@/features/align/PairLabEntry";
import { loadPairLab } from "@/features/align/pairLab";

export const dynamic = "force-dynamic";

/** Einstieg ohne Paar-Kennung: genau ein Paar führt direkt weiter, sonst Auswahl (siehe pairLab.ts). */
export default async function Page({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const data = await loadPairLab(teamId, "commitment-lab");
  if (!data) return <TeamUnavailable teamId={teamId} />;
  return <PairLabEntry teamId={teamId} lab="commitment-lab" pairs={data.pairs} />;
}
