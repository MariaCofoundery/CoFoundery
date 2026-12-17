/** Reiter des Team-Arbeitsplatzes (02.12.2026) und ihre Adressen - alle bleiben im Bereich der Begleitung. */
export type ProgramTeamTab = "overview" | "durchgang" | "team_compare" | "venture_compare" | "people" | "setup" | "tools" | "work" | "notes";

export function programTeamHref(programId: string, tab: ProgramTeamTab): string {
  const id = encodeURIComponent(programId);
  switch (tab) {
    case "overview": return `/advisor/teams/${id}`;
    case "durchgang": return `/advisor/teams/${id}/durchgang`;
    // Die Auswertung oeffnet mit „Auf einen Blick“ (09.12.2026); die Stufen-Leiste fuehrt tiefer: Je Thema (/teamvergleich), Ausfuehrlich, Klaeren.
    case "team_compare": return `/advisor/teams/${id}/auswertung`;
    case "venture_compare": return `/advisor/teams/${id}/vorhaben`;
    case "people": return `/advisor/teams/${id}/personen`;
    case "setup": return `/advisor/teams/${id}/setup`;
    case "tools": return `/advisor/teams/${id}/werkzeuge`;
    case "work": return `/advisor/programm/${id}?tab=ziele`;
    case "notes": return `/advisor/programm/${id}?tab=notizen`;
  }
}

/**
 * Welche Reiter ein Team im Programm hat (05.12.2026, seit 17.12.2026 auch fuer die Leiste): solange das Team noch nicht ganz
 * zugestimmt hat, nur Uebersicht und Notizen; sonst je nach freigegebenen Ansichten. Kopf der Teamseite und Leiste sagen dasselbe.
 */
export function programTeamTabKeys(views: readonly string[], isActive: boolean): ProgramTeamTab[] {
  const has = (view: string) => views.includes(view);
  const tools = ["financing", "checkin", "testproject"].some(has);
  if (!isActive) return ["overview", "notes"];
  return [
    "overview",
    ...(has("team_compare") || has("venture_compare") ? (["durchgang"] as const) : []),
    ...(has("team_compare") ? (["team_compare"] as const) : []),
    ...(has("venture_compare") ? (["venture_compare"] as const) : []),
    "people",
    ...(has("setup") ? (["setup"] as const) : []),
    ...(tools ? (["tools"] as const) : []),
    "work",
    "notes",
  ];
}
