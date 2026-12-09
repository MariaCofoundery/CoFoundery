import Link from "next/link";
import type { ProgramNote, NoteVisibility } from "@/features/advisor/programNotesData";
import { deleteProgramNoteAction, noteToTaskAction, saveProgramNoteFormAction, setProgramNoteStateAction } from "@/features/advisor/programNotesActions";
import { reportText } from "@/features/reporting/workstyle/display";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { UserText } from "@/features/ui/UserText";
import type { AppLocale } from "@/i18n/config";

/**
 * Der Notizblock der Begleitung (09.12.2026, Skizze https://claude.ai/artifact/BoDTfeYWpEgksNXhCucu7c): jede Notiz ein Zettel mit Thema, Datum und
 * Sichtbarkeit - gelb „nur ich“, blau „Begleitung“, gruen „Team“. Ueber alle Teams (Teams → Notizen) oder fuer ein Team (Reiter „Notizen“).
 * Aendern kann nur, wer den Zettel geschrieben hat; „Fürs Team sichtbar“ fragt vorher nach. Nichts wird still geteilt.
 */
export const NOTE_FILTERS = ["all", "me", "org", "team"] as const;
export type NoteFilter = (typeof NOTE_FILTERS)[number];

const TONE: Record<NoteVisibility, string> = {
  me: "bg-amber-100 text-amber-950 ring-amber-200",
  org: "bg-sky-100 text-sky-950 ring-sky-200",
  team: "bg-emerald-100 text-emerald-950 ring-emerald-200",
};

export function NotesBoard({
  notes,
  programs,
  filter,
  programFilter,
  back,
  hrefFor,
  single,
  locale,
  status,
}: {
  notes: ProgramNote[];
  /** Teams, zu denen man Zettel schreiben darf (fuer „Neuer Zettel“). */
  programs: { programId: string; teamName: string }[];
  filter: NoteFilter;
  programFilter: string | null;
  /** Wohin die Formulare zurueckfuehren (ohne Statusparameter). */
  back: string;
  /** Adresse fuer einen Filter (Sichtbarkeit, Team). */
  hrefFor: (filter: NoteFilter, programId: string | null) => string;
  /** Ein Team (Reiter „Notizen“): keine Spalten, keine Teamwahl. */
  single: boolean;
  locale: AppLocale;
  status?: string;
}) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  const visLabel: Record<NoteVisibility, string> = { me: r("Nur ich", "Only me"), org: r("Begleitung", "Support team"), team: r("Team", "Team") };
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(iso));
  const shown = notes.filter((note) => (filter === "all" || note.visibility === filter) && (!programFilter || note.programId === programFilter));
  const groups = single
    ? [{ programId: programFilter ?? "", teamName: "", notes: shown }]
    : [...new Map(shown.map((note) => [note.programId, note.teamName || "—"])).entries()].map(([programId, teamName]) => ({ programId, teamName, notes: shown.filter((note) => note.programId === programId) }));
  const chip = (on: boolean) => `inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`;
  const message = status === "aufgabe-team" ? r("Aufgabe angelegt, fürs Team sichtbar: unter „Ziele & Aufgaben“.", "Task created, visible to the team: under “Goals & tasks”.") : status === "aufgabe-intern" ? r("Interne Aufgabe angelegt: unter „Ziele & Aufgaben“, nur für die Begleitung.", "Internal task created: under “Goals & tasks”, only for the support team.") : status === "gespeichert" ? r("Gespeichert.", "Saved.") : status === "geteilt" ? r("Der Zettel ist jetzt fürs Team sichtbar. Das Team hat eine Nachricht bekommen.", "The note is now visible to the team. The team got a message.") : status === "geloescht" ? r("Gelöscht.", "Deleted.") : status === "leer" ? r("Bitte schreib etwas.", "Please write something.") : status === "fehler" ? r("Das hat nicht geklappt. Begleitest du dieses Team noch?", "That did not work. Are you still supporting this team?") : null;
  const visibilityField = (name: string, current: NoteVisibility = "me") => (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">{r("Wer sieht den Zettel", "Who sees the note")}</legend>
      {(["me", "org", "team"] as const).map((vis) => (
        <label key={vis} className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold ring-1 ${TONE[vis]}`}>
          <input type="radio" name={name} value={vis} defaultChecked={vis === current} className="accent-slate-900" />
          {visLabel[vis]}
        </label>
      ))}
    </fieldset>
  );
  return (
    <section className="mt-5 grid gap-4" aria-labelledby="notes-board-title" data-notes-board>
      <div>
        <h2 id="notes-board-title" className="text-xl font-semibold text-[#0b1f3a]">{r("Notizen", "Notes")}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
          {r("Jede Notiz ein Zettel. Gelb sieht nur du, blau die Begleitung dieses Teams, grün das Team selbst. Neue Zettel sind immer erst „Nur ich“.", "Each note is a card. Yellow only you see, blue the support team for this team, green the team itself. New notes always start as “Only me”.")}
        </p>
      </div>
      {message ? <p role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800">{message}</p> : null}
      <nav aria-label={r("Sichtbarkeit", "Visibility")} className="flex flex-wrap gap-2">
        {NOTE_FILTERS.map((f) => (
          <Link key={f} href={hrefFor(f, programFilter)} aria-current={f === filter ? "page" : undefined} className={chip(f === filter)}>
            {f === "all" ? r("Alle", "All") : visLabel[f]}
          </Link>
        ))}
      </nav>
      {!single && programs.length > 1 ? (
        <nav aria-label={r("Team", "Team")} className="flex flex-wrap gap-2">
          <Link href={hrefFor(filter, null)} aria-current={!programFilter ? "page" : undefined} className={chip(!programFilter)}>{r("Alle Teams", "All teams")}</Link>
          {programs.map((program) => (
            <Link key={program.programId} href={hrefFor(filter, program.programId)} aria-current={programFilter === program.programId ? "page" : undefined} className={chip(programFilter === program.programId)}>{program.teamName}</Link>
          ))}
        </nav>
      ) : null}

      {programs.length > 0 ? (
        <details className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-2" data-new-note>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-slate-800">+ {r("Neuer Zettel", "New note")}</summary>
          <form action={saveProgramNoteFormAction} className="grid gap-3 pb-3 pt-1">
            <input type="hidden" name="back" value={back} />
            {single ? (
              <input type="hidden" name="programId" value={programs[0]!.programId} />
            ) : (
              <label className="grid gap-1 text-sm font-semibold text-slate-800">
                {r("Team", "Team")}
                <select name="programId" defaultValue={programFilter ?? programs[0]!.programId} className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-[15px] font-normal">
                  {programs.map((program) => <option key={program.programId} value={program.programId}>{program.teamName}</option>)}
                </select>
              </label>
            )}
            <label className="grid gap-1 text-sm font-semibold text-slate-800">
              {r("Thema (optional)", "Topic (optional)")}
              <input name="topic" maxLength={80} className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-[15px] font-normal" />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-800">
              {r("Notiz", "Note")}
              <textarea name="body" required maxLength={2000} rows={3} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[15px] font-normal" />
            </label>
            {visibilityField("visibility")}
            <p className="text-xs leading-5 text-slate-500">{r("„Team“: Alle im Team sehen den Zettel auf ihrer Teamseite und bekommen eine Nachricht.", "“Team”: everyone in the team sees the note on their team page and gets a message.")}</p>
            <SubmitButton label={r("Zettel speichern", "Save note")} pendingLabel="…" className="inline-flex min-h-11 w-fit items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-sm font-semibold text-white" />
          </form>
        </details>
      ) : null}

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-5 text-sm leading-6 text-slate-600">
          {r("Noch keine Zettel. Notizen schreibst du hier, im Durchgang oder über „Notiz & Hinweis“ auf jeder Teamseite.", "No notes yet. You write notes here, in the walkthrough or via “Note & hint” on every team page.")}
        </p>
      ) : (
        <div className={`grid gap-5 ${single ? "" : "lg:grid-cols-3 md:grid-cols-2"}`}>
          {groups.map((group) => (
            <div key={group.programId} className="grid content-start gap-3">
              {single ? null : <h3 className="flex items-baseline justify-between gap-2 text-[15px] font-semibold text-[#0b1f3a]">{group.teamName}<small className="text-xs font-medium text-slate-500">{group.notes.length === 1 ? r("1 Zettel", "1 note") : r(`${group.notes.length} Zettel`, `${group.notes.length} notes`)}</small></h3>}
              <ul className={`grid gap-3 ${single ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
                {group.notes.map((note) => (
                  <li key={note.id} className={`grid gap-2 rounded-[4px_4px_16px_4px] p-4 shadow-[0_8px_18px_rgba(16,26,42,0.10)] ring-1 ${TONE[note.visibility]} ${note.done ? "opacity-60" : ""}`} data-note-visibility={note.visibility}>
                    <div className="flex items-start justify-between gap-2 text-[11.5px] font-semibold uppercase tracking-wide">
                      <span className="min-w-0">{note.topic ?? r("Allgemein", "General")} · {fmt(note.createdAt)}</span>
                      <span className="shrink-0 rounded-full bg-white/70 px-2 py-0.5">{visLabel[note.visibility]}</span>
                    </div>
                    <p className={`whitespace-pre-wrap text-[15px] leading-6 ${note.done ? "line-through decoration-1" : ""}`}><UserText text={note.body} /></p>
                    {note.isMine ? null : <p className="text-xs opacity-80">{note.author}</p>}
                    {note.done ? null : (
                      <form action={noteToTaskAction} data-note-to-task>
                        <input type="hidden" name="back" value={back} /><input type="hidden" name="noteId" value={note.id} /><input type="hidden" name="programId" value={note.programId} />
                        <SubmitButton label={note.visibility === "team" ? r("→ Aufgabe fürs Team", "→ Task for the team") : r("→ Interne Aufgabe", "→ Internal task")} pendingLabel="…" className="inline-flex min-h-9 items-center rounded-lg bg-white/75 px-2.5 text-xs font-semibold text-slate-800 ring-1 ring-black/5" />
                      </form>
                    )}
                    {note.isMine ? (
                      <div className="flex flex-wrap gap-1.5">
                        <form action={setProgramNoteStateAction}>
                          <input type="hidden" name="back" value={back} /><input type="hidden" name="noteId" value={note.id} /><input type="hidden" name="done" value={note.done ? "0" : "1"} />
                          <SubmitButton label={note.done ? r("Wieder offen", "Reopen") : r("Erledigt", "Done")} pendingLabel="…" className="inline-flex min-h-9 items-center rounded-lg bg-white/75 px-2.5 text-xs font-semibold text-slate-800 ring-1 ring-black/5" />
                        </form>
                        <details className="w-full">
                          <summary className="inline-flex min-h-9 cursor-pointer list-none items-center rounded-lg bg-white/75 px-2.5 text-xs font-semibold text-slate-800 ring-1 ring-black/5">{r("Ändern …", "Change …")}</summary>
                          <div className="mt-2 grid gap-2">
                            {note.visibility !== "team" ? (
                              <form action={setProgramNoteStateAction} className="grid gap-2 rounded-xl bg-white/85 p-3 text-xs leading-5 text-slate-700" data-share-note>
                                <input type="hidden" name="back" value={back} /><input type="hidden" name="noteId" value={note.id} /><input type="hidden" name="visibility" value="team" />
                                <span>{r("Fürs Team sichtbar machen: Alle im Team sehen den Zettel ab jetzt auf ihrer Teamseite und bekommen eine Nachricht.", "Show to the team: everyone in the team will see the note on their team page and get a message.")}</span>
                                <SubmitButton label={r("Ja, fürs Team sichtbar", "Yes, show to team")} pendingLabel="…" className="inline-flex min-h-9 w-fit items-center rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white" />
                              </form>
                            ) : null}
                            <form action={saveProgramNoteFormAction} className="grid gap-2 rounded-xl bg-white/85 p-3">
                              <input type="hidden" name="back" value={back} /><input type="hidden" name="noteId" value={note.id} />
                              <input name="topic" defaultValue={note.topic ?? ""} maxLength={80} aria-label={r("Thema", "Topic")} className="min-h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm" />
                              <textarea name="body" defaultValue={note.body} required maxLength={2000} rows={4} aria-label={r("Notiz", "Note")} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" />
                              {visibilityField("visibility", note.visibility)}
                              <SubmitButton label={r("Speichern", "Save")} pendingLabel="…" className="inline-flex min-h-9 w-fit items-center rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white" />
                            </form>
                            <form action={deleteProgramNoteAction} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/85 p-3 text-xs text-slate-700">
                              <input type="hidden" name="back" value={back} /><input type="hidden" name="noteId" value={note.id} />
                              <span>{r("Zettel endgültig löschen?", "Delete this note for good?")}</span>
                              <SubmitButton label={r("Löschen", "Delete")} pendingLabel="…" className="inline-flex min-h-9 w-fit items-center rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white" />
                            </form>
                          </div>
                        </details>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
