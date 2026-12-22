/** Rechtstexte im Admin (20270704120000, Datenschutz seit 20270705120000). */
export const LEGAL_TEXT_KEYS = ["terms", "imprint", "privacy"] as const;
export type LegalTextKey = (typeof LEGAL_TEXT_KEYS)[number];
export const LEGAL_TEXT_PATHS: Record<LegalTextKey, string> = {
  terms: "/nutzungsbedingungen",
  imprint: "/impressum",
  privacy: "/datenschutz",
};

export type PublicLegalText =
  | { state: "published"; versionNo: number; publishedAt: string; body: string }
  | { state: "draft"; updatedAt: string; body: string };

export type AdminLegalText = {
  draft: { body: string; updatedAt: string } | null;
  published: { versionNo: number; publishedAt: string; body: string } | null;
  history: { versionNo: number; publishedAt: string; changeNote: string | null; requiresConsent: boolean }[];
  /** Nur Nutzungsbedingungen (20270706120000): die Fassung, der alle zustimmen, und wie viele das getan haben (nur eine Zahl). */
  consentVersion: number | null;
  acceptedCount: number | null;
};

const obj = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const str = (value: unknown) => (typeof value === "string" ? value : "");

export function isLegalTextKey(value: unknown): value is LegalTextKey {
  return typeof value === "string" && (LEGAL_TEXT_KEYS as readonly string[]).includes(value);
}

export function parsePublicLegalText(value: unknown): PublicLegalText | null {
  const raw = obj(value);
  if (!raw || !str(raw.body).trim()) return null;
  if (raw.state === "published" && Number.isInteger(raw.version_no)) {
    return { state: "published", versionNo: raw.version_no as number, publishedAt: str(raw.published_at), body: str(raw.body) };
  }
  if (raw.state === "draft") return { state: "draft", updatedAt: str(raw.updated_at), body: str(raw.body) };
  return null;
}

export function parseAdminLegalTexts(value: unknown): Record<LegalTextKey, AdminLegalText> {
  const raw = obj(value) ?? {};
  const one = (entry: unknown): AdminLegalText => {
    const item = obj(entry) ?? {};
    const draft = obj(item.draft);
    const published = obj(item.published);
    return {
      draft: draft && str(draft.body) ? { body: str(draft.body), updatedAt: str(draft.updated_at) } : null,
      published:
        published && Number.isInteger(published.version_no)
          ? { versionNo: published.version_no as number, publishedAt: str(published.published_at), body: str(published.body) }
          : null,
      history: (Array.isArray(item.history) ? item.history : []).flatMap((row) => {
        const h = obj(row);
        return h && Number.isInteger(h.version_no)
          ? [{
              versionNo: h.version_no as number,
              publishedAt: str(h.published_at),
              changeNote: typeof h.change_note === "string" ? h.change_note : null,
              requiresConsent: h.requires_consent === true,
            }]
          : [];
      }),
      consentVersion: Number.isInteger(item.consent_version) ? (item.consent_version as number) : null,
      acceptedCount: Number.isInteger(item.accepted_count) ? (item.accepted_count as number) : null,
    };
  };
  return { terms: one(raw.terms), imprint: one(raw.imprint), privacy: one(raw.privacy) };
}

export const LEGAL_RESULT_KEYS = ["saved", "published", "discarded", "confirmMissing", "empty", "consentChoice", "noteRequired", "error"] as const;

/** Spaetere Fassungen der Nutzungsbedingungen: kleine Korrektur (false) oder inhaltliche Aenderung (true); sonst null. */
export function readConsentChoice(value: unknown): boolean | null {
  return value === "major" ? true : value === "minor" ? false : null;
}

/** Fehler der Datenbank beim Veroeffentlichen -> Rueckmeldung. */
export function publishErrorResult(message: string | undefined): (typeof LEGAL_RESULT_KEYS)[number] {
  if (message?.includes("legal_text_consent_choice")) return "consentChoice";
  if (message?.includes("legal_text_note_required")) return "noteRequired";
  return "error";
}
