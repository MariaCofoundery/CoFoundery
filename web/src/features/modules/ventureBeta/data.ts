import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  VENTURE_ALIGNMENT_BETA1_INSTRUMENT_ID,
  VENTURE_ALIGNMENT_BETA_INSTRUMENT_ID,
  VENTURE_ALIGNMENT_INSTRUMENT_ID,
} from "@/features/instruments/instruments";
import { betaItems } from "@/features/modules/ventureBeta/registry";
import { takeoverRowsFrom, takeoverRowsFromBeta1 } from "@/features/modules/ventureBeta/dataPure";
import { BETA1_TAKEOVER_IDS } from "@/features/modules/ventureBeta/takeover";
import { TAKEOVER_ELIGIBLE } from "@/features/modules/ventureBeta/takeover";

/**
 * Was die Beta-Seite lesen muss - und nicht mehr.
 *
 * NUR LESEN, NUR DIE EIGENEN. Jede Kette nennt ihr Instrument: die Beta
 * (`venture-alignment-v2-beta1`) und - nur als Angebot zur Uebernahme - die v1-Antworten der
 * identischen Items. Die v1-Antworten werden hier nur GELESEN; sie werden nie veraendert und nie
 * automatisch uebernommen.
 */
import type { BetaAnswerRow } from "@/features/modules/ventureBeta/dataPure";

export type { BetaAnswerRow };

export type BetaPageState = {
  /** Der offene Entwurf (auch ein neuer Durchlauf neben einer Abgabe). */
  draft: { id: string; answers: BetaAnswerRow[] } | null;
  /** Die neueste Abgabe - bleibt gueltig, auch neben einem neuen Entwurf. */
  submitted: { id: string; submittedAt: string; answers: BetaAnswerRow[] } | null;
  /** Antworten, die uebernommen werden koennten - aus der letzten Beta-1-Abgabe, sonst aus v1 (in Beta-IDs uebersetzt); leer, wenn es nichts gibt. */
  takeover: BetaAnswerRow[];
  /** Woher `takeover` stammt: Beta 1 (die Vorhaben-Fragen wurden erweitert) oder v1. */
  takeoverSource: "beta1" | "v1" | null;
};

const COLUMNS = "block_id, answer_format, value, missing_code";

async function answersOf(client: SupabaseClient, assessmentId: string): Promise<BetaAnswerRow[]> {
  const { data } = await client
    .from("alignment_answers")
    .select(COLUMNS)
    .eq("assessment_id", assessmentId)
    .in("block_id", betaItems().map((item) => item.itemId));
  return (data ?? []) as BetaAnswerRow[];
}

export async function loadBetaPageState(client: SupabaseClient, userId: string, ventureId: string): Promise<BetaPageState> {
  const latest = (instrumentId: string, submitted: boolean) => {
    let chain = client
      .from("assessments")
      .select("id, submitted_at")
      .eq("user_id", userId)
      .eq("instrument_id", instrumentId)
      .eq("venture_id", ventureId);
    chain = submitted ? chain.not("submitted_at", "is", null) : chain.is("submitted_at", null);
    return chain.order(submitted ? "submitted_at" : "created_at", { ascending: false }).limit(1).maybeSingle();
  };

  const [{ data: draft }, { data: submitted }, { data: legacy }, { data: beta1 }] = await Promise.all([
    latest(VENTURE_ALIGNMENT_BETA_INSTRUMENT_ID, false),
    latest(VENTURE_ALIGNMENT_BETA_INSTRUMENT_ID, true),
    latest(VENTURE_ALIGNMENT_INSTRUMENT_ID, true),
    latest(VENTURE_ALIGNMENT_BETA1_INSTRUMENT_ID, true),
  ]);

  const [draftAnswers, submittedAnswers, legacyAnswers, beta1Answers] = await Promise.all([
    draft?.id ? answersOf(client, draft.id as string) : Promise.resolve(null),
    submitted?.id ? answersOf(client, submitted.id as string) : Promise.resolve(null),
    legacy?.id
      ? client
          .from("alignment_answers")
          .select(COLUMNS)
          .eq("assessment_id", legacy.id as string)
          .in("block_id", TAKEOVER_ELIGIBLE.map(([, v1Id]) => v1Id))
          .then(({ data }) => (data ?? []) as BetaAnswerRow[])
      : Promise.resolve(null),
    beta1?.id
      ? client
          .from("alignment_answers")
          .select(COLUMNS)
          .eq("assessment_id", beta1.id as string)
          .in("block_id", [...BETA1_TAKEOVER_IDS])
          .then(({ data }) => (data ?? []) as BetaAnswerRow[])
      : Promise.resolve(null),
  ]);
  const fromBeta1 = beta1Answers ? takeoverRowsFromBeta1(beta1Answers) : [];
  const fromV1 = legacyAnswers ? takeoverRowsFrom(legacyAnswers) : [];

  return {
    draft: draft?.id && draftAnswers ? { id: draft.id as string, answers: draftAnswers } : null,
    submitted:
      submitted?.id && submittedAnswers
        ? { id: submitted.id as string, submittedAt: submitted.submitted_at as string, answers: submittedAnswers }
        : null,
    // Beta 1 geht vor: Sie ist die juengere Abgabe und deckt fast alle Fragen ab. Nie beides gemischt.
    takeover: fromBeta1.length > 0 ? fromBeta1 : fromV1,
    takeoverSource: fromBeta1.length > 0 ? "beta1" : fromV1.length > 0 ? "v1" : null,
  };
}

/**
 * Die Antworten, die die Person zu ANDEREN Vorhaben (anderen Teams) schon abgegeben hat - je Vorhaben die letzte Abgabe der Beta.
 * Nur zum Ablesen als AUSGANGSPUNKT fuer ein neues Vorhaben: gelesen wird nur, was der Person selbst gehoert (Zeilensicherheit), kopiert
 * wird nie automatisch, sondern nur auf ausdrueckliche Aktion (`startBeta` mit `source = from:<Vorhaben>`).
 */
export type OtherVentureAnswers = { ventureId: string; submittedAt: string; answers: BetaAnswerRow[] };

export async function loadOtherVentureAnswers(client: SupabaseClient, userId: string, excludeVentureId: string, limit = 3): Promise<OtherVentureAnswers[]> {
  const { data } = await client
    .from("assessments")
    .select("id, venture_id, submitted_at")
    .eq("user_id", userId)
    .eq("instrument_id", VENTURE_ALIGNMENT_BETA_INSTRUMENT_ID)
    .neq("venture_id", excludeVentureId)
    .not("submitted_at", "is", null)
    .order("submitted_at", { ascending: false })
    .limit(20);
  const latest = new Map<string, { id: string; submitted_at: string }>();
  for (const row of (data ?? []) as { id: string; venture_id: string | null; submitted_at: string }[]) {
    if (row.venture_id && !latest.has(row.venture_id)) latest.set(row.venture_id, { id: row.id, submitted_at: row.submitted_at });
  }
  const picked = [...latest.entries()].slice(0, limit);
  return Promise.all(
    picked.map(async ([ventureId, row]) => ({ ventureId, submittedAt: row.submitted_at, answers: await answersOf(client, row.id) })),
  );
}
