import type { ReactNode } from "react";
import type { AppLocale } from "@/i18n/config";
import { workstyleAreas, workstylePoles, reportText } from "./display";
import { type AreaKey, type ProductProfile } from "@/features/reporting/workstyle/model";
import { glanceSentence, overviewMark, situationDots, type OverviewMark, type SituationDot } from "@/features/reporting/workstyle/narrative";

/**
 * "Deine Arbeitsweise auf einen Blick" / "Euer Zusammenspiel auf einen Blick"
 * (Phase 11.7B, ersetzt die "Workstyle Signature"; Align-Berichte 11/2026: neue Form).
 *
 * Ein Feld je Bereich mit kurzen, gleichwertigen Polen. Je Person eine eigene Spur - auch bei zwei
 * Personen; der Name steht direkt an der Spur, jede Person hat ihre feste Farbe. Jede beantwortete
 * Situation ist ein Punkt: liegen sie beieinander, geht die Richtung durchgehend dorthin; liegen sie
 * verstreut, kommt es auf die Situation an.
 *
 * Logik unveraendert (`overviewMark`): Punkt nur bei getragener Richtung, weicher Balken
 * "je nach Situation" bei gemischten Antworten, leere Linie bei zu wenigen Antworten. Kein Radar,
 * kein Gesamtwert, kein Prozent. Das Zustandswort im Teamvergleich hat ein Kreis-Symbol: Abstand der
 * Kreise = Unterschied. Es ist ein Wort-Symbol und keine Zahl.
 */
type Person = { id: string; name: string; profile: ProductProfile };

function poleFor(area: AreaKey, position: number, locale: AppLocale) {
  return position <= 1 ? workstylePoles(locale)[area].left : position >= 3 ? workstylePoles(locale)[area].right : reportText(locale, "in der Mitte", "in the middle");
}

function describe(area: AreaKey, mark: OverviewMark, locale: AppLocale) {
  // Eine Richtung in der Mitte ist keine "klare Richtung": dann "meist in der Mitte".
  if (mark.kind === "point" && mark.position === 2) return reportText(locale, "meist in der Mitte", "mostly in the middle");
  if (mark.kind === "point") return locale === "en" ? `Consistently: ${poleFor(area, mark.position, locale)}` : `durchgehend: ${poleFor(area, mark.position, locale)}`;
  if (mark.kind === "range") return locale === "en" ? `Depends on the situation, between “${poleFor(area, mark.from, locale)}” and “${poleFor(area, mark.to, locale)}”` : `je nach Situation, zwischen „${poleFor(area, mark.from, locale)}“ und „${poleFor(area, mark.to, locale)}“`;
  return reportText(locale, "noch zu wenige Antworten", "Not enough responses yet");
}

export type AreaState = { label: string; tone: "opposite" | "nuance" | "similar" };

/** Zwei Kreise: je weiter auseinander, desto verschiedener - nur ein Zeichen zum Wort daneben. */
export function StateVenn({ tone }: { tone: AreaState["tone"] }) {
  const gap = { similar: 5, nuance: 10, opposite: 18 }[tone];
  return (
    <svg className="rp-venn" viewBox="0 0 40 20" aria-hidden="true">
      <circle cx={20 - gap / 2} cy="10" r="7.5" className="va" />
      <circle cx={20 + gap / 2} cy="10" r="7.5" className="vb" />
    </svg>
  );
}

function Track({ area, mark, name, locale, dots = [], index = 0 }: { area: AreaKey; mark: OverviewMark; name: string | null; locale: AppLocale; dots?: SituationDot[]; index?: number }) {
  return (
    <div className={`ws-glance-track rp-prow rp-c${index % 4} ${name ? "" : "rp-solo"}`}>
      {name ? <p className="rp-pn">{name}</p> : null}
      <div className="rp-trk" aria-hidden="true">
        {mark.kind === "point" && (dots.length === 0 || !name) ? (
          <span className="ws-glance-point rp-big" style={{ left: `calc(24px + (100% - 48px) * ${mark.position / 4})` }} />
        ) : mark.kind === "range" && (dots.length === 0 || !name) ? (
          <span className="ws-glance-range rp-span" style={{ left: `calc(24px + (100% - 48px) * ${mark.from / 4} - 6px)`, width: `calc((100% - 48px) * ${(mark.to - mark.from) / 4} + 12px)` }} />
        ) : null}
        {/* Jede beantwortete Situation ein Punkt: Haeufung = durchgehend, Streuung = je nach Situation.
            Mehrere Situationen auf derselben Stufe stehen leicht versetzt nebeneinander. */}
        {dots.map((dot, i) => {
          const same = dots.filter((other) => other.position === dot.position);
          const offset = (same.indexOf(dot) - (same.length - 1) / 2) * 12;
          return (
            <span
              key={dot.itemKey}
              data-situation-dot={dot.itemKey}
              title={`${dot.situation}: ${dot.answer}`}
              className="ws-glance-dot rp-dot"
              style={{ left: `calc(24px + (100% - 48px) * ${dot.position / 4} + ${offset}px)`, zIndex: i + 1 }}
            />
          );
        })}
      </div>
      {dots.length > 0 ? (
        <ul className="sr-only">
          {dots.map((dot) => (
            <li key={dot.itemKey}>{`${dot.situation}: ${dot.answer}`}</li>
          ))}
        </ul>
      ) : null}
      <span className="sr-only">{`${name ? `${name}: ` : ""}${describe(area, mark, locale)}`}</span>
      {/* Bei einer Person sagt der Satz darunter dasselbe - dann keine Doppelung. */}
      {name && mark.kind === "none" ? <p className="rp-note" style={{ gridColumn: "2", margin: 0 }}>{reportText(locale, "Noch zu wenige Antworten", "Not enough responses yet")}</p> : null}
    </div>
  );
}

export function WorkstyleGlance({
  people,
  locale = "de",
  title,
  intro,
  sentences,
  states,
  details,
  columns = 2,
  hideNote = false,
  hideTitle = false,
  headingId = "ws-glance-title",
}: {
  people: Person[];
  locale?: AppLocale;
  title: string;
  intro?: string;
  /** Ein Satz je Bereich; ohne Angabe der Kurzsatz aus der Einzelperspektive. */
  sentences?: Partial<Record<AreaKey, string>>;
  /** Teamvergleich: ein Zustandswort je Bereich (keine Ampel, keine Zahl). */
  states?: Partial<Record<AreaKey, AreaState>>;
  /** Teamvergleich: je Bereich ein aufklappbarer Abschnitt "Mehr dazu" (Pole, Einzelheiten). Ohne Angabe bleiben die Pole sichtbar. */
  details?: Partial<Record<AreaKey, ReactNode>>;
  /** Spalten der Kachelreihe (Team: 3). */
  columns?: 2 | 3;
  /** Den Lesehinweis nicht hier zeigen (er steht dann an anderer Stelle, aufklappbar). */
  hideNote?: boolean;
  /** Die Ueberschrift nur fuer Screenreader (sie steht dann schon als Titel des umgebenden Abschnitts). */
  hideTitle?: boolean;
  headingId?: string;
}) {
  const many = people.length > 1;
  const list = (names: string[]) => new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(names);
  return (
    <section aria-labelledby={headingId} className="ws-glance">
      <h2 id={headingId} className={hideTitle ? "sr-only" : "rp-label"}>{title}</h2>
      {intro ? <p className="rp-note">{intro}</p> : null}
      {hideNote ? null : <p className="rp-note" style={{ margin: "10px 0 18px" }}>
        {reportText(locale, "Jeder Punkt ist eine Situation aus dem Fragebogen. Liegen die Punkte einer Person beieinander, geht ihre Richtung durchgehend dorthin; liegen sie verstreut, kommt es auf die Situation an. Links und rechts sind gleichwertig. Es gibt keinen Gesamtwert und keine Rangfolge.", "Each dot is one situation from the questionnaire. When a person’s dots sit together, their direction is consistent; when they are spread out, it depends on the situation. Neither end is better. There is no overall score or ranking.")}
      </p>}
      <div className={`ws-glance-grid rp-grid ${columns === 3 ? "rp-grid-3" : details ? "rp-grid-3 rp-cols-2" : ""} ${details ? "rp-grid-start" : ""}`} style={hideNote ? { marginTop: 14 } : undefined}>
        {workstyleAreas(locale).map((area) => {
          const ranged = many ? people.filter((p) => overviewMark(p.profile, area.key, locale).kind === "range").map((p) => p.name) : [];
          const sentence = sentences?.[area.key] ?? (people[0] ? glanceSentence(people[0].profile, area.key, locale) : null);
          const state = states?.[area.key];
          return (
            <article key={area.key} className="ws-glance-card rp-tile">
              <div className="rp-tile-head">
                <h3 className="rp-tile-title">{area.team}</h3>
                {state ? (
                  <span className={`rp-state rp-state-${state.tone}`}>
                    <StateVenn tone={state.tone} />
                    {state.label}
                  </span>
                ) : null}
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {people.map((p, n) => (
                  <Track locale={locale} key={p.id} index={n} area={area.key} mark={overviewMark(p.profile, area.key, locale)} name={many ? p.name : null} dots={situationDots(p.profile, area.key, locale)} />
                ))}
                {/* Bei einer Person stehen die Pole immer unter der Spur (sonst weiss man nicht, was links und rechts heisst);
                    im Teamvergleich stehen sie in "Mehr dazu". */}
                {many && details?.[area.key] ? null : (
                  <div className={`rp-poles ${many ? "rp-offset" : ""}`}>
                    <span>{workstylePoles(locale)[area.key].left}</span>
                    <span>{workstylePoles(locale)[area.key].right}</span>
                  </div>
                )}
              </div>
              {many && details?.[area.key] ? (
                // Die Zeile bleibt in jeder Kachel reserviert, damit "Mehr dazu" in einer Reihe auf einer Hoehe steht.
                <p className="rp-mini" aria-hidden={ranged.length === 0 ? true : undefined}>
                  {ranged.length === 0 ? "\u00a0" : locale === "en" ? `${list(ranged)}: depends on the situation` : `${list(ranged)}: kommt auf die Situation an`}
                </p>
              ) : ranged.length > 0 ? (
                <p className="rp-hint">
                  <b>{reportText(locale, "Hier kommt es auf die Situation an.", "Here it depends on the situation.")}</b>{" "}
                  {locale === "en"
                    ? `For ${list(ranged)}, the responses fall on both sides, depending on what it is about.`
                    : `Bei ${list(ranged)} liegen die Antworten auf beiden Seiten, je nachdem, worum es geht.`}
                </p>
              ) : null}
              {sentence ? <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: "var(--rp-ink2)" }}>{sentence}</p> : null}
              {details?.[area.key] ? (
                <details className="ws-details rp-tile-more">
                  <summary>{reportText(locale, "Mehr dazu", "More")}</summary>
                  <div className="rp-tile-more-body">
                    {many ? (
                      <div className="rp-poles">
                        <span>{workstylePoles(locale)[area.key].left}</span>
                        <span>{workstylePoles(locale)[area.key].right}</span>
                      </div>
                    ) : null}
                    {details[area.key]}
                  </div>
                </details>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
