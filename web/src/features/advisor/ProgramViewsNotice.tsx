import { getTranslations } from "next-intl/server";
import { PERSON_VIEWS, TEAM_VIEWS, type ProgramView } from "@/features/advisor/programViews";

/**
 * "Das sieht das Programm": die genaue Liste, wer sie sieht, bis wann und was nie dabei ist. Steht vor jeder Zustimmung (Code, Einladung)
 * und in "Mein Programm" - dieselbe Liste, die das Programm beim Einrichten angekreuzt hat (Accelerator-Programm, 01.12.2026).
 *
 * Ohne Liste (Programme von vor dem 01.12.2026 ohne eigene Auswahl) steht der bisherige Text; er sagt weiter genau, was sie öffnen.
 */
export async function ProgramViewsNotice({
  views,
  orgName,
  endsAt,
  locale,
  className = "",
}: {
  views: ProgramView[];
  orgName: string;
  endsAt: string | null;
  locale: string;
  className?: string;
}) {
  const t = await getTranslations("advisor.teamProgram.viewsNotice");
  const tv = await getTranslations("advisor.teamProgram.views");
  if (views.length === 0) {
    // Ältere Programme ohne eigene Auswahl und ohne Teambericht/Setup: der bisherige Text (sie öffnen nur die Programmdaten).
    const tOld = await getTranslations("advisor.teamProgram");
    return <p className={`rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-600 ${className}`}>{tOld("meaningWithoutSetup")}</p>;
  }
  const person = PERSON_VIEWS.filter((view) => views.includes(view));
  const team = TEAM_VIEWS.filter((view) => views.includes(view));
  const date = endsAt
    ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(endsAt))
    : null;
  return (
    <section aria-label={t("title", { org: orgName })} className={`grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 ${className}`} data-program-views-notice>
      <h3 className="text-base font-semibold text-slate-950">{t("title", { org: orgName })}</h3>
      {person.length > 0 ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{t("person")}</p>
          <ul className="mt-1 grid gap-1.5 text-sm text-slate-800">
            {person.map((view) => (
              <li key={view} className="flex gap-2"><span aria-hidden="true" className="text-emerald-700">✓</span><span className="min-w-0">{tv(`items.${view}.title`)}<span className="block text-xs leading-5 text-slate-500">{tv(`items.${view}.hint`)}</span></span></li>
            ))}
          </ul>
        </div>
      ) : null}
      {/* Emotionale Kompetenzen (02.12.2026): vor der Zustimmung ausdruecklich Beta, was das Programm sieht und was nie. */}
      {views.includes("emotional") ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950" data-program-views-emotional>{t("emotionalBeta", { org: orgName })}</p>
      ) : null}
      {team.length > 0 ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{t("team")}</p>
          <ul className="mt-1 grid gap-1.5 text-sm text-slate-800">
            {team.map((view) => (
              <li key={view} className="flex gap-2"><span aria-hidden="true" className="text-emerald-700">✓</span><span className="min-w-0">{tv(`items.${view}.title`)}<span className="block text-xs leading-5 text-slate-500">{tv(`items.${view}.hint`)}</span></span></li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-sm leading-6 text-slate-700"><b>{t("whoLabel")}</b> {t("who", { org: orgName })}</p>
      {date ? <p className="text-sm leading-6 text-slate-700"><b>{t("untilLabel")}</b> {t("until", { date })}</p> : null}
      <p className="text-sm leading-6 text-slate-700"><b>{t("neverLabel")}</b> {t("never")}</p>
      {/* Zweck (01.12.2026, Report 4): Einblicke fuer die Arbeit im Programm, nicht fuer die Auswahl (Aufnahme, Geld). */}
      <p className="text-sm leading-6 text-slate-700"><b>{t("purposeLabel")}</b> {t("purpose", { org: orgName })}</p>
      <p className="text-xs leading-5 text-slate-500">{t("gate")}</p>
    </section>
  );
}
