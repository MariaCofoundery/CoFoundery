import type { TeamProgramNote } from "@/features/advisor/programNotesData";
import { reportText } from "@/features/reporting/workstyle/display";
import { UserText } from "@/features/ui/UserText";
import type { AppLocale } from "@/i18n/config";

/**
 * „Aus euren Gesprächen mit der Begleitung“ (09.12.2026): die Zettel, die die Begleitung ausdruecklich fuers Team sichtbar gemacht hat, nach
 * Tag geordnet. Alle im Team sehen dasselbe; private und interne Notizen der Begleitung erscheinen hier nie. Nichts davon ist eine Vereinbarung -
 * die entsteht im Founder Setup.
 */
export function TeamConversationNotes({ notes, locale }: { notes: TeamProgramNote[]; locale: AppLocale }) {
  if (notes.length === 0) return null;
  const r = (de: string, en: string) => reportText(locale, de, en);
  const day = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(iso)) : r("ohne Datum", "no date");
  const groups = [...new Map(notes.map((note) => [day(note.sharedAt), [] as TeamProgramNote[]])).entries()];
  for (const note of notes) groups.find(([key]) => key === day(note.sharedAt))![1].push(note);
  return (
    <section id="gespraeche" className="mt-5 scroll-mt-24 rounded-3xl border border-emerald-200 bg-white p-5 sm:p-6" aria-labelledby="gespraeche-title" data-team-conversation-notes>
      <h2 id="gespraeche-title" className="text-lg font-semibold text-[#0b1f3a]">{r("Aus euren Gesprächen mit der Begleitung", "From your conversations with your support team")}</h2>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{r("Notizen, die eure Begleitung mit euch geteilt hat. Was ihr vereinbaren wollt, haltet ihr im Founder Setup fest.", "Notes your support team shared with you. What you want to agree on goes into Founder Setup.")}</p>
      <div className="mt-4 grid gap-4">
        {groups.map(([date, items]) => (
          <div key={date} className="grid gap-2">
            <h3 className="text-sm font-semibold text-slate-700">{r(`Termin am ${date}`, `Session on ${date}`)}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((note) => (
                <li key={note.id} className="grid gap-1.5 rounded-[4px_4px_16px_4px] bg-emerald-100 p-4 text-emerald-950 shadow-[0_8px_18px_rgba(16,26,42,0.08)] ring-1 ring-emerald-200">
                  <p className="text-[11.5px] font-semibold uppercase tracking-wide">{note.topic ?? r("Allgemein", "General")}</p>
                  <p className="whitespace-pre-wrap text-[15px] leading-6"><UserText text={note.body} /></p>
                  <p className="text-xs opacity-80">{[note.author, note.orgName].filter(Boolean).join(" · ")}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
