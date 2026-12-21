/**
 * Was gemeldet werden kann, und wie es in der Adresse steht (/melden?art=…&id=…&zurueck=…).
 * Deutsche Woerter in der Adresse, die Datenbank kennt die englischen Schluessel (report_content).
 */
export const REPORT_KINDS = {
  profil: "profile",
  nachricht: "network_message",
  teamraum: "org_chat_message",
  // Rueckmeldung an einem Paket (20270701120000): die Fachperson kann sie nicht loeschen, nur melden.
  rueckmeldung: "package_feedback",
} as const;

export type ReportArt = keyof typeof REPORT_KINDS;
export type ReportTargetKind = (typeof REPORT_KINDS)[ReportArt];

export const REPORT_CATEGORIES = ["demeaning", "harassment", "threat", "misleading", "spam", "other"] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export function parseReportTarget(art: unknown, id: unknown): { art: ReportArt; kind: ReportTargetKind; id: string } | null {
  if (typeof art !== "string" || typeof id !== "string" || !Object.hasOwn(REPORT_KINDS, art) || !UUID.test(id)) return null;
  return { art: art as ReportArt, kind: REPORT_KINDS[art as ReportArt], id: id.toLowerCase() };
}

export function isReportCategory(value: unknown): value is ReportCategory {
  return typeof value === "string" && (REPORT_CATEGORIES as readonly string[]).includes(value);
}

/** Der Link "Melden" an Nachricht, Teamraum-Nachricht oder Profil. Zurueck geht es auf die Seite, von der man kam. */
export function reportHref(art: ReportArt, id: string, back: string): string {
  const params = new URLSearchParams({ art, id, zurueck: back });
  return `/melden?${params.toString()}`;
}
