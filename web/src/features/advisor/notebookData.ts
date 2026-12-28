import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { berlinToday } from "@/lib/berlinTime";

/** Eigene Notiz des Advisors. RLS: gehoert der Person, die sie geschrieben hat. */
export type AdvisorPrivateNote = {
  body: string;
  updatedAt: string | null;
};

export type AdvisorFollowUp = {
  dueOn: string;
  note: string;
  completedAt: string | null;
};

/**
 * Alle offenen Wiedervorlagen zu Personen und Teamdurchsichten, die faellig
 * sind oder es bald werden - fuer die Uebersicht. (Die zu Programm-Teams liest
 * `listDueProgramFollowUps`; Wiedervorlagen der frueheren Paar-Begleitung
 * bleiben in der Tabelle, werden aber seit 28.12.2026 nicht mehr gezeigt.)
 */
export async function listDueAdvisorFollowUps(
  client: SupabaseClient,
  withinDays = 7
): Promise<{ subjectUserId: string | null; reviewId: string | null; dueOn: string; note: string }[]> {
  // Tage in Berlin, nicht in UTC (der Server laeuft in UTC).
  const horizon = new Date(`${berlinToday()}T12:00:00Z`);
  horizon.setUTCDate(horizon.getUTCDate() + withinDays);

  const { data, error } = await client
    .from("advisor_follow_ups")
    .select("subject_user_id, review_id, due_on, note")
    .is("completed_at", null)
    .is("relationship_id", null)
    .is("program_id", null)
    .lte("due_on", horizon.toISOString().slice(0, 10))
    .order("due_on", { ascending: true });

  if (error || !Array.isArray(data)) return [];
  return (data as { subject_user_id: string | null; review_id: string | null; due_on: string; note: string | null }[]).map((row) => ({
    subjectUserId: row.subject_user_id,
    reviewId: row.review_id,
    dueOn: row.due_on,
    note: row.note ?? "",
  }));
}

/**
 * Die Handakte - jetzt auch zu einzelnen Menschen und zu gemeinsamen
 * Auswertungen.
 *
 * DIESELBEN TABELLEN wie im Beziehungsmodell
 * (`features/reporting/advisorWorkspaceData.ts`). Es gibt bewusst keine
 * zweiten: Eine Notiz ist eine Notiz, und zwei Speicher für dieselbe Sache
 * laufen auseinander. Was sich geändert hat, ist nur der Anker (Migration
 * 20261049120000).
 *
 * BEWUSST DER NORMALE ANGEMELDETE ZUGANG, kein privilegierter Client. Die
 * Regel ist so einfach, dass die Datenbank sie selbst hält: Es gehört der
 * Person, die es geschrieben hat. Ein Fehler in diesem Modul kann fremde
 * Notizen nicht herausgeben, weil die Anfrage sie nie zu sehen bekommt - und
 * das gilt auch für Advisors derselben Organisation.
 */

export type NoteAnchor =
  | { kind: "subject"; id: string }
  | { kind: "review"; id: string }
  | { kind: "program"; id: string };

/** Welche Spalte den Anker trägt. Eine Stelle, nicht drei. */
function anchorColumn(anchor: NoteAnchor): "subject_user_id" | "review_id" | "program_id" {
  return anchor.kind === "subject" ? "subject_user_id" : anchor.kind === "review" ? "review_id" : "program_id";
}

export async function getAdvisorNoteFor(
  client: SupabaseClient,
  anchor: NoteAnchor
): Promise<AdvisorPrivateNote> {
  const { data, error } = await client
    .from("advisor_private_notes")
    .select("body, updated_at")
    .eq(anchorColumn(anchor), anchor.id)
    .maybeSingle();

  // Leer ist der normale Anfangszustand, kein Fehlerfall.
  if (error || !data) return { body: "", updatedAt: null };
  const row = data as { body: string | null; updated_at: string | null };
  return { body: row.body ?? "", updatedAt: row.updated_at };
}

export async function getAdvisorFollowUpFor(
  client: SupabaseClient,
  anchor: NoteAnchor
): Promise<AdvisorFollowUp | null> {
  const { data, error } = await client
    .from("advisor_follow_ups")
    .select("due_on, note, completed_at")
    .eq(anchorColumn(anchor), anchor.id)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as { due_on: string; note: string | null; completed_at: string | null };
  return { dueOn: row.due_on, note: row.note ?? "", completedAt: row.completed_at };
}
