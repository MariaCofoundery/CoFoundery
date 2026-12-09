import "server-only";

/**
 * Die Zettel, die die Begleitung fuers Team sichtbar gemacht hat - fuer die Seiten des Teams (Teamseite, Founder Setup). Die Pruefung macht
 * `get_team_program_notes` (nur „Team“, nur aktuelle Mitglieder, nur laufende Programme).
 */
export { getTeamProgramNotes, type TeamProgramNote } from "@/features/advisor/programNotesData";
