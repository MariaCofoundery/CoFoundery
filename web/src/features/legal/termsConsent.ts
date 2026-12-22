/**
 * Zustimmung zu den Nutzungsbedingungen (20270706120000, mit Maria am 22.12.2026 abgestimmt):
 *   - erst ab der ersten veroeffentlichten Fassung; solange es ein Entwurf ist, fragt niemand,
 *   - neue Mitglieder im Einstieg mit demselben Klick wie fuer den Kodex,
 *   - bestehende sehen eine Karte, die nichts sperrt; Pflicht nur vor der ersten Anfrage an eine Fachperson,
 *   - eine inhaltliche Aenderung (im Admin gewaehlt) verlangt eine neue Zustimmung, eine kleine Korrektur nicht.
 * Eigene Zustimmungsart member_terms mit Fassungsnummer, getrennt von Kodex, Forschung und Freigaben.
 */
export type TermsStatus = {
  /** Die Fassung, der man zugestimmt haben muss, oder null (noch Entwurf). */
  requiredVersion: number | null;
  accepted: boolean;
  /** Hat einer frueheren Fassung zugestimmt - dann zeigen wir, was neu ist. */
  acceptedBefore: boolean;
  changeNote: string | null;
};

export const NO_TERMS: TermsStatus = { requiredVersion: null, accepted: true, acceptedBefore: false, changeNote: null };

export function parseTermsStatus(value: unknown): TermsStatus {
  if (!value || typeof value !== "object" || Array.isArray(value)) return NO_TERMS;
  const raw = value as Record<string, unknown>;
  const version = Number.isInteger(raw.required_version) && (raw.required_version as number) > 0 ? (raw.required_version as number) : null;
  if (version === null) return NO_TERMS;
  return {
    requiredVersion: version,
    accepted: raw.accepted === true,
    acceptedBefore: raw.accepted_before === true,
    changeNote: typeof raw.change_note === "string" && raw.change_note.trim() ? raw.change_note.trim() : null,
  };
}

/** Muss die Person (noch) zustimmen? Nur mit einer geltenden Fassung. */
export function termsPending(status: TermsStatus): status is TermsStatus & { requiredVersion: number } {
  return status.requiredVersion !== null && !status.accepted;
}

/** Die Fassungsnummer aus einem Formular (versteckt mitgeschickt), oder null. */
export function readTermsVersion(value: unknown): number | null {
  if (typeof value !== "string" || !/^[1-9]\d{0,4}$/.test(value)) return null;
  return Number(value);
}
