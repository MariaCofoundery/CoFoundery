/** Anzeige-Helfer fuer Pakete und Profil, ohne Serverteile (testbar). */

export const EXPERT_LANGUAGES = ["de", "en", "fr", "es", "it", "pt", "nl", "pl", "tr", "ar", "fa", "ru", "uk"] as const;
export type ExpertLanguage = (typeof EXPERT_LANGUAGES)[number];

export function isExpertLanguage(value: unknown): value is ExpertLanguage {
  return typeof value === "string" && (EXPERT_LANGUAGES as readonly string[]).includes(value);
}

/** Sprachname in der Sprache der Oberflaeche ("Englisch" / "English"). */
export function languageName(code: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Preis aus Cent: ganze Euro ohne Nachkommastellen, sonst mit zwei. */
export function formatEuro(cents: number, locale: string) {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

/** Preisfeld im Formular (ganze Euro, auch "450,00" oder "450 €") -> Cent; null bei Unsinn. */
export function parseEuroInput(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[€\s.]/g, "").replace(/,00$/, "");
  if (!/^\d{1,5}$/.test(cleaned)) return null;
  const euros = Number(cleaned);
  return euros >= 1 && euros <= 10000 ? euros * 100 : null;
}

/** Bekannte Fehler der Datenbank -> Rueckmeldung auf der Seite; Unbekanntes bleibt allgemein. */
export function expertErrorResult(message: string | undefined): string {
  const value = message ?? "";
  const map: Array<[string, string]> = [
    ["expert_profile_invalid", "profileInvalid"],
    ["expert_pause_invalid", "pauseInvalid"],
    ["expert_package_invalid", "packageInvalid"],
    ["expert_package_in_review", "packageInReview"],
    ["expert_package_limit", "packageLimit"],
    ["expert_package_incomplete", "packageIncomplete"],
    ["expert_terms_required", "termsRequired"],
    ["account_restricted", "restricted"],
    ["not_admitted", "notAdmitted"],
  ];
  return map.find(([code]) => value.includes(code))?.[1] ?? "error";
}
