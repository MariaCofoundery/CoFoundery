import type { SetupHint } from "@/features/teams/programSetupHintsData";

/**
 * Hinweise und Antworten ueber alle Teams (09.12.2026, Skizze https://claude.ai/artifact/NmtaxBVh7GnhMLuSdac6Fc): je Hinweis der Stand -
 * „offen“ (noch keine Antwort des Teams, oder die letzte Antwort kam von der Begleitung), „beantwortet“ (die letzte Antwort kam vom Team),
 * „erledigt“ (vom Team oder der Begleitung als erledigt markiert). Neueste Bewegung zuerst. Reine Rechnung, keine Datenbank.
 */
export type HintState = "open" | "answered" | "done";
export type HintFeedEntry = SetupHint & { teamName: string; state: HintState; lastActivity: string; lastReply: SetupHint["replies"][number] | null };
export const HINT_FILTERS = ["open", "answered", "done", "all"] as const;
export type HintFilter = (typeof HINT_FILTERS)[number];

export function hintState(hint: SetupHint): HintState {
  if (hint.resolved) return "done";
  const last = hint.replies.at(-1);
  return last?.fromTeam ? "answered" : "open";
}

export function hintFeed(groups: { programId: string; teamName: string; hints: SetupHint[] }[], filter: HintFilter = "all", programId: string | null = null): HintFeedEntry[] {
  return groups
    .filter((group) => !programId || group.programId === programId)
    .flatMap((group) =>
      group.hints.map((hint) => {
        const lastReply = hint.replies.at(-1) ?? null;
        const lastActivity = [hint.createdAt, ...hint.replies.map((reply) => reply.createdAt)].sort().at(-1) ?? hint.createdAt;
        return { ...hint, teamName: group.teamName, state: hintState(hint), lastActivity, lastReply };
      }),
    )
    .filter((entry) => filter === "all" || entry.state === filter)
    .sort((a, b) => (a.lastActivity < b.lastActivity ? 1 : a.lastActivity > b.lastActivity ? -1 : 0));
}

export function hintCounts(groups: { programId: string; teamName: string; hints: SetupHint[] }[]): Record<HintState, number> {
  const all = hintFeed(groups);
  return { open: all.filter((e) => e.state === "open").length, answered: all.filter((e) => e.state === "answered").length, done: all.filter((e) => e.state === "done").length };
}
