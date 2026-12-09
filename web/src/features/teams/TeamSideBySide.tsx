import type { AppLocale } from "@/i18n/config";
import { reportText } from "@/features/reporting/workstyle/display";
import type { TeamGlanceData } from "@/features/teams/teamGlanceData";

/**
 * "Nebeneinander" (07.12.2026, Skizze https://claude.ai/artifact/XEz9uP1AHbJFAhoVCnJuPk): dieselben Angaben wie die Karten, aber eine Spalte
 * je Person (2 bis 4), Arbeitsstil, Werte und Stärken in Wörtern statt Zahlen. Jede Person nur mit dem, was sie selbst fürs Team geteilt hat;
 * was fehlt, steht ruhig als "noch nicht geteilt". Rechts steht beim Arbeitsstil nur, wie nah die Angaben beieinander liegen (dasselbe
 * Zustandswort wie in den Karten) - keine Wertung, kein Gesamtwert. Alles kommt fertig herein; diese Datei lädt und rechnet nichts.
 */
export function TeamSideBySide({ data, locale = "de" }: { data: NonNullable<TeamGlanceData["sideBySide"]>; locale?: AppLocale }) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  const you = r("Du", "You");
  const people = data.people.map((person) => ({ ...person, label: person.isViewer ? you : person.name }));
  const KIND = {
    similar: r("ähnlich", "similar"),
    nuance: r("etwas verschieden", "a bit different"),
    opposite: r("entgegengesetzt", "opposite"),
    insufficient: r("noch zu wenige Antworten", "not enough answers yet"),
  };
  // Vorhaben: nur die Klasse des Vergleichs in einem Wort - „besprechen“ statt einer Wertung.
  const VENTURE_TONE = { same: r("gleich", "same"), different: r("verschieden", "different"), clarify: r("besprechen", "talk it through") };
  const notShared = <span className="pc-muted">{r("noch nicht geteilt", "not shared yet")}</span>;
  const cells = (render: (index: number) => React.ReactNode) =>
    people.map((person, index) => (
      <td key={person.id} data-l={person.label} className={`pc-sbs-p pc-sbs-c${index % 4}`}>
        {render(index)}
      </td>
    ));
  const group = (title: string) => (
    <tr className="pc-sbs-group">
      <th colSpan={people.length + 2} scope="colgroup">{title}</th>
    </tr>
  );

  return (
    <div className="pc-sbs" id="blick-nebeneinander" style={{ ["--n" as string]: people.length }}>
      <p className="pc-muted">
        {r("Alles, was das Team geteilt hat, nebeneinander und in Worten. Jede Person nur mit dem, was sie selbst freigegeben hat. Das ist kein Vergleich nach besser oder schlechter.", "Everything the team has shared, side by side and in words. Each person only with what they chose to share. This is not a comparison of better or worse.")}
      </p>
      <div className="pc-sbs-scroll">
        <table className="pc-sbs-table">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">{r("Thema", "Topic")}</span></th>
              {people.map((person, index) => (
                <th key={person.id} scope="col" className={`pc-sbs-name pc-sbs-c${index % 4}`}>
                  <i aria-hidden="true" />
                  {person.label}
                </th>
              ))}
              <th scope="col"><span className="sr-only">{r("Wie nah die Angaben beieinander liegen", "How close the entries are")}</span></th>
            </tr>
          </thead>
          <tbody>
            {group(r("Arbeitsstil", "Work style"))}
            {data.workstyle ? (
              data.workstyle.rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="pc-sbs-k">{row.name}</th>
                  {cells((index) => row.words[index])}
                  <td className="pc-sbs-state"><span className={`pc-sbs-chip pc-sbs-${row.kind}`}>{KIND[row.kind]}</span></td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={people.length + 2} className="pc-muted">
                  {r("Der Vergleich erscheint, sobald alle ihre Arbeitsweise mit dem Team geteilt haben.", "The comparison appears once everyone has shared their work style with the team.")}
                </td>
              </tr>
            )}
            {data.hide?.values ? null : (<>
            {group(r("Werte", "Values"))}
            <tr>
              <th scope="row" className="pc-sbs-k">{r("Am wichtigsten", "Most important")}</th>
              {cells((index) => (data.values[index] ? (data.values[index]!.length > 0 ? data.values[index]!.join(" · ") : <span className="pc-muted">{r("noch keine Werte festgehalten", "no values recorded yet")}</span>) : notShared))}
              <td />
            </tr>
            </>)}
            {data.hide?.strengths ? null : (<>
            {group(r("Stärken und Antrieb", "Strengths and drive"))}
            <tr>
              <th scope="row" className="pc-sbs-k">{r("Bringt mit", "Brings")}</th>
              {cells((index) => (data.strengths[index] && data.strengths[index]!.strengths.length > 0 ? data.strengths[index]!.strengths.join(" · ") : notShared))}
              <td />
            </tr>
            <tr>
              <th scope="row" className="pc-sbs-k">{r("Antrieb", "Drive")}</th>
              {cells((index) => (data.strengths[index]?.drive ? data.strengths[index]!.drive : notShared))}
              <td />
            </tr>
            </>)}
            {data.hide?.venture ? null : (<>
            {group(r("Vorhaben", "Venture"))}
            {data.venture ? (
              data.venture.rows.map((row) => (
                <tr key={row.itemId}>
                  <th scope="row" className="pc-sbs-k">{row.label}</th>
                  {cells((index) => row.words[index])}
                  <td className="pc-sbs-state">{row.tone ? <span className={`pc-sbs-chip pc-sbs-v-${row.tone}`}>{VENTURE_TONE[row.tone]}</span> : null}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={people.length + 2} className="pc-muted">
                  {r("Der Vergleich erscheint, sobald alle ihre Angaben zum Vorhaben abgegeben und mit dem Team geteilt haben.", "The comparison appears once everyone has submitted their venture answers and shared them with the team.")}
                </td>
              </tr>
            )}
            </>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
