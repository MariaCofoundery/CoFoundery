import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Zu welchem Vorhaben gehören die Antworten dieser Person?
 *
 * ---------------------------------------------------------------------------
 * ES WIRD NICHTS ANGELEGT, WAS SCHON DA IST
 * ---------------------------------------------------------------------------
 *
 * Ein Vorhaben entsteht in dieser Anwendung ohnehin: Sobald eine Einladung
 * angenommen wird oder ein Vergleich über Discovery startet, legen zwei
 * Trigger einen `founder_teams`-Eintrag an und hängen ihn an die Beziehung.
 *
 * Maria am 29.09.2026: „Ein Team entsteht im Prinzip, wenn ich einen
 * Co-Founder einlade oder über Discovery mit jemandem in einen Vergleich gehen
 * will. Das gibt es ja schon.“ Stimmt - deshalb gibt es hier keine Seite
 * „Vorhaben anlegen“.
 *
 * ---------------------------------------------------------------------------
 * AUSSER FÜR DIE, DIE NOCH ALLEIN SIND
 * ---------------------------------------------------------------------------
 *
 * Wer noch niemanden eingeladen hat, hat kein Team - und könnte den
 * Venture-Bogen nicht ausfüllen. Gerade dort sind die Angaben zu Zeit, Geld
 * und Zielen aber oft die wichtigsten: Sie machen erst klar, wonach jemand
 * überhaupt sucht.
 *
 * Also wird eins angelegt. Es ist kein Platzhalter, sondern das Vorhaben - und
 * beim Annehmen der ersten Einladung wird es übernommen statt ersetzt
 * (Migration 20261076120000). Sonst hingen die Antworten an einem Vorhaben und
 * der Vergleich liefe auf einem anderen, ohne dass es jemand merkt.
 */

export type Venture = {
  id: string;
  name: string | null;
  teamContext: "pre_founder" | "existing_team";
  /** Ist diese Person hier noch allein? Dann fehlt der Vergleich, nicht die Antwort. */
  alone: boolean;
  /**
   * Fuer Anzeige und Reihenfolge („Das bist du"): wann angelegt, zuletzt
   * geaendert, archiviert (`founder_teams.archived_at`, gesetzt, wenn die
   * letzte Person gegangen ist). Gefiltert wird hier NICHT - die Vorhaben-
   * Seiten, das Dashboard und die Navigation behalten ihre bisherige Liste.
   */
  createdAt: string | null;
  updatedAt: string | null;
  archivedAt: string | null;
};

/**
 * Das Vorhaben dieser Person - oder null, wenn es mehrere gibt.
 *
 * MEHRERE SIND KEIN FEHLER, ABER AUCH KEINE ANTWORT. Wer in zwei Teams ist,
 * hat zwei Vorhaben, und welches gemeint ist, weiß nur er selbst. Dann muss
 * die Oberfläche fragen statt zu wählen.
 */
export async function findVentures(userId: string): Promise<Venture[]> {
  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("founder_team_members")
    .select("team_id")
    .eq("user_id", userId);

  const ids = (memberships ?? []).map((row) => row.team_id as string);
  if (ids.length === 0) return [];

  const { data: teams } = await supabase
    .from("founder_teams")
    .select("id, name, team_context, created_at, updated_at, archived_at")
    .in("id", ids);

  const { data: others } = await supabase
    .from("founder_team_members")
    .select("team_id, user_id")
    .in("team_id", ids);

  return (teams ?? []).map((team) => ({
    id: team.id as string,
    name: (team.name as string | null) ?? null,
    teamContext: team.team_context as Venture["teamContext"],
    alone: !(others ?? []).some(
      (row) => row.team_id === team.id && row.user_id !== userId,
    ),
    createdAt: (team.created_at as string | null) ?? null,
    updatedAt: (team.updated_at as string | null) ?? null,
    archivedAt: (team.archived_at as string | null) ?? null,
  }));
}
