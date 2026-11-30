import type { ReactNode } from "react";
import type { AppLocale } from "@/i18n/config";
import type { CapabilityArea } from "@/features/capability/capabilityTypes";
import { componentRows, type CapabilityPerson } from "@/features/reporting/workstyle/componentsModel";
import { openResponsibilityRows } from "@/features/reporting/workstyle/ComponentMatrix";
import { reportText } from "@/features/reporting/workstyle/display";
import { ExpandAllButton } from "@/features/profile/ExpandAllButton";
import capabilityDe from "../../../messages/de/capability.json";
import capabilityEn from "../../../messages/en/capability.json";
import "@/features/profile/profile-cards.css";

/**
 * "Fähigkeiten & Verantwortung" als Kartenvorschau (30.11.2026), im selben Stil wie das Ich-Profil und "Wir auf einen Blick":
 * oben das Wichtigste ohne Klick - wo Verantwortung noch zu klären ist und was jede Person mitbringt -, darunter (aufklappbar) die vollständige
 * Aufstellung nach Komponenten. Alles kommt fertig herein; diese Datei lädt nichts und rechnet nur um, was `componentRows` schon liefert.
 * Selbstauskünfte, keine Bewertung: Erfahrung ist kein Verantwortungswunsch, ein Wunsch noch keine Rolle.
 */
const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
const ICON_OPEN = <Svg><circle cx="12" cy="12" r="8" /><path d="M12 8v5M12 16.5v.01" /></Svg>;
const ICON_PERSON = <Svg><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 4-6 7-6s6 2 7 6" /></Svg>;
const ICON_STACK = <Svg><path d="M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" /></Svg>;
const CHEVRON = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const TONES = ["pc-e", "pc-a", "pc-c", "pc-i"] as const;

function More({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="pc-more">
      <summary>
        {label}
        {CHEVRON}
      </summary>
      <div className="pc-detail">{children}</div>
    </details>
  );
}

export function TeamCapabilityCards({
  people,
  areas,
  locale,
  matrix,
  exampleHref,
}: {
  people: CapabilityPerson[];
  areas: CapabilityArea[];
  locale: AppLocale;
  /** Die vollständige Aufstellung nach Komponenten (`ComponentMatrix`), aufklappbar unter den Karten. */
  matrix: ReactNode;
  /** Link zum Beispielbericht (erfundene Personen), falls vorhanden. */
  exampleHref?: string;
}) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  const labels = (locale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>;
  const areaName = (id: string) => labels[id] ?? id;
  const rows = componentRows(people, areas);
  const open = openResponsibilityRows(people, areas).slice(0, 8);

  const perPerson = people.map((person) => {
    const mine = rows.flatMap((row) => {
      const cell = row.cells.find((c) => c.personId === person.person_id);
      return cell?.entry ? [{ row, entry: cell.entry }] : [];
    });
    return {
      person,
      own: mine.filter((m) => m.entry.ownership_wish === "own"),
      contribute: mine.filter((m) => m.entry.ownership_wish === "contribute"),
      experienced: mine.filter((m) => (m.entry.application_level ?? 0) >= 4),
      all: mine,
    };
  });

  return (
    <div className="pc-root" id="faehigkeiten-karten">
      <div className="pc-bar">
        <ExpandAllButton target="#faehigkeiten-karten" openLabel={r("Alles aufklappen", "Expand all")} closeLabel={r("Alles zuklappen", "Collapse all")} />
      </div>
      <div className="pc-grid">
        <article className="pc-card pc-r pc-s12" id="fk-offen" aria-labelledby="fk-offen-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICON_OPEN}</span>
              <h3 id="fk-offen-titel">{r("Wo Verantwortung noch zu klären ist", "Where responsibility is still to be clarified")}</h3>
            </div>
            {open.length > 0 ? (
              <ul className="pc-chips">
                {open.map((row) => (
                  <li className="pc-chip" key={row.area.area_id}>
                    <b>{areaName(row.area.area_id)}:</b> {row.states.includes("OPEN_INTERNAL") ? r("niemand bisher", "nobody yet") : r("mehrere möchten", "several would like to")}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pc-muted">{r("In den Bereichen mit Angaben ist keine Verantwortung offen.", "No responsibility is open in the areas with entries.")}</p>
            )}
          </div>
          <div className="pc-foot">
            <span className="pc-muted">{r("Ein Verantwortungswunsch ist noch keine Vereinbarung. Festgehalten wird im Founder Setup.", "A wish to take responsibility is not an agreement yet. Agreements are recorded in Founder Setup.")}</span>
            {exampleHref ? <a href={exampleHref}>{r("Beispielbericht ansehen →", "See an example report →")}</a> : <span />}
          </div>
        </article>

        {perPerson.map(({ person, own, contribute, experienced, all }, index) => {
          const tone = TONES[index % TONES.length];
          const head = [...own.map((m) => ({ m, tag: r("Verantwortung", "Responsibility") })), ...contribute.map((m) => ({ m, tag: r("Beitragen", "Contribute") }))].slice(0, 5);
          return (
            <article key={person.person_id} className={`pc-card ${tone} pc-s6`} aria-label={person.name}>
              <div className="pc-in">
                <div className="pc-head">
                  <span className="pc-ico">{ICON_PERSON}</span>
                  <h3>{person.name}</h3>
                </div>
                {head.length > 0 ? (
                  <ul className="pc-chips">
                    {head.map(({ m, tag }) => (
                      <li className="pc-chip" key={m.row.area.area_id}>
                        {areaName(m.row.area.area_id)} · <b>{tag}</b>
                      </li>
                    ))}
                  </ul>
                ) : experienced.length > 0 ? (
                  <ul className="pc-chips">
                    {experienced.slice(0, 5).map((m) => (
                      <li className="pc-chip pc-line" key={m.row.area.area_id}>
                        {areaName(m.row.area.area_id)} · {r("viel Erfahrung", "a lot of experience")}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="pc-muted">{all.length > 0 ? r("Angaben geteilt, noch ohne Verantwortungswunsch.", "Entries shared, no wish to take responsibility yet.") : r("Noch nichts geteilt.", "Nothing shared yet.")}</p>
                )}
              </div>
              {all.length > head.length ? (
                <More label={r(`Alle ${all.length} Bereiche`, `All ${all.length} areas`)}>
                  <ul className="pc-chips">
                    {all.map((m) => (
                      <li className="pc-chip pc-line" key={m.row.area.area_id}>
                        {areaName(m.row.area.area_id)}
                      </li>
                    ))}
                  </ul>
                </More>
              ) : null}
            </article>
          );
        })}

        <article className="pc-card pc-s pc-s12" id="fk-komponenten" aria-labelledby="fk-komponenten-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICON_STACK}</span>
              <h3 id="fk-komponenten-titel">{r("Aufstellung nach Komponenten", "Line-up by components")}</h3>
            </div>
            <p className="pc-muted">
              {r(
                "Welche Bereiche im Team liegen sollten, welche sich zukaufen lassen und wo es auf das Vorhaben ankommt. Nach Günter Faltin (Kopf schlägt Kapital); die Einordnung ist redaktionell.",
                "Which areas should sit inside the team, which can be sourced and where it depends on the venture. After Günter Faltin (Kopf schlägt Kapital); the classification is editorial.",
              )}
            </p>
          </div>
          <More label={r("Vollständige Aufstellung ansehen", "See the full line-up")}>{matrix}</More>
        </article>
      </div>
    </div>
  );
}
