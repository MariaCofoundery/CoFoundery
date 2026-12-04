import type { AppLocale } from "@/i18n/config";
import type { ProductProfile, AreaKey } from "@/features/reporting/workstyle/model";
import { overviewMark, situationDots } from "@/features/reporting/workstyle/narrative";
import { workstyleAreas, workstylePoles } from "@/features/reporting/workstyle/display";

/**
 * Eine beschriftete Linie je Arbeitsweise-Bereich: Name, Richtung als Wort, die Linie mit allen Situations-Punkten, darunter die
 * beiden gleichwertigen Pole. Eine Quelle fuer die Karte auf der Profilseite und den Langbericht (dieselbe Auswertung wie ueberall,
 * `narrative.ts`; nichts neu gerechnet). Der Punkt ist eine Situation: Haeufung = durchgehend, Streuung = je nach Situation.
 * Die Farbe kommt von aussen (`--c`), die Klassen `pc-*` stehen in `profile-cards.css`.
 */
export type WorkstyleScaleLabels = { depends: string; middle: string; notEnough: string };

export function WorkstyleScale({
  profile,
  areaKey,
  locale,
  labels,
  showName = true,
  markPole = false,
  showPoles = true,
}: {
  profile: ProductProfile;
  areaKey: AreaKey;
  locale: AppLocale;
  labels: WorkstyleScaleLabels;
  /** Ohne Namen (der Titel steht schon daneben): nur Richtung, Linie und Pole. */
  showName?: boolean;
  /** Ausfuehrlicher Bericht (Paket 5, 04.12.2026): statt „← Pol“ ueber der Linie den Pol darunter hervorheben. Mitte und „je nach Situation“ behalten ihr Etikett. */
  markPole?: boolean;
  /** Team-Bericht: die Pole nur einmal, unter der letzten Person. */
  showPoles?: boolean;
}) {
  const area = workstyleAreas(locale).find((entry) => entry.key === areaKey);
  const pole = workstylePoles(locale)[areaKey];
  const mark = overviewMark(profile, areaKey, locale);
  const dots = situationDots(profile, areaKey, locale);
  const lean = mark.kind === "point" ? (mark.position <= 1 ? "left" : mark.position >= 3 ? "right" : "middle") : null;
  const marked = markPole && (lean === "left" || lean === "right") ? lean : null;
  const direction = marked
    ? null
    : mark.kind === "range"
      ? labels.depends
      : lean === "left"
        ? `← ${pole.left}`
        : lean === "right"
          ? `→ ${pole.right}`
          : lean === "middle"
            ? labels.middle
            : labels.notEnough;
  return (
    <div className="pc-ax">
      <div className="pc-axh">
        {showName ? <b>{area?.team}</b> : <span />}
        {direction ? <span className={`pc-dir ${mark.kind === "range" ? "pc-mix" : ""}`}>{direction}</span> : <span className="sr-only">{marked === "left" ? pole.left : pole.right}</span>}
      </div>
      <div className="pc-lane" aria-hidden="true">
        {mark.kind === "range" ? <u style={{ left: `${6 + (88 * mark.from) / 4}%`, width: `${(88 * (mark.to - mark.from)) / 4}%` }} /> : null}
        {dots.map((dot, index) => {
          const same = dots.filter((other) => other.position === dot.position);
          const offset = (same.indexOf(dot) - (same.length - 1) / 2) * 9;
          return <i key={dot.itemKey} title={`${dot.situation}: ${dot.answer}`} style={{ left: `calc(${6 + (88 * dot.position) / 4}% + ${offset}px)`, zIndex: index + 1 }} />;
        })}
      </div>
      {showPoles ? (
        <div className="pc-poles" aria-hidden="true">
          <span className={marked === "left" ? "pc-pole-on" : undefined}>{pole.left}</span>
          <span className={marked === "right" ? "pc-pole-on" : undefined}>{pole.right}</span>
        </div>
      ) : null}
    </div>
  );
}
