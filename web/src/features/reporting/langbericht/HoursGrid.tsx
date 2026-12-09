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
  const gaps = hoursGaps(grid);
  const row = (personIndex: number, chosen: number | null, kind: "own" | "exp", label: string) => (
    <tr className={`lbh-row lbh-${kind}`}>
      <th scope="row" className="lbh-rl">{label}</th>
      {grid.bands.map((band, index) => (
        <td key={band}>
          <span className={`lbh-cell ${index === chosen ? `lbh-on lbh-p${personIndex % 4}` : ""}`}>
            {index === chosen ? <span className="sr-only">{band}</span> : null}
          </span>
        </td>
      ))}
    </tr>
  );
  return (
    <div className="lbh" data-hours-grid>
      <div className="lbh-key" aria-hidden="true">
        <span><i className="lbh-sw lbh-sw-own" />{r("bringt selbst ein", "puts in themselves")}</span>
        <span><i className="lbh-sw lbh-sw-exp" />{r("erwartet von jeder anderen Person", "expects from each other person")}</span>
      </div>
      <div className="lbh-scroll">
        <table className="lbh-table">
          <caption className="sr-only">{r("Stunden pro Woche in den nächsten zwölf Wochen, je Person", "Hours per week over the next twelve weeks, per person")}</caption>
          <thead>
            <tr>
              <th scope="col" className="lbh-unit">{unit}</th>
              {grid.bands.map((band) => <th key={band} scope="col">{band}</th>)}
            </tr>
          </thead>
          {grid.people.map((person, index) => (
            <tbody key={person.name}>
              <tr className="lbh-who">
                <th scope="rowgroup" colSpan={grid.bands.length + 1} className={`lbh-p${index % 4}`}>{person.name}</th>
              </tr>
              {row(index, person.own, "own", r("bringt ein", "puts in"))}
              {row(index, person.expected, "exp", r("erwartet", "expects"))}
            </tbody>
          ))}
        </table>
      </div>
      {gaps.length > 0 ? (
        <div className="lb-callout lbh-gap">
          <b>{staff ? r("Hier lohnt ein Gespräch mit dem Team", "Worth a conversation with the team") : r("Hier lohnt ein Gespräch", "Worth a conversation")}</b>
          {gaps.map((gap) => (
            <span key={gap.name} className="lbh-gap-line">
              {r(
                `${gap.name} erwartet von den anderen ${grid.bands[gap.expected]} Stunden. ${list(gap.below.map((other, i) => (i === 0 ? `${other.name} kann ${grid.bands[other.own]} einbringen` : `${other.name} ${grid.bands[other.own]}`)))}.`,
                `${gap.name} expects ${grid.bands[gap.expected]} hours from the others. ${list(gap.below.map((other, i) => (i === 0 ? `${other.name} can put in ${grid.bands[other.own]}` : `${other.name} ${grid.bands[other.own]}`)))}.`,
              )}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
