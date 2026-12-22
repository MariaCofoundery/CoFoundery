import { isUuid, readDate } from "@/features/experts/requestModel";

/**
 * Vereinbarung pro Fachperson (Nutzungsbedingungen-Entwurf Teil C, 20270703120000): Einzeln ausgehandelt werden nur
 * der Provisionssatz und wie lange er gilt. Hoechstens der Satz aus den Bedingungen fuer Fachleute.
 */

export const AGREEMENT_MAX_PERCENT = 15;

export type AgreementState = "current" | "upcoming" | "past";
export type Agreement = {
  id: string;
  percent: number;
  validFrom: string;
  validUntil: string | null;
  agreedOn: string;
  confirmedAt: string | null;
  state: AgreementState;
  /** Nur in der Admin-Sicht. */
  note: string | null;
};
export type MyAgreement = { basePercent: number; todayPercent: number; agreements: Agreement[] };
export type AdminAgreementPerson = { userId: string; name: string; tier: number; todayPercent: number; agreements: Agreement[] };

const obj = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const percentOf = (value: unknown) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= AGREEMENT_MAX_PERCENT ? number : null;
};

export function parseAgreement(value: unknown): Agreement | null {
  const raw = obj(value);
  const percent = percentOf(raw.percent);
  const validFrom = readDate(raw.valid_from);
  const agreedOn = readDate(raw.agreed_on);
  const state = raw.state === "current" || raw.state === "upcoming" || raw.state === "past" ? raw.state : null;
  if (!isUuid(raw.id) || percent === null || !validFrom || !agreedOn || !state) return null;
  return {
    id: raw.id,
    percent,
    validFrom,
    validUntil: readDate(raw.valid_until),
    agreedOn,
    confirmedAt: typeof raw.confirmed_at === "string" ? raw.confirmed_at : null,
    state,
    note: typeof raw.note === "string" && raw.note.trim() ? raw.note : null,
  };
}

const agreementsOf = (value: unknown) => (Array.isArray(value) ? value.map(parseAgreement).filter((row): row is Agreement => row !== null) : []);

export function parseMyAgreement(value: unknown): MyAgreement | null {
  const raw = obj(value);
  const basePercent = percentOf(raw.base_percent);
  if (basePercent === null) return null;
  return {
    basePercent,
    todayPercent: percentOf(raw.today_percent) ?? basePercent,
    // Die Fachperson sieht nie eine Notiz, auch wenn eine mitkaeme.
    agreements: agreementsOf(raw.agreements).map((row) => ({ ...row, note: null })),
  };
}

export function parseAdminAgreements(value: unknown): AdminAgreementPerson[] {
  return (Array.isArray(value) ? value : []).flatMap((entry) => {
    const raw = obj(entry);
    if (!isUuid(raw.user_id)) return [];
    return [{
      userId: raw.user_id,
      name: typeof raw.name === "string" ? raw.name : "",
      tier: Number(raw.tier) || 0,
      todayPercent: percentOf(raw.today_percent) ?? AGREEMENT_MAX_PERCENT,
      agreements: agreementsOf(raw.agreements),
    }];
  });
}

/** Ganze Prozent zwischen 0 und 15 aus dem Formular ("12", "12 %"). */
export function readPercent(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace("%", "").trim();
  return /^\d{1,2}$/.test(cleaned) ? percentOf(Number(cleaned)) : null;
}

export const AGREEMENT_ERRORS: Record<string, string> = {
  expert_agreement_overlap: "overlap",
  expert_agreement_invalid: "invalid",
  expert_agreement_person: "person",
  expert_agreement_not_found: "error",
};

export function agreementErrorResult(message: string | undefined): string {
  const code = Object.keys(AGREEMENT_ERRORS).find((key) => message?.includes(key));
  return code ? AGREEMENT_ERRORS[code] : "error";
}

export const AGREEMENT_RESULT_KEYS = ["saved", "ended", "withdrawn", "overlap", "invalid", "person", "error"] as const;
