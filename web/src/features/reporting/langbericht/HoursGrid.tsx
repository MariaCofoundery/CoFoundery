import type { AppLocale } from "@/i18n/config";
import { reportText } from "@/features/reporting/workstyle/display";
import { hoursGaps, type HoursGridData } from "@/features/reporting/langbericht/hoursGridModel";

export type { HoursGridData };

/**
 * Das Stundenbild im Kapitel Vorhaben (09.12.2026, Skizze https://claude.ai/artifact/SsBHMBCNXygtDxjfBVkyok): je Person zwei beschriftete Zeilen
 * auf denselben sieben Stufen - was sie selbst einbringen kann (gefuellt) und was sie von jeder anderen Person erwartet (schraffiert). Stehen
 * beide in derselben Spalte, passt es; wo nicht, sieht man es sofort. Darunter, nur wo eine Erwartung ueber dem liegt, was andere einbringen
 * koennen, ein beschreibender Satz. Keine Rechnung, keine Summe, keine Wertung: nur die gewaehlten Stufen.
 */
export function HoursGrid({ grid, locale, staff = false }: { grid: HoursGridData; locale: AppLocale; staff?: boolean }) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  const unit = r("Std./Woche", "h/week");
  const list = (items: string[]) => new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(items);
  const later = grid.people.some((person) => (person.future ?? null) !== null || (person.futureExpected ?? null) !== null || person.futureIsNow);
  const gapsNow = hoursGaps(grid, "now");
  const gapsLater = later ? hoursGaps(grid, "later") : [];
  const cells = (personIndex: number, chosen: number | null) =>
    grid.bands.map((band, index) => (
      <td key={band}>
        <span className={`lbh-cell ${index === chosen ? `lbh-on lbh-p${Math.min(personIndex, 3)}` : ""}`}>{index === chosen ? <span className="sr-only">{band}</span> : null}</span>
      </td>
    ));
  const row = (personIndex: number, kind: "own" | "exp" | "fut" | "fexp", label: string, chosen: number | null, when?: string, note?: string) => (
    <tr className={`lbh-row lbh-${kind}`}>
      {when ? <th scope="rowgroup" rowSpan={2} className="lbh-when">{when}</th> : null}
      <th scope="row" className="lbh-rl">{label}</th>
      {note ? <td colSpan={grid.bands.length} className="lbh-note">{note}</td> : cells(personIndex, chosen)}
    </tr>
  );
  const sentence = (gap: ReturnType<typeof hoursGaps>[number], prefix: { de: string; en: string }) =>
    r(
      `${prefix.de}${gap.name} erwartet von den anderen ${grid.bands[gap.expected]} Stunden. ${list(gap.below.map((other, i) => (i === 0 ? `${other.name} kann ${grid.bands[other.own]} einbringen` : `${other.name} ${grid.bands[other.own]}`)))}.`,
      `${prefix.en}${gap.name} expects ${grid.bands[gap.expected]} hours from the others. ${list(gap.below.map((other, i) => (i === 0 ? `${other.name} can put in ${grid.bands[other.own]}` : `${other.name} ${grid.bands[other.own]}`)))}.`,
    );
  return (
    <div className="lbh" data-hours-grid>
      <div className="lbh-key" aria-hidden="true">
        <span><i className="lbh-sw lbh-sw-own" />{r("bringt jetzt ein", "puts in now")}</span>
        <span><i className="lbh-sw lbh-sw-exp" />{r("erwartet jetzt von jeder anderen Person", "expects now from each other person")}</span>
        {later ? <span><i className="lbh-sw lbh-sw-fut" />{r("bringt später ein (als Haupttätigkeit)", "puts in later (as main occupation)")}</span> : null}
        {later ? <span><i className="lbh-sw lbh-sw-fexp" />{r("erwartet später von den anderen", "expects later from the others")}</span> : null}
      </div>
      <div className="lbh-scroll">
        <table className={`lbh-table ${later ? "lbh-two" : ""}`}>
          <caption className="sr-only">{r("Stunden pro Woche je Person: jetzt (nächste zwölf Wochen) und später als Haupttätigkeit", "Hours per week per person: now (next twelve weeks) and later as main occupation")}</caption>
          <thead>
            <tr>
              {later ? <th scope="col" className="lbh-whencol"><span className="sr-only">{r("wann", "when")}</span></th> : null}
              <th scope="col" className="lbh-unit">{unit}</th>
              {grid.bands.map((band) => <th key={band} scope="col">{band}</th>)}
            </tr>
          </thead>
          {grid.people.map((person, index) => (
            <tbody key={person.id}>
              <tr className="lbh-who">
                <th scope="rowgroup" colSpan={grid.bands.length + (later ? 2 : 1)} className={`lbh-p${Math.min(index, 3)}`}>{person.name}</th>
              </tr>
              {row(index, "own", r("bringt ein", "puts in"), person.own, later ? r("jetzt", "now") : undefined)}
              {row(index, "exp", r("erwartet", "expects"), person.expected)}
              {later
                ? row(index, "fut", r("bringt ein", "puts in"), person.future ?? null, r("später", "later"), person.futureIsNow ? r("schon Haupttätigkeit, wie jetzt", "already main occupation, as now") : undefined)
                : null}
              {later ? row(index, "fexp", r("erwartet", "expects"), person.futureExpected ?? null, undefined, (person.futureExpected ?? null) === null ? r("keine Angabe", "no answer") : undefined) : null}
            </tbody>
          ))}
        </table>
      </div>
      {gapsNow.length > 0 || gapsLater.length > 0 ? (
        <div className="lb-callout lbh-gap">
          <b>{staff ? r("Hier lohnt ein Gespräch mit dem Team", "Worth a conversation with the team") : r("Hier lohnt ein Gespräch", "Worth a conversation")}</b>
          {gapsNow.map((gap) => <span key={`now-${gap.id}`} className="lbh-gap-line">{sentence(gap, { de: later ? "Jetzt: " : "", en: later ? "Now: " : "" })}</span>)}
          {gapsLater.map((gap) => <span key={`later-${gap.id}`} className="lbh-gap-line">{sentence(gap, { de: "Später: ", en: "Later: " })}</span>)}
        </div>
      ) : null}
    </div>
  );
}
