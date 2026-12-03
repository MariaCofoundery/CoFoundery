import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { AI_LEVEL, STARTUP_TYPES, areasForTypes, startupTypesFromParam, toggleStartupType } from "@/features/capability/areaAssessments";
import type { CapabilityArea } from "@/features/capability/capabilityTypes";
import { COMPONENT_LABELS, componentRows, type CapabilityPerson } from "@/features/reporting/workstyle/componentsModel";
// Eigene Styles, damit die Tabelle auch ausserhalb des Langberichts (im Teambericht) richtig aussieht.
import "@/features/reporting/langbericht/langbericht.css";
import {
  AI_CHIP,
  SOURCING_CHIP,
  STATE_EN,
  STATE_ORDER,
  WISH,
  WISH_EN,
  areaName,
  experienceChip,
  familyName,
  waysFor,
} from "@/features/reporting/workstyle/ComponentMatrix";

/**
 * "Euer Team als Komponenten" im Team-Langbericht: eine Tabelle, nach Fähigkeitsfamilien gruppiert, je Bereich eine Zeile
 * (Einordnung, wer was angegeben hat, Lage in Worten). Aufklappen zeigt mögliche Wege. Dieselbe Auswertung wie `ComponentMatrix`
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

  return (
    <div className="lbc">
      <p className="lb-lead">
        {text(
          locale,
          staff
            ? "Ein Startup muss nicht alles selbst können. Viele Bausteine lassen sich als fertige, professionelle Leistung einbinden. Entscheidend ist, dass das Team die Teile kann, die man nicht zukaufen kann, und weiß, wo es Hilfe braucht."
            : "Ein Startup muss nicht alles selbst können. Viele Bausteine lassen sich als fertige, professionelle Leistung einbinden. Entscheidend ist, dass ihr die Teile könnt, die man nicht zukaufen kann, und dass ihr wisst, wo ihr Hilfe braucht.",
          staff
            ? "A startup does not have to do everything itself. Many building blocks can be brought in as a ready-made, professional service. What matters is that the team can do the parts that cannot be bought in, and knows where it needs help."
            : "A startup does not have to do everything itself. Many building blocks can be brought in as a ready-made, professional service. What matters is that you can do the parts that cannot be bought in, and that you know where you need help.",
        )}
      </p>
      <div className="lb-callout">
        <b>{text(locale, "Der Gedanke dahinter", "The idea behind it")}</b>
        {text(
          locale,
          "stammt von Günter Faltin („Kopf schlägt Kapital“): Gründen aus Komponenten, mit einem guten Konzept statt viel Kapital. Die Einordnung der einzelnen Bereiche (muss im Team sein, zukaufbar, kommt darauf an) ist unsere eigene, redaktionell und je Bereich, nicht je Person. Die Forschung belegt keine feste Besetzung für Gründungsteams, und Faltins Modell ist ein Gestaltungsprinzip, kein getestetes Erfolgsrezept.",
          "goes back to Günter Faltin (“Kopf schlägt Kapital”): founding from components, with a good concept instead of a lot of capital. The classification of each area (has to be in the team, can be sourced, depends) is our own, editorial and per area, not per person. Research does not establish a fixed line-up for founding teams, and Faltin’s model is a design principle, not a tested recipe for success.",
        )}
      </div>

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
          {text(locale, `Kernbereiche bei „${typeNames.join(" + ")}“ sind Vorschläge, in welchen Bereichen die Verantwortung im Team liegen sollte. ${staff ? "Das heißt nicht, dass das Team die Arbeit selbst machen muss." : "Das heißt nicht, dass ihr die Arbeit selbst machen müsst."} Auch die Einordnung (im Team, zukaufbar, kommt darauf an) passt sich an. Bei Mischformen gilt die strengere.`, `Core areas for “${typeNames.join(" + ")}” are suggestions of the areas where responsibility should sit in the team. That does not mean you have to do the work yourselves. The classification (in the team, can be sourced, depends) adapts too. For hybrids, the stricter one applies.`)}
          {unknownCore.length > 0
            ? " " + text(locale, `Dazu hat bisher niemand etwas angegeben: ${unknownCore.join(", ")}. Das heißt nicht, dass etwas fehlt, es ist unbekannt.`, `Nobody has entered anything for these yet: ${unknownCore.join(", ")}. That does not mean anything is missing; it is unknown.`)
            : ""}
        </p>
      ) : null}

      <div className="lbc-legend">
        <span><span className="lbc-k lbc-in">{text(locale, "muss im Team sein", "has to be in the team")}</span> {text(locale, "liegt im Kern", "core of the team")}</span>
        <span><span className="lbc-k lbc-co">{text(locale, "lässt sich zukaufen", "can be sourced")}</span> {text(locale, "als Komponente einbinden", "bring in as a component")}</span>
        <span><span className="lbc-k lbc-de">{text(locale, "kommt aufs Vorhaben an", "depends on the venture")}</span> {text(locale, "im Gespräch klären", "talk it through")}</span>
        <span><span className="lbc-ai lbc-ai-support">{text(locale, "KI", "AI")}</span> {text(locale, "was Maschinen übernehmen können", "what machines can take on")}</span>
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
                  const state = STATE_ORDER.find((entry) => row.states.includes(entry)) ?? null;
                  const ai = AI_LEVEL[row.area.area_id] ?? null;
                  const core = coreIds.has(row.area.area_id);
                  const talk = needsTalk(row);
                  const withEntry = row.cells.filter((c) => c.entry);
                  const without = row.cells.filter((c) => !c.entry).map((c) => c.name);
                  const ways = waysFor(row.sourcing as string, locale, audience);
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
                          {state ? <span className={talk ? "lbc-state lbc-state-talk" : "lbc-state"}>{locale === "en" ? STATE_EN[state] : COMPONENT_LABELS[state]}</span> : null}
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
                        {without.length > 0 ? <p className="lb-muted">{text(locale, "Keine Angabe:", "No entry:")} {without.join(", ")}</p> : null}
                        <p className="lb-muted">{staff ? text(locale, "Mögliche Wege: Vorschläge zum Besprechen, keine Empfehlung für das Vorhaben.", "Possible ways: suggestions to discuss, not a recommendation for the venture.") : text(locale, "Mögliche Wege: Vorschläge zum Besprechen, keine Empfehlung für euer Vorhaben.", "Possible ways: suggestions to discuss, not a recommendation for your venture.")}</p>
                        <div className="lbc-ways">
                          {ways.map((way) => (
                            <div key={way.title} className={way.first ? "lbc-first" : ""}>
                              <b>{way.title}</b>
                              {way.text}
                            </div>
                          ))}
                        </div>
                      </div>
                    </details>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}

      <div className="lb-callout">
        <b>{staff ? text(locale, "So liest du die Tabelle", "How to read the table") : text(locale, "So lest ihr die Tabelle", "How to read the table")}</b>
        {text(
          locale,
          `Die Punkte zeigen die eigene Erfahrung nach Selbstauskunft, das ◆ steht bei jedem, der den Bereich verantworten möchte. Erfahrung, Wunsch und Einordnung sind drei getrennte Angaben. Die Lage steht in Worten und entsteht nur aus den Angaben ${staff ? "des Teams" : "eures Teams"}, ohne Gesamtnote. Klappt eine Zeile auf, ${staff ? "siehst du" : "seht ihr"} mögliche Wege. Wer einen Bereich zukauft, verantwortet ihn trotzdem: Das Team bleibt für Qualität und Auswahl zuständig. Vereinbart wird im Founder Setup.`,
          "The dots show experience as reported by each person; the ◆ marks everyone who wants to take responsibility. Experience, wish and classification are three separate pieces of information. The situation is stated in words and comes only from your team’s entries, without an overall grade. Open a row to see possible ways. Whoever buys in an area still answers for it: the team stays responsible for quality and choice. Agreements are made in Founder Setup.",
        )}
      </div>
      <p className="lb-muted">
        {empty > 0 ? text(locale, `Zu ${empty} weiteren Bereichen hat niemand etwas angegeben, das heißt nicht, dass etwas fehlt. `, `Nobody has entered anything for ${empty} other areas; that does not mean anything is missing. `) : ""}
        {text(
          locale,
          "Die KI-Einstufung je Bereich ist eine redaktionelle Einschätzung (Fassung 2, Stand 30. November 2026, noch nicht von Fachleuten geprüft), kein Messwert und kein Versprechen. Sie ist ein Anlass, über Automatisierung zu sprechen, und löst nie von selbst etwas aus.",
          "The AI rating per area is an editorial assessment (version 2, 30 November 2026, not yet reviewed by experts), not a measurement or a promise. It is a prompt to talk about automation and never triggers anything by itself.",
        )}
      </p>
    </div>
  );
}
