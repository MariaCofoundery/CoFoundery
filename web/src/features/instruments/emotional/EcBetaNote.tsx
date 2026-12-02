/**
 * Beta-Hinweis „Emotionale Kompetenzen“ (02.12.2026): sichtbar auf Fragebogen, Bericht und Teamvergleich, solange
 * Fachleute die Fragen noch nicht geprueft haben, die Juristin Block 8 noch nicht gesehen hat und der Trainingsbereich fehlt.
 * Reine Anzeige, ohne Hooks: laeuft in Server- und Client-Komponenten.
 */
export function EcBetaNote({ badge, text, className = "" }: { badge: string; text: string; className?: string }) {
  return <p className={`flex flex-wrap items-baseline gap-x-2.5 gap-y-1 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950 ${className}`} data-ec-beta>
    <span className="rounded-full bg-amber-200/70 px-2.5 py-[2px] text-xs font-semibold uppercase tracking-[0.08em]">{badge}</span>
    <span>{text}</span>
  </p>;
}
