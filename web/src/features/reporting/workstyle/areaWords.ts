import type { AppLocale } from "@/i18n/config";
import { workstylePoles, reportText } from "./display";
import type { AreaKey } from "@/features/reporting/workstyle/model";
import type { OverviewMark } from "@/features/reporting/workstyle/narrative";

/**
 * Ein Wort (kurzer Satzteil) je Person und Bereich, aus derselben Auswertung wie die Spuren (`overviewMark`): Punkt = durchgehend in eine
 * Richtung, Spanne = je nach Situation, sonst zu wenige Antworten. Eine Quelle fuer die Spuren (Screenreader), "Mehr dazu" und die
 * Nebeneinander-Ansicht der Teamseite (07.12.2026). Kein Wert, keine Zahl.
 */
export function poleFor(area: AreaKey, position: number, locale: AppLocale) {
  return position <= 1 ? workstylePoles(locale)[area].left : position >= 3 ? workstylePoles(locale)[area].right : reportText(locale, "in der Mitte", "in the middle");
}

export function describeMark(area: AreaKey, mark: OverviewMark, locale: AppLocale) {
  // Eine Richtung in der Mitte ist keine "klare Richtung": dann "meist in der Mitte".
  if (mark.kind === "point" && mark.position === 2) return reportText(locale, "meist in der Mitte", "mostly in the middle");
  if (mark.kind === "point") return locale === "en" ? `Consistently: ${poleFor(area, mark.position, locale)}` : `durchgehend: ${poleFor(area, mark.position, locale)}`;
  if (mark.kind === "range") return locale === "en" ? `Depends on the situation, between “${poleFor(area, mark.from, locale)}” and “${poleFor(area, mark.to, locale)}”` : `je nach Situation, zwischen „${poleFor(area, mark.from, locale)}“ und „${poleFor(area, mark.to, locale)}“`;
  return reportText(locale, "noch zu wenige Antworten", "Not enough responses yet");
}

/** Kurzform fuer eine Tabellenzelle: bei einer Spanne nur "je nach Situation" (die beiden Pole stehen dann in der Spur). */
export function tableWord(area: AreaKey, mark: OverviewMark, locale: AppLocale) {
  return mark.kind === "range" ? reportText(locale, "je nach Situation", "depends on the situation") : describeMark(area, mark, locale);
}
