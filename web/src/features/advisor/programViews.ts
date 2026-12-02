/**
 * Was ein Programm von seinen Teams sehen will (Accelerator-Programm, 01.12.2026).
 *
 * Die Schlüssel sind dieselben wie in der Datenbank (`program_view_keys()`, Migration 20270525120000). Der Accelerator kreuzt sie beim
 * Code bzw. bei der Einladung an; jede Person sieht beim Beitritt genau diese Liste und stimmt ihr zu.
 */
export const PERSON_VIEWS = ["work", "capability", "strengths", "direction", "values", "background", "venture", "emotional"] as const;
export const TEAM_VIEWS = ["team_compare", "venture_compare", "setup", "financing", "testproject", "checkin"] as const;
export const PROGRAM_VIEWS = [...PERSON_VIEWS, ...TEAM_VIEWS] as const;
export type ProgramView = (typeof PROGRAM_VIEWS)[number];

/**
 * Emotionale Kompetenzen (seit 02.12.2026, Entscheidung Maria): nur optional, deutlich als Beta gekennzeichnet, nie vorbelegt. Das Programm
 * sieht die sechs teilbaren Bereiche, nie Belastung/Erholung und nie Vertrauen (Migration 20270605120000).
 */
export const OPTIONAL_ONLY_VIEWS: readonly ProgramView[] = ["emotional"];
export const BETA_VIEWS: readonly ProgramView[] = ["emotional"];

export function isProgramView(value: unknown): value is ProgramView {
  return typeof value === "string" && (PROGRAM_VIEWS as readonly string[]).includes(value);
}

/** Die angekreuzten Bereiche aus einem Formular; Unbekanntes fällt weg, die Reihenfolge ist immer die der Liste. */
export function viewsFromForm(formData: FormData): ProgramView[] {
  const picked = new Set(formData.getAll("views").map(String));
  return PROGRAM_VIEWS.filter((view) => picked.has(view));
}

/** Aus der Datenbank (`text[]`), tolerant gegenüber Altdaten. */
export function viewsFromDb(value: unknown): ProgramView[] {
  return Array.isArray(value) ? PROGRAM_VIEWS.filter((view) => value.includes(view)) : [];
}

/** Programme von vor dem 01.12.2026 kennen die Liste nicht: Sie haben genau das, was die beiden alten Schalter öffneten. */
export function legacyViews(includesTeamReport: boolean, includesSetup: boolean): ProgramView[] {
  return [...(includesTeamReport ? (["team_compare"] as const) : []), ...(includesSetup ? (["setup"] as const) : [])];
}
