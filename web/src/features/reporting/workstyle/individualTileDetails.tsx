import type { ReactNode } from "react";
import type { AppLocale } from "@/i18n/config";
import { reportText } from "./display";
import type { AreaKey, ProductProfile } from "@/features/reporting/workstyle/model";
import { glanceSentence, type individualNarratives, type OtherReader } from "@/features/reporting/workstyle/narrative";

/**
 * "Mehr dazu" je Bereich fuer die Kacheln der Einzelperson (Align-Berichte 11/2026).
 *
 * Eine Quelle fuer den Einzelbericht (`IndividualWorkstyle`) und die Kurzfassung auf der Profilseite
 * (`WorkstyleProfileSummary`): Beschreibung, "Fuers Team", Situationen im Einzelnen. Bereiche mit zu wenigen Antworten
 * bekommen keine Beschreibung. Dieselbe Auswertung wie ueberall (`narrative.ts`), nichts neu gerechnet.
 */
export function individualTileDetails({
  profile,
  locale,
  other,
  narratives,
  reader,
}: {
  profile: ProductProfile;
  locale: AppLocale;
  other: boolean;
  narratives: { area: { key: AreaKey }; narrative: ReturnType<typeof individualNarratives>[number]["narrative"] }[];
  /** Andere Lesende: derselbe Kurzsatz in der dritten Person wie auf der Kachel (05.12.2026). */
  reader?: OtherReader;
}): Partial<Record<AreaKey, ReactNode>> {
  return Object.fromEntries(
    narratives
      .filter(({ narrative: n }) => n.pattern.kind !== "insufficient")
      .map(({ area, narrative: n }) => [
        area.key,
        <div key={area.key} className="rp-more-body" data-claim={n.claim}>
          {n.core !== glanceSentence(profile, area.key, locale, reader) && <p>{n.core}</p>}
          {n.exception && <p>{n.exception}</p>}
          {n.note && <p className="rp-sit-q" style={{ color: "var(--rp-mut)" }}>{n.note}</p>}
          {!other && n.teamHint && (
            <p>
              <b>{reportText(locale, "Fürs Team: ", "For your team: ")}</b>
              {n.teamHint}
            </p>
          )}
          {n.situations.length > 0 && (
            <div className="rp-sit">
              <p className="rp-sit-title">{reportText(locale, "Die Situationen im Einzelnen", "The situations in detail")}</p>
              {n.situations.map((sit) => (
                <div key={sit.label} className="rp-sit-row">
                  <p className="rp-sit-q"><b>{sit.label}:</b> {sit.items.join("; ")}</p>
                </div>
              ))}
            </div>
          )}
          {n.itemNotes.length > 0 && (
            <ul className="rp-sit-row" style={{ listStyle: "disc", paddingLeft: 18, margin: 0, font: "13px/1.5 var(--rp-sans)", color: "var(--rp-ink2)" }}>
              {n.itemNotes.map((note) => (
                <li key={note.claim} data-claim={note.claim}>
                  {note.text}
                </li>
              ))}
            </ul>
          )}
          {n.missing > 0 && (
            <p className="rp-sit-q" style={{ color: "var(--rp-mut)" }}>
              {locale === "en" ? `${n.missing} ${n.missing === 1 ? "situation has" : "situations have"} the response “I cannot assess this yet”. These are not included here.` : <>Bei {n.missing === 1 ? "einer Situation" : `${n.missing} Situationen`} {n.missing === 1 ? "steht" : "stehen"} „Kann ich noch nicht einschätzen“ – sie zählen hier nicht mit.</>}
            </p>
          )}
        </div>,
      ]),
  );
}
