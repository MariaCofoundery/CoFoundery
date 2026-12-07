import { BETA1_TAKEOVER_IDS, TAKEOVER_ELIGIBLE, translateV1Value } from "@/features/modules/ventureBeta/takeover";

/** Eine Antwortzeile der Beta (oder, vor der Uebernahme, einer v1-Antwort in Beta-IDs). */
export type BetaAnswerRow = {
  block_id: string;
  answer_format: string;
  value: Record<string, unknown> | null;
  missing_code: string | null;
};

/** Die uebernahmefaehigen v1-Antworten eines v1-Durchlaufs - nur identische Items, nur Antworten (keine Auslassungen). */
export function takeoverRowsFrom(v1Rows: readonly BetaAnswerRow[]): BetaAnswerRow[] {
  const rows: BetaAnswerRow[] = [];
  for (const [betaId, v1Id] of TAKEOVER_ELIGIBLE) {
    const row = v1Rows.find((candidate) => candidate.block_id === v1Id);
    // Eine Auslassung („habe ich noch nicht entschieden“) ist keine Antwort, die man mitnimmt.
    if (!row || row.value === null) continue;
    rows.push({ block_id: betaId, answer_format: row.answer_format, value: translateV1Value(betaId, row.value), missing_code: null });
  }
  return rows;
}


/**
 * Die uebernahmefaehigen Antworten einer Beta-1-Abgabe - nur woertlich gleiche Fragen. Anders als bei v1 gehen hier auch bewusste
 * Auslassungen mit („habe ich noch nicht entschieden“): Sie waren in derselben Fragenfamilie eine abgegebene Antwort. So sieht, wer schon
 * abgegeben hat, nach der Uebernahme nur noch die neuen Fragen offen (Marias „kleiner Zusatzbogen“, 07.12.2026).
 */
export function takeoverRowsFromBeta1(beta1Rows: readonly BetaAnswerRow[]): BetaAnswerRow[] {
  return beta1Rows
    .filter((row) => BETA1_TAKEOVER_IDS.includes(row.block_id) && (row.value !== null || row.missing_code !== null))
    .map((row) => ({ block_id: row.block_id, answer_format: row.answer_format, value: row.value, missing_code: row.missing_code }));
}
