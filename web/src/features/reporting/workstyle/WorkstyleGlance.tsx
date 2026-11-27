import type { AppLocale } from "@/i18n/config";
import { workstyleAreas, workstylePoles, reportText } from "./display";
import { type AreaKey, type ProductProfile } from "@/features/reporting/workstyle/model";
import { glanceSentence, overviewMark, situationDots, type OverviewMark, type SituationDot } from "@/features/reporting/workstyle/narrative";

/**
 * "Deine Arbeitsweise auf einen Blick" / "Euer Zusammenspiel auf einen Blick"
 * (Phase 11.7B, ersetzt die "Workstyle Signature").
 *
 * Eine Karte je Bereich mit kurzen, gleichwertigen Polen. Je Person eine
 * eigene Spur - auch bei zwei Personen; Name direkt an der Spur, keine
 * Kuerzel als alleinige Kennzeichnung.
 *
 * Logik unveraendert (`overviewMark`): Punkt nur bei getragener Richtung,
 * weicher Balken "je nach Situation" bei gemischten Antworten, leere Linie
 * bei zu wenigen Antworten. Kein Radar, kein Gesamtwert, kein Prozent.
 */
type Person = { id: string; name: string; profile: ProductProfile };

const at = (position: number) => `${position * 25}%`;

function poleFor(area: AreaKey, position: number, locale: AppLocale) {
  return position <= 1 ? workstylePoles(locale)[area].left : position >= 3 ? workstylePoles(locale)[area].right : reportText(locale, "in der Mitte", "in the middle");
}

function describe(area: AreaKey, mark: OverviewMark, locale: AppLocale) {
  if (mark.kind === "point") return locale === "en" ? `Consistent direction: ${poleFor(area, mark.position, locale)}` : `klare Richtung: ${poleFor(area, mark.position, locale)}`;
  if (mark.kind === "range") return locale === "en" ? `Depends on the situation, between “${poleFor(area, mark.from, locale)}” and “${poleFor(area, mark.to, locale)}”` : `je nach Situation, zwischen „${poleFor(area, mark.from, locale)}“ und „${poleFor(area, mark.to, locale)}“`;
  return reportText(locale, "noch zu wenige Antworten", "Not enough responses yet");
}

/** Personenfarben im Teamvergleich: je Person eine feste Farbe, nie eine Wertung. */
const PERSON_DOT = ["bg-violet-700", "bg-cyan-600", "bg-fuchsia-600", "bg-amber-600"];
const PERSON_NAME = ["text-violet-800", "text-cyan-800", "text-fuchsia-800", "text-amber-800"];

type AreaState = { label: string; tone: "opposite" | "nuance" | "similar" };
const STATE_CLASS: Record<AreaState["tone"], string> = {
  opposite: "border border-amber-200 bg-amber-50 text-amber-900",
  nuance: "bg-violet-50 text-violet-800",
  similar: "bg-emerald-50 text-emerald-800",
};

function Track({ area, mark, name, locale, dots = [], index = 0 }: { area: AreaKey; mark: OverviewMark; name: string | null; locale: AppLocale; dots?: SituationDot[]; index?: number }) {
  return (
    <div className="ws-glance-track">
      {name ? <p className={`truncate text-xs font-semibold ${PERSON_NAME[index % 4]}`}>{name}</p> : null}
      <div className="relative mx-2 h-6" aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-slate-300" />
        {[0, 1, 2, 3, 4].map((n) => (
          <span key={n} className="absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-300" style={{ left: at(n) }} />
        ))}
        {mark.kind === "point" && (dots.length === 0 || !name) ? (
          <span
            className={`ws-glance-point absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-violet-100 ${dots.length > 0 ? "bg-violet-200" : "bg-violet-600"}`}
            style={{ left: at(mark.position) }}
          />
        ) : mark.kind === "range" && (dots.length === 0 || !name) ? (
          <span
            className="ws-glance-range absolute top-1/2 h-3 -translate-y-1/2 rounded-full border border-violet-300 bg-gradient-to-r from-violet-200/80 to-cyan-200/80"
            style={{ left: `calc(${at(mark.from)} - 6px)`, width: `calc(${(mark.to - mark.from) * 25}% + 12px)` }}
          />
        ) : null}
        {/* Jede beantwortete Situation ein Punkt: Haeufung = durchgehend, Streuung = je nach Situation.
            Mehrere Situationen auf derselben Stufe stehen leicht versetzt nebeneinander. */}
        {dots.map((dot, index) => {
          const same = dots.filter((other) => other.position === dot.position);
          const offset = (same.indexOf(dot) - (same.length - 1) / 2) * 9;
          return (
            <span
              key={dot.itemKey}
              data-situation-dot={dot.itemKey}
              title={`${dot.situation}: ${dot.answer}`}
              className={`ws-glance-dot absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-white ${PERSON_DOT[index % 4]}`}
              style={{ left: `calc(${at(dot.position)} + ${offset}px - 5px)`, zIndex: index + 1 }}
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
      {name && mark.kind === "none" ? <p className="text-xs text-slate-400">{reportText(locale, "Noch zu wenige Antworten", "Not enough responses yet")}</p> : null}
      {name && mark.kind === "range" ? <p className="text-xs text-slate-500">{reportText(locale, "kommt auf die Situation an", "depends on the situation")}</p> : null}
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
  headingId = "ws-glance-title",
}: {
  people: Person[];
  locale?: AppLocale;
  title: string;
  intro?: string;
  /** Ein Satz je Bereich; ohne Angabe der Kurzsatz aus der Einzelperspektive. */
  sentences?: Partial<Record<AreaKey, string>>;
  /** Teamvergleich: ein Etikett je Bereich (Wort, keine Ampel). */
  states?: Partial<Record<AreaKey, AreaState>>;
  headingId?: string;
}) {
  const many = people.length > 1;
  return (
    <section aria-labelledby={headingId} className="ws-glance">
      <h2 id={headingId} className="text-2xl font-semibold tracking-tight text-slate-950">{title}</h2>
      {intro ? <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{intro}</p> : null}
      <div className="ws-glance-grid mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {workstyleAreas(locale).map((area) => (
          <article key={area.key} className="ws-glance-card rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-950">{area.team}</h3>
              {states?.[area.key] ? <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATE_CLASS[states[area.key]!.tone]}`}>{states[area.key]!.label}</span> : null}
            </div>
            <div className="mt-2 flex justify-between gap-4 text-xs leading-4 text-slate-500">
              <span className="max-w-[48%]">{workstylePoles(locale)[area.key].left}</span>
              <span className="max-w-[48%] text-right">{workstylePoles(locale)[area.key].right}</span>
            </div>
            <div className={`mt-2 grid ${many ? "gap-2" : "gap-1"}`}>
              {people.map((p, n) => (
                <Track locale={locale} key={p.id} index={n} area={area.key} mark={overviewMark(p.profile, area.key, locale)} name={many ? p.name : null} dots={situationDots(p.profile, area.key, locale)} />
              ))}
            </div>
            {many && people.some((p) => overviewMark(p.profile, area.key, locale).kind === "range") ? (
              <p className="mt-3 rounded-lg bg-violet-50 px-3 py-2 text-xs leading-5 text-violet-900">
                <span className="font-semibold">{reportText(locale, "Hier kommt es auf die Situation an.", "Here it depends on the situation.")}</span>{" "}
                {locale === "en"
                  ? `For ${new Intl.ListFormat("en", { type: "conjunction" }).format(people.filter((p) => overviewMark(p.profile, area.key, locale).kind === "range").map((p) => p.name))}, the responses fall on both sides, depending on what it is about.`
                  : `Bei ${new Intl.ListFormat("de", { type: "conjunction" }).format(people.filter((p) => overviewMark(p.profile, area.key, locale).kind === "range").map((p) => p.name))} liegen die Antworten auf beiden Seiten, je nachdem, worum es geht.`}
              </p>
            ) : null}
            {(sentences?.[area.key] ?? (people[0] ? glanceSentence(people[0].profile, area.key, locale) : null)) ? (
              <p className="mt-3 text-sm leading-6 text-slate-700">
                {sentences?.[area.key] ?? (people[0] ? glanceSentence(people[0].profile, area.key, locale) : null)}
              </p>
            ) : null}
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">
        {reportText(locale, "Jeder Punkt ist eine Situation aus dem Fragebogen. Liegen die Punkte einer Person beieinander, geht ihre Richtung durchgehend dorthin; liegen sie verstreut, kommt es auf die Situation an. Links und rechts sind gleichwertig. Es gibt keinen Gesamtwert und keine Rangfolge.", "Each dot is one situation from the questionnaire. When a person\u2019s dots sit together, their direction is consistent; when they are spread out, it depends on the situation. Neither end is better. There is no overall score or ranking.")}
      </p>
    </section>
  );
}
