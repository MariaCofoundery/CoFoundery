import Link from "next/link";
import type { ReactNode } from "react";
import type { AppLocale } from "@/i18n/config";
import { reportText } from "./display";
import type { AreaKey, ProductProfile } from "@/features/reporting/workstyle/model";
import type { TeamAreaFinding } from "@/features/reporting/workstyle/narrative";
import { TRY_NOTE } from "@/features/reporting/workstyle/reportCopyV5";
import { WorkstyleGlance } from "@/features/reporting/workstyle/WorkstyleGlance";
import "@/features/reporting/workstyle/report.css";

const STATE_DE = { similar: "Ähnlich", nuance: "Etwas verschieden", opposite: "Entgegengesetzt" };
const STATE_EN = { similar: "Similar", nuance: "A bit different", opposite: "Opposite" };

type Entry = { area: { key: AreaKey; team: string }; finding: TeamAreaFinding };

/** Der erste Satz - fuer die zugeklappte Zeile. Der Rest steht aufgeklappt darunter. */
function splitFirst(text: string): [string, string] {
  const m = /^(.+?[.!?])(\s+|$)/.exec(text);
  return m ? [m[1], text.slice(m[0].length)] : [text, ""];
}

/**
 * Teamvergleich der Arbeitsweise (Align-Berichte 11/2026, schlanke Fassung).
 *
 * - Alle sechs Bereiche als kompakte Kacheln: Zustandswort, eine Spur je Person mit ihren Situations-Punkten.
 *   Jede Kachel klappt auf ("Mehr dazu"): die Pole, die Einzelheiten und - je nach Zustand - der Weg weiter.
 * - Das solltet ihr vor dem Gruenden klaeren: pro Gegensatz eine zugeklappte Karte; die erste ist offen.
 * - "Etwas verschieden" und "Aehnlich" in je einer Zeile.
 * Gemeinsam genutzt vom Teambericht und vom Gesamtbild. Keine Zahl, kein Gesamtwert: die Zustaende sind Woerter
 * mit einem Kreis-Symbol. Im Druck steht alles offen.
 */
export function TeamWorkstyleSummary({
  findings,
  people,
  locale = "de",
  setupHref,
  audience = "team",
}: {
  findings: Entry[];
  people: { id: string; name: string; profile: ProductProfile }[];
  locale?: AppLocale;
  setupHref: (area: AreaKey) => string | null;
  /** Begleitung (03.12.2026): Ueberschriften in der dritten Person, die Fragen stehen als "Frage ans Team". */
  audience?: "team" | "staff";
}) {
  const staff = audience === "staff";
  const similar = findings.filter(({ finding }) => finding.kind === "similar" && /SIMILAR\.(UPPER|LOWER)/.test(finding.claim));
  const close = findings.filter(({ finding }) => finding.kind === "similar" && finding.claim.endsWith("NO_DIRECTION"));
  const opposite = findings.filter(({ finding }) => finding.kind === "opposite");
  const nuance = findings.filter(({ finding }) => finding.kind === "nuance");
  const states = locale === "en" ? STATE_EN : STATE_DE;

  // "Mehr dazu" je Kachel: aufgeklappt sieht man mehr, ohne dass es ueberall zugleich offen steht.
  const tileDetails: Partial<Record<AreaKey, ReactNode>> = Object.fromEntries(
    findings
      .filter(({ finding }) => finding.kind !== "insufficient")
      .map(({ area, finding }) => [
        area.key,
        <div key={area.key} className="rp-more-body">
          <p>{finding.summary}</p>
          {/* Etwas verschieden (03.12.2026): ein Satz, worauf man achten kann. */}
          {finding.hint ? (
            <p data-nuance-hint>
              <b>{staff ? reportText(locale, "Worauf das Team achten kann: ", "What the team can watch for: ") : reportText(locale, "Worauf ihr achten könnt: ", "What to watch for: ")}</b>
              {finding.hint}
            </p>
          ) : null}
          {finding.situations.length > 0 && (
            <div className="rp-sit">
              <p className="rp-sit-title">{reportText(locale, "So haben sie in einzelnen Situationen geantwortet", "How they answered in individual situations")}</p>
              {finding.situations.map((s) => (
                <div key={s.item} className="rp-sit-row">
                  <p className="rp-sit-q">{s.label.charAt(0).toUpperCase() + s.label.slice(1)}</p>
                  <ul>
                    {s.groups.map((g) => (
                      <li key={g.names.join()}>
                        <b>{g.names.join(", ")}:</b> {g.answers.join(" / ")}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {finding.kind === "opposite" ? (
            <Link className="ws-no-print rp-btn" href={`#k-${area.key}`}>
              {staff ? reportText(locale, "Zur Karte „Das sollte das Team klären“", "To the card “What the team should settle”") : reportText(locale, "Zur Karte „Das solltet ihr klären“", "To the card “What to settle”")}
            </Link>
          ) : finding.kind === "similar" && finding.question ? (
            <p className="rp-sit-q">
              <b>{reportText(locale, "Zum Weiterdenken: ", "To think about: ")}</b>
              {finding.question}
              {setupHref(area.key) ? (
                <>
                  {" "}
                  <Link className="ws-no-print" style={{ color: "var(--rp-c0)" }} href={setupHref(area.key)!}>
                    {reportText(locale, "Im Founder Setup festhalten", "Record in Founder Setup")}
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}
        </div>,
      ]),
  );

  return (
    <>
      <WorkstyleGlance
        locale={locale}
        people={people}
        title={reportText(locale, "Alle sechs Bereiche", "All six areas")}
        columns={3}
        hideNote
        sentences={Object.fromEntries(findings.map(({ area }) => [area.key, ""]))}
        details={tileDetails}
        states={Object.fromEntries(
          findings
            .filter(({ finding }) => finding.kind !== "insufficient")
            .map(({ area, finding }) => [area.key, { label: states[finding.kind as "similar" | "nuance" | "opposite"], tone: finding.kind as "similar" | "nuance" | "opposite" }]),
        )}
      />

      <details className="ws-details rp-how">
        <summary>{reportText(locale, "Was das bedeuten kann", "What this can mean")}</summary>
        <p>
          {reportText(
            locale,
            "Jeder Punkt ist eine Situation aus dem Fragebogen. Liegen die Punkte einer Person beieinander, geht ihre Richtung durchgehend dorthin; liegen sie verstreut, kommt es auf die Situation an. Links und rechts sind gleichwertig. Es gibt keinen Gesamtwert und keine Rangfolge. Die beiden Pole und die Antworten im Einzelnen stehen unter „Mehr dazu“.",
            "Each dot is one situation from the questionnaire. When a person’s dots sit together, their direction is consistent; when they are spread out, it depends on the situation. Neither end is better. There is no overall score or ranking. The two poles and the individual answers are under “More”.",
          )}
        </p>
      </details>

      {opposite.length > 0 && (
        <section aria-labelledby="ws-clarify-title" style={{ display: "grid", gap: 12 }}>
          <h2 id="ws-clarify-title" className="rp-label">{staff ? reportText(locale, "Das sollte das Team vor dem Gründen klären", "What the team should settle before founding") : reportText(locale, "Das solltet ihr vor dem Gründen klären", "What to settle before you found")}</h2>
          {opposite.map(({ area, finding }, index) => {
            const [head, rest] = splitFirst(finding.summary);
            return (
              <details key={area.key} id={`k-${area.key}`} className="ws-details ws-text-card ws-friction rp-acc" data-claim={finding.claim} open={index === 0}>
                <summary className="ws-summary-keep">
                  <span className="rp-acc-t">
                    <b>{area.team}</b>
                    <span>{head}</span>
                  </span>
                  <span className="rp-chev" aria-hidden="true" />
                </summary>
                <div className="rp-acc-body">
                  {rest ? <p>{rest}</p> : null}
                  {finding.hypothesis && (
                    <dl className="rp-dl">
                      <div>
                        <dt>{reportText(locale, "Im Alltag", "In everyday work")}</dt>
                        <dd className="rp-soft">{finding.hypothesis}</dd>
                      </div>
                    </dl>
                  )}
                  {finding.question && (
                    <div className="rp-todo">
                      <span className="rp-todo-label">{staff ? reportText(locale, "Frage ans Team", "Question for the team") : reportText(locale, "Legt vor dem Gründen fest", "Agree before you found")}</span>
                      <p>{finding.question}</p>
                      {/* Vorschlag zum Ausprobieren (03.12.2026): ein Startpunkt, fuer alle gleich; die Begleitung liest ihn als Vorschlag fuers Team. */}
                      {finding.proposal ? (
                        <div className="mt-3 rounded-xl bg-white/70 px-3 py-2" data-proposal>
                          <span className="rp-todo-label">{staff ? reportText(locale, "Vorschlag fürs Team", "Suggestion for the team") : reportText(locale, "Vorschlag zum Ausprobieren", "Something to try")}</span>
                          <p>{finding.proposal}</p>
                          <p className="text-xs text-slate-500">{locale === "en" ? TRY_NOTE.en : TRY_NOTE.de}</p>
                        </div>
                      ) : null}
                      {setupHref(area.key) && (
                        <Link className="ws-no-print rp-btn" href={setupHref(area.key)!}>
                          {reportText(locale, "Im Founder Setup festhalten", "Record in Founder Setup")}
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </section>
      )}

      {(nuance.length > 0 || similar.length > 0 || close.length > 0) && (
        <div className="rp-two">
          {nuance.length > 0 && (
            <section aria-labelledby="ws-differ-title" className="ws-text-card">
              <h2 id="ws-differ-title" className="rp-label">{reportText(locale, "Etwas verschieden", "A bit different")}</h2>
              <ul className="rp-list">
                {nuance.map(({ area, finding }) => (
                  <li key={area.key} data-claim={finding.claim}>
                    <b>{area.team}</b>
                    <span>{splitFirst(finding.summary)[0]}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(similar.length > 0 || close.length > 0) && (
            <section aria-labelledby="ws-similar-title" className="ws-text-card">
              <h2 id="ws-similar-title" className="rp-label">{reportText(locale, "Ähnlich", "Similar")}</h2>
              <ul className="rp-list">
                {[...similar, ...close].map(({ area, finding }) => (
                  <li key={area.key} data-claim={finding.claim}>
                    <b>{area.team}</b>
                    <span>{splitFirst(finding.summary)[0]}</span>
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

