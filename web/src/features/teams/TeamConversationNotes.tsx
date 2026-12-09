import type { TeamProgramNote } from "@/features/advisor/programNotesData";
import { FOUNDER_SETUP_ITEM_KEYS } from "@/features/teams/founderSetupCatalog";
import { reportText } from "@/features/reporting/workstyle/display";
import { UserText } from "@/features/ui/UserText";
import type { AppLocale } from "@/i18n/config";

/**
 * „Aus euren Gesprächen mit der Begleitung“ (09.12.2026): die Zettel, die die Begleitung ausdruecklich fuers Team sichtbar gemacht hat, nach
 * Tag geordnet. Alle im Team sehen dasselbe; private und interne Notizen der Begleitung erscheinen hier nie. Nichts davon ist eine Vereinbarung -
 * die entsteht im Founder Setup.
 */
export function TeamConversationNotes({ notes, locale, teamId, topicLabel }: { notes: TeamProgramNote[]; locale: AppLocale; teamId: string; topicLabel: (key: string) => string }) {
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
                  {/* „Ins Founder Setup übernehmen“: Thema waehlen, der Zettel steht dann als Entwurf im Gespraechsfeld - vereinbart ist erst, was alle bestaetigen. */}
                  <details className="mt-1">
                    <summary className="inline-flex min-h-9 cursor-pointer list-none items-center rounded-lg bg-white/75 px-2.5 text-xs font-semibold text-emerald-950 ring-1 ring-black/5">{r("Ins Founder Setup übernehmen", "Take into Founder Setup")}</summary>
                    <form method="get" action={`/teams/${encodeURIComponent(teamId)}/setup`} className="mt-2 grid gap-2 rounded-xl bg-white/85 p-3" data-take-note>
                      <input type="hidden" name="notiz" value={note.id} />
                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        {r("Zu welchem Thema?", "Which topic?")}
                        <select name="thema" className="min-h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal text-slate-900">
                          {FOUNDER_SETUP_ITEM_KEYS.map((key) => <option key={key} value={key}>{topicLabel(key)}</option>)}
                        </select>
                      </label>
                      <button type="submit" className="inline-flex min-h-9 w-fit items-center rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white">{r("Als Entwurf übernehmen", "Use as draft")}</button>
                      <span className="text-[11.5px] leading-4 text-slate-600">{r("Der Text steht dann im Gesprächsfeld des Themas. Vereinbart ist erst, was alle bestätigen.", "The text then appears in the topic's discussion field. Only what everyone confirms is agreed.")}</span>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
