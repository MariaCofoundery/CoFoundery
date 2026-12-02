/** Reiter des Team-Arbeitsplatzes (02.12.2026) und ihre Adressen - alle bleiben im Bereich der Begleitung. */
export type ProgramTeamTab = "overview" | "team_compare" | "venture_compare" | "people" | "setup" | "tools" | "work" | "notes";

export function programTeamHref(programId: string, tab: ProgramTeamTab): string {
  const id = encodeURIComponent(programId);
  switch (tab) {
    case "overview": return `/advisor/teams/${id}`;
    case "team_compare": return `/advisor/teams/${id}/teamvergleich`;
    case "venture_compare": return `/advisor/teams/${id}/vorhaben`;
    case "people": return `/advisor/teams/${id}/personen`;
    case "setup": return `/advisor/teams/${id}/setup`;
    case "tools": return `/advisor/teams/${id}/werkzeuge`;
    case "work": return `/advisor/programm/${id}?tab=overview`;
    case "notes": return `/advisor/programm/${id}?tab=notizen`;
  }
}
