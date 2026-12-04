import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { AI_LEVEL, STARTUP_TYPES, areasForTypes, startupTypesFromParam, toggleStartupType } from "@/features/capability/areaAssessments";
import type { CapabilityArea } from "@/features/capability/capabilityTypes";
import { componentRows, type CapabilityPerson } from "@/features/reporting/workstyle/componentsModel";
import { componentSituation, ownershipLines, someMissing, sourcingKinds } from "@/features/reporting/langbericht/componentCopy";
// Eigene Styles, damit die Tabelle auch ausserhalb des Langberichts (im Teambericht) richtig aussieht.
import "@/features/reporting/langbericht/langbericht.css";
import { AI_CHIP, SOURCING_CHIP, WISH, WISH_EN, areaName, experienceChip, familyName } from "@/features/reporting/workstyle/ComponentMatrix";

/**
 * "Wer was übernimmt (Komponenten)" im Team-Langbericht: eine Tabelle, nach Fähigkeitsfamilien gruppiert, je Bereich eine Zeile
 * (Einordnung, wer was angegeben hat, Lage in einem Satz mit Namen). Paket 3 (04.12.2026): oben, wer was verantworten möchte, und
 * die drei Arten von Bereichen mit ihren Wegen einmal statt in jeder Zeile; der Hintergrund (Faltin, KI-Einstufung) steht am Schluss. Dieselbe Auswertung wie `ComponentMatrix`
 * (`componentRows`), nur anders gezeigt: Erfahrung, Verantwortungswunsch und Einordnung bleiben getrennte Angaben, keine Note,
 * keine Ampel. „Nur Klärungsbedarf zeigen“ ist reines CSS (Kontrollkästchen), es wird nichts gespeichert.
 */
const text = (locale: AppLocale, de: string, en: string) => (locale === "en" ? en : de);

function Dots({ level }: { level: number }) {
  return (
    <span className="lbc-dots" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= level ? "f" : ""} />
      ))}
    </span>
  );
}

export function ComponentTable({
  people,
  areas,
  locale,
  startupType,
  typeHref,
  example = false,
  hours = null,
  audience = "team",
}: {
  people: CapabilityPerson[];
  areas: CapabilityArea[];
  locale: AppLocale;
  startupType: string | null;
  typeHref?: (id: string | null) => string;
  example?: boolean;
  /** Stundenangaben je Person aus dem Vorhaben-Vergleich (Frage C01); nur wenn alle abgegeben und geteilt haben. */
  hours?: { name: string; text: string }[] | null;
  /** Begleitung (03.12.2026): "das Team" statt "ihr", sonst dieselbe Tabelle. */
  audience?: "team" | "staff";
}) {
  const staff = audience === "staff";
  const types = startupTypesFromParam(startupType);
  const coreIds = new Set<string>(types.flatMap((entry) => entry.core));
  const typeNames = types.map((entry) => (locale === "en" ? entry.en : entry.de));
  const all = componentRows(people, areasForTypes(areas, types));
  const rows = all.filter((r) => r.cells.some((c) => c.entry));
  const empty = all.length - rows.length;
  const needsTalk = (r: (typeof rows)[number]) =>
    r.states.includes("OPEN_INTERNAL") ||
    r.states.includes("MULTI_COVERED") ||
    (r.externalPreference.length > 0 && r.sourcing === "internal_only");
  const families = [...new Set(rows.map((r) => r.area.family_id))].map((id) => ({ id, rows: rows.filter((r) => r.area.family_id === id) }));
  const unknownCore = types.length ? all.filter((r) => coreIds.has(r.area.area_id) && !r.cells.some((c) => c.entry)).map((r) => areaName(r.area.area_id, locale)) : [];

  const own = ownershipLines(rows, (id) => areaName(id, locale), locale);
  const kinds = sourcingKinds(locale, audience);

  return (
    <div className="lbc">
      <p className="lb-lead">
        {text(
          locale,
          staff
            ? "Ein Startup muss nicht alles selbst können. Manches gehört ins Team, vieles lässt sich zukaufen: als Dienstleistung, als Werkzeug oder als Software. Hier siehst du, wer im Team wo Erfahrung mitbringt, wer etwas verantworten möchte und wo noch etwas offen ist."
            : "Ein Startup muss nicht alles selbst können. Manches gehört ins Team, vieles lässt sich zukaufen: als Dienstleistung, als Werkzeug oder als Software. Hier seht ihr, wer von euch wo Erfahrung mitbringt, wer etwas verantworten möchte und wo noch etwas offen ist.",
          staff
            ? "A startup does not have to do everything itself. Some things belong in the team, a lot can be sourced: as a service, a tool or software. Here you can see who in the team brings experience where, who wants to take responsibility for something and what is still open."
            : "A startup does not have to do everything itself. Some things belong in the team, a lot can be sourced: as a service, a tool or software. Here you can see who of you brings experience where, who wants to take responsibility for something and what is still open.",
        )}
      </p>

      {rows.length > 0 ? (
        <div className="lbc-own" data-lbc-own>
          <h3>{text(locale, "Wer was verantworten möchte", "Who wants to take responsibility for what")}</h3>
          {own.none ? (
            <p className="lb-body">{own.none}</p>
          ) : (
            <ul className="lb-glance">
              {own.people.map((person, index) => (
                <li key={person.name}>
                  <b>{person.name}</b>{" "}
                  {index === 0
                    ? text(locale, `möchte Verantwortung übernehmen für ${person.areas}.`, `wants to take responsibility for ${person.areas}.`)
                    : text(locale, `für ${person.areas}.`, `for ${person.areas}.`)}
                </li>
              ))}
              {own.shared.map((line) => <li key={line}>{line}</li>)}
            </ul>
          )}
        </div>
      ) : null}

      {hours && hours.length > 0 ? (
        <div className="lbc-hours" role="group" aria-label={text(locale, "Zeit im Team", "Time in the team")}>
          {hours.map((h) => (
            <div key={h.name}>
              <b>{h.name}</b>
              {h.text}
            </div>
          ))}
          <p className="lb-muted">{staff
            ? text(locale, "Eigene Angabe aus dem Vorhaben-Vergleich: so viel Zeit pro Woche kann jede:r in den nächsten zwölf Wochen verlässlich einplanen.", "Self-reported in the venture comparison: the time each person can reliably plan per week over the next twelve weeks.")
            : text(locale, "Eigene Angabe aus „Euer Vorhaben“: so viel Zeit pro Woche kann jede:r in den nächsten zwölf Wochen verlässlich einplanen.", "Self-reported in “Your venture”: the time each person can reliably plan per week over the next twelve weeks.")}</p>
        </div>
      ) : null}

      {typeHref && !example ? (
        <nav className="lbc-types no-print" aria-label={text(locale, "Art des Vorhabens", "Type of venture")}>
          <span>{staff ? text(locale, "Das Vorhaben ist (auch mehrere)", "The venture is (several allowed)") : text(locale, "Euer Vorhaben ist (auch mehrere)", "Your venture is (several allowed)")}</span>
          <Link href={typeHref(null)} scroll={false} className={types.length ? "" : "on"} aria-current={types.length ? undefined : "true"}>
            {text(locale, "Keine Angabe", "Not specified")}
          </Link>
          {STARTUP_TYPES.map((entry) => (
            <Link key={entry.id} href={typeHref(toggleStartupType(startupType, entry.id))} scroll={false} className={types.some((t) => t.id === entry.id) ? "on" : ""} aria-pressed={types.some((t) => t.id === entry.id)}>
              {locale === "en" ? entry.en : entry.de}
            </Link>
          ))}
        </nav>
      ) : null}
      {types.length ? (
        <p className="lb-muted">
          {text(locale, `Bei „${typeNames.join(" + ")}“ sollte die Verantwortung für die Kernbereiche im Team liegen, die Arbeit selbst nicht unbedingt. Auch die Etiketten passen sich an; bei mehreren Arten gilt jeweils das strengere.`, `For “${typeNames.join(" + ")}”, responsibility for the core areas should sit in the team, not necessarily the work itself. The labels adapt too; for several types, the stricter one applies.`)}
          {unknownCore.length > 0
            ? " " + text(locale, `Zu diesen Kernbereichen hat bisher niemand etwas angegeben: ${unknownCore.join(", ")}.`, `Nobody has entered anything yet for these core areas: ${unknownCore.join(", ")}.`)
            : ""}
        </p>
      ) : null}

      <div className="lb-callout lbc-kinds" data-lbc-kinds>
        <b>{text(locale, "Drei Arten von Bereichen", "Three kinds of areas")}</b>
        <dl>
          {kinds.map((kind) => {
            const chip = SOURCING_CHIP[kind.sourcing];
            return (
              <div key={kind.sourcing}>
                <dt><span className={`lbc-k lbc-${chip.tone}`}>{locale === "en" ? chip.en : chip.de}</span></dt>
                <dd>
                  {kind.meaning}
                  <span className="lbc-kinds-ways">{text(locale, "Mögliche Wege: ", "Possible ways: ")}{kind.ways.join(" · ")}</span>
                </dd>
              </div>
            );
          })}
        </dl>
        <p className="lb-muted">
          {staff
            ? text(locale, "Auch was das Team zukauft, verantwortet jemand im Team: Auswahl und Qualität bleiben dort. Das KI-Etikett sagt, wie viel KI in einem Bereich übernehmen kann.", "Even what the team sources, someone in the team answers for: choice and quality stay there. The AI label says how much AI can take on in an area.")
            : text(locale, "Auch was ihr zukauft, verantwortet jemand von euch: Auswahl und Qualität bleiben bei euch. Das KI-Etikett sagt, wie viel KI in einem Bereich übernehmen kann.", "Even what you source, one of you answers for: choice and quality stay with you. The AI label says how much AI can take on in an area.")}
        </p>
      </div>

      <div className="lb-callout">
        <b>{staff ? text(locale, "So liest du die Tabelle", "How to read the table") : text(locale, "So lest ihr die Tabelle", "How to read the table")}</b>
        {staff
          ? text(locale, "Die Punkte zeigen, wie viel Erfahrung jede:r nach eigener Angabe mitbringt, die Raute ◆, wer den Bereich verantworten möchte. Aufgeklappt siehst du die Angaben im Einzelnen. Wer was übernimmt, vereinbart das Team im Founder Setup.", "The dots show how much experience each person brings, by their own account; the ◆ marks who wants to take responsibility for the area. Open a row to see the details. Who takes on what, the team agrees in Founder Setup.")
          : text(locale, "Die Punkte zeigen, wie viel Erfahrung jede:r nach eigener Angabe mitbringt, die Raute ◆, wer den Bereich verantworten möchte. Aufgeklappt seht ihr die Angaben im Einzelnen. Wer was übernimmt, vereinbart ihr im Founder Setup.", "The dots show how much experience each person brings, by their own account; the ◆ marks who wants to take responsibility for the area. Open a row to see the details. Who takes on what, you agree in Founder Setup.")}
      </div>

      {rows.length === 0 ? (
        <p className="lb-body">{text(locale, "Es sind noch keine Angaben zu Fähigkeiten sichtbar.", "No skills entries are visible yet.")}</p>
      ) : (
        <>
          <input type="checkbox" id="lbc-gaps" className="lbc-gaps-box" />
          <label htmlFor="lbc-gaps" className="lbc-tog no-print">{text(locale, "Nur zeigen, wo noch etwas zu klären ist", "Only show where something is open")}</label>
          <div className="lbc-matrix" role="list">
            {families.map((group) => (
              <div key={group.id} className="lbc-group" data-gaps={group.rows.some(needsTalk) ? "1" : "0"}>
                <div className="lbc-grp">{familyName(group.id, locale)}</div>
                {group.rows.map((row) => {
                  const source = SOURCING_CHIP[row.sourcing as string] ?? null;
                  const situation = componentSituation(row, locale, audience);
                  const ai = AI_LEVEL[row.area.area_id] ?? null;
                  const core = coreIds.has(row.area.area_id);
                  const talk = needsTalk(row);
                  const withEntry = row.cells.filter((c) => c.entry);
                  const without = row.cells.filter((c) => !c.entry).map((c) => c.name);
                  return (
                    <details key={row.area.area_id} className="lbc-row" data-gap={talk ? "1" : "0"} role="listitem">
                      <summary>
                        <span className="lbc-nm">
                          <b>
                            {areaName(row.area.area_id, locale)}
                            {core ? <span className="lbc-core">{text(locale, "Kernbereich", "Core area")}</span> : null}
                          </b>
                        </span>
                        <span className="lbc-src">{source ? <span className={`lbc-k lbc-${source.tone}`}>{locale === "en" ? source.en : source.de}</span> : null}</span>
                        <span className="lbc-ppl">
                          {withEntry.map((c) => (
                            <span key={c.personId}>
                              <em>{c.name}</em>
                              {c.entry!.application_level ? <Dots level={c.entry!.application_level} /> : <span className="lbc-none">–</span>}
                              {c.entry!.ownership_wish === "own" ? <abbr className="lbc-own" title={text(locale, "möchte verantworten", "wants to take responsibility")}>◆</abbr> : null}
                            </span>
                          ))}
                        </span>
                        <span className="lbc-st">
                          <span className={talk ? "lbc-state lbc-state-talk" : "lbc-state"}>{situation}</span>
                          {ai ? <span className={`lbc-ai lbc-ai-${ai}`}>{locale === "en" ? AI_CHIP[ai].en : AI_CHIP[ai].de}</span> : null}
                        </span>
                        <svg className="lbc-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                      </summary>
                      <div className="lbc-way">
                        <ul className="lbc-who">
                          {withEntry.map((c) => {
                            const experience = experienceChip(c.entry!.application_level, locale);
                            const wish = c.entry!.ownership_wish ? (locale === "en" ? WISH_EN : WISH)[c.entry!.ownership_wish] : null;
                            return (
                              <li key={c.personId}>
                                <b>{c.name}</b>
                                {experience ? <span className="lbc-chip">{experience}</span> : null}
                                {wish ? <span className={c.entry!.ownership_wish === "own" ? "lbc-chip lbc-chip-on" : "lbc-chip"}>{wish}</span> : null}
                              </li>
                            );
                          })}
                        </ul>
                        {without.length > 0 ? <p className="lb-muted">{text(locale, "Ohne Angabe:", "No entry:")} {without.join(", ")}</p> : null}
                      </div>
                    </details>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}

      {empty > 0 || (rows.length > 0 && someMissing(rows)) ? (
        <p className="lb-muted">
          {rows.length > 0 && someMissing(rows) ? text(locale, "Nicht alle haben zu jedem Bereich etwas angegeben. ", "Not everyone has entered something for every area. ") : ""}
          {empty === 0
            ? ""
            : empty === 1
              ? text(locale, "Zu einem weiteren Bereich hat bisher niemand etwas angegeben.", "Nobody has entered anything yet for one other area.")
              : text(locale, `Zu ${empty} weiteren Bereichen hat bisher niemand etwas angegeben.`, `Nobody has entered anything yet for ${empty} other areas.`)}
        </p>
      ) : null}

      <div className="lb-callout" data-lbc-background>
        <b>{text(locale, "Hintergrund", "Background")}</b>
        {text(
          locale,
          "Gründen aus Komponenten geht auf Günter Faltin zurück („Kopf schlägt Kapital“): ein gutes Konzept statt viel Kapital, fertige Bausteine statt alles selbst aufzubauen. Welcher Bereich wohin gehört, haben wir eingeordnet, je Bereich und nicht je Person. Auch wie viel KI übernehmen kann, haben wir selbst eingeschätzt (Fassung 2, Stand 30. November 2026, noch ohne Prüfung durch Fachleute). Ein Denkmodell, kein Rezept.",
          "Founding from components goes back to Günter Faltin (“Kopf schlägt Kapital”): a good concept instead of a lot of capital, ready-made building blocks instead of building everything yourself. We sorted which area belongs where, per area and not per person. We also estimated ourselves how much AI can take on (version 2, 30 November 2026, not yet reviewed by experts). A way of thinking, not a recipe.",
        )}
      </div>
    </div>
  );
}
