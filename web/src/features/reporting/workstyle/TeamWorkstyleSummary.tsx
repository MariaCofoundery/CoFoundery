import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { reportText } from "./display";
import type { AreaKey, ProductProfile } from "@/features/reporting/workstyle/model";
import type { TeamAreaFinding } from "@/features/reporting/workstyle/narrative";
import { StateVenn, WorkstyleGlance } from "@/features/reporting/workstyle/WorkstyleGlance";
import "@/features/reporting/workstyle/report.css";

const STATE_DE = { similar: "Ähnlich", nuance: "Etwas verschieden", opposite: "Entgegengesetzt" };
const STATE_EN = { similar: "Similar", nuance: "A bit different", opposite: "Opposite" };

type Entry = { area: { key: AreaKey; team: string }; finding: TeamAreaFinding };

/**
 * Teamvergleich der Arbeitsweise: alle sechs Bereiche auf einen Blick (je Person mit ihren Situations-Punkten),
 * dann das, was ihr vor dem Gruenden klaeren solltet, dann "etwas verschieden" und "aehnlich".
 * Gemeinsam genutzt vom Teambericht und vom Gesamtbild - eine Quelle, ein Aussehen.
 * Keine Zahl, kein Gesamtwert: die Zustaende sind Woerter mit einem Kreis-Symbol.
 */
export function TeamWorkstyleSummary({
  findings,
  people,
  locale = "de",
  setupHref,
}: {
  findings: Entry[];
  people: { id: string; name: string; profile: ProductProfile }[];
  locale?: AppLocale;
  setupHref: (area: AreaKey) => string | null;
}) {
  const similar = findings.filter(({ finding }) => finding.kind === "similar" && /SIMILAR\.(UPPER|LOWER)/.test(finding.claim));
  const close = findings.filter(({ finding }) => finding.kind === "similar" && finding.claim.endsWith("NO_DIRECTION"));
  const opposite = findings.filter(({ finding }) => finding.kind === "opposite");
  const nuance = findings.filter(({ finding }) => finding.kind === "nuance");
  return (
    <>
      <WorkstyleGlance
        locale={locale}
        people={people}
        title={reportText(locale, "Alle sechs Bereiche auf einen Blick", "All six areas at a glance")}
        sentences={Object.fromEntries(findings.map(({ area }) => [area.key, ""]))}
        states={Object.fromEntries(findings.filter(({ finding }) => finding.kind !== "insufficient").map(({ area, finding }) => [area.key, { label: (locale === "en" ? STATE_EN : STATE_DE)[finding.kind as "similar" | "nuance" | "opposite"], tone: finding.kind as "similar" | "nuance" | "opposite" }]))}
      />

      {opposite.length > 0 && (
        <section aria-labelledby="ws-clarify-title" className="grid-none" style={{ display: "grid", gap: 20 }}>
          <h2 id="ws-clarify-title" className="rp-label">{reportText(locale, "Das solltet ihr vor dem Gründen klären", "What to settle before you found")}</h2>
          {opposite.map(({ area, finding }) => {
            const example = (finding.hypothesis ?? "").replace(/^(Zum Beispiel|For example),? ?/, "");
            return (
              <article key={area.key} className="ws-text-card ws-friction rp-card" data-claim={finding.claim}>
                <div className="rp-card-head">
                  <h3 className="rp-card-title">{area.team}</h3>
                  <span className="rp-state rp-state-opposite">
                    <StateVenn tone="opposite" />
                    {reportText(locale, "Hier zieht ihr in entgegengesetzte Richtungen", "Here you pull in opposite directions")}
                  </span>
                </div>
                <dl className="rp-dl">
                  <div>
                    <dt>{reportText(locale, "Was ist verschieden", "What differs")}</dt>
                    <dd>{finding.summary}</dd>
                  </div>
                  {example && (
                    <div>
                      <dt>{reportText(locale, "Zum Beispiel", "For example")}</dt>
                      <dd className="rp-soft">{example.charAt(0).toUpperCase() + example.slice(1)}</dd>
                    </div>
                  )}
                </dl>
                {finding.question && (
                  <div className="rp-todo">
                    <span className="rp-todo-label">{reportText(locale, "Legt vor dem Gründen fest", "Agree before you found")}</span>
                    <p>{finding.question}</p>
                    {setupHref(area.key) && (
                      <Link className="ws-no-print rp-btn" href={setupHref(area.key)!}>
                        {reportText(locale, "Im Founder Setup festhalten", "Record in Founder Setup")}
                      </Link>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {(nuance.length > 0 || similar.length > 0 || close.length > 0) && (
        <div className="rp-two">
          {nuance.length > 0 && (
            <section aria-labelledby="ws-differ-title" className="ws-text-card">
              <h2 id="ws-differ-title" className="rp-label">{reportText(locale, "Wo ihr etwas verschieden arbeitet", "Where you work a little differently")}</h2>
              <ul className="rp-list">
                {nuance.map(({ area, finding }) => (
                  <li key={area.key} data-claim={finding.claim}>
                    <b>{area.team}</b>
                    <span>{finding.summary}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(similar.length > 0 || close.length > 0) && (
            <section aria-labelledby="ws-similar-title" className="ws-text-card">
              <h2 id="ws-similar-title" className="rp-label">{reportText(locale, "Wo ihr ähnlich arbeitet", "Where you work similarly")}</h2>
              <ul className="rp-list">
                {[...similar, ...close].map(({ area, finding }) => (
                  <li key={area.key} data-claim={finding.claim}>
                    <b>{area.team}</b>
                    <span>{finding.summary}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
