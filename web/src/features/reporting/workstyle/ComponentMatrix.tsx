import deCopy from "../../../../messages/de/capability.json";
import enCopy from "../../../../messages/en/capability.json";
import type { AppLocale } from "@/i18n/config";

const labels = (locale: AppLocale) => locale === "en" ? enCopy : deCopy;
const text = (locale: AppLocale, de: string, en: string) => locale === "en" ? en : de;
import { componentRows, COMPONENT_LABELS, type CapabilityPerson, type ComponentState } from "@/features/reporting/workstyle/componentsModel";
import "@/features/reporting/workstyle/report.css";
import Link from "next/link";
import { AI_LEVEL, STARTUP_TYPES, areasForTypes, startupTypesFromParam, toggleStartupType, type AiLevel } from "@/features/capability/areaAssessments";
import type { CapabilityArea } from "@/features/capability/capabilityTypes";

export const areaName = (key: string, locale: AppLocale) =>
  (labels(locale).areaLabels as Record<string, string>)[key] ?? key;
export const familyName = (key: string, locale: AppLocale) =>
  (labels(locale).families as Record<string, string>)[key] ?? key;

/** Ab "Wiederholt angewandt" (Stufe 4) - dieselbe Tiefe wie im Profil (DEPTH_LEVEL). Selbstauskunft, keine Pruefung. */
export const EXPERIENCED = 4;

/** Erfahrung als Textchip - eigene Angabe (application_level 1-5). */
export function experienceChip(level: number | null, locale: AppLocale): string | null {
  if (level === null || level === undefined) return null;
  return level >= EXPERIENCED ? text(locale, "viel Erfahrung", "Extensive experience") : level >= 2 ? text(locale, "etwas Erfahrung", "Some experience") : text(locale, "noch keine Praxis", "No practical experience yet");
}

/** Verantwortungswunsch als Textchip - nur `own` heisst "moechte verantworten". */
export const WISH: Record<string, string> = {
  own: "möchte verantworten",
  contribute: "möchte beitragen",
  grow_into: "möchte hineinwachsen",
  prefer_other: "lieber jemand anderes",
  prefer_external: "lieber extern",
  unclear: "noch offen",
};

export const WISH_EN: Record<string, string> = {
  own: "Wants to take responsibility", contribute: "Wants to contribute", grow_into: "Wants to grow into this",
  prefer_other: "Would prefer someone else", prefer_external: "Would prefer external support", unclear: "Still open",
};

type Row = ReturnType<typeof componentRows>[number];

/** Bereiche, die Klaerung brauchen - dieselbe Quelle wie die Gespraechskarten. */
export function openResponsibilityRows(people: CapabilityPerson[], areas: CapabilityArea[]) {
  return componentRows(people, areas).filter(
    (r) => r.cells.some((c) => c.entry) && (r.states.includes("OPEN_INTERNAL") || r.states.includes("MULTI_COVERED")),
  );
}

/** Wie viele offene Bereiche Startseite, Klärblatt und Langbericht nennen - überall gleich (Durchsicht 30.11.2026). */
export const OPEN_RESPONSIBILITY_LIMIT = 6;

/** Die offenen Bereiche in der Kurzfassung: dieselbe Regel, dieselbe Reihenfolge, dieselbe Anzahl an allen drei Stellen. */
export function openResponsibilityList(people: CapabilityPerson[], areas: CapabilityArea[]) {
  return openResponsibilityRows(people, areas).slice(0, OPEN_RESPONSIBILITY_LIMIT);
}

/** Die Einordnung des Bereichs (redaktionell, je Bereich - nicht je Person): ob er im Team liegen muss oder zukaufbar ist. */
export const SOURCING_CHIP: Record<string, { de: string; en: string; tone: "in" | "co" | "de" }> = {
  internal_only: { de: "muss im Team sein", en: "has to be in the team", tone: "in" },
  component: { de: "lässt sich zukaufen", en: "can be sourced", tone: "co" },
  depends: { de: "kommt aufs Vorhaben an", en: "depends on the venture", tone: "de" },
};

export const STATE_EN: Record<ComponentState, string> = {
  INTERNALLY_COVERED: "One person wants to take responsibility",
  MULTI_COVERED: "Several want to take responsibility",
  OPEN_INTERNAL: "Important inside the team, but nobody wants to take responsibility",
  EXTERNAL_COMPONENT: "Can be sourced externally",
  DEPENDS: "Inside or outside, depending on the venture",
  GROWTH_AREA: "Someone wants to grow into this",
  SINGLE_POINT_OF_FAILURE: "Only one person wants to take responsibility inside",
  INSUFFICIENT_DATA: "Not everyone has entered or shared this",
};
export const AI_CHIP: Record<AiLevel, { de: string; en: string }> = {
  takeover: { de: "KI übernimmt vieles", en: "AI takes over much" },
  support: { de: "KI unterstützt", en: "AI supports" },
  human: { de: "Mensch bleibt zentral", en: "People stay central" },
};

/** Was zuerst gesagt wird, wenn mehrere Aussagen zutreffen. */
export const STATE_ORDER: ComponentState[] = ["OPEN_INTERNAL", "SINGLE_POINT_OF_FAILURE", "MULTI_COVERED", "INTERNALLY_COVERED", "GROWTH_AREA", "EXTERNAL_COMPONENT", "DEPENDS", "INSUFFICIENT_DATA"];

/**
 * "Mögliche Wege" je Bereich - Vorschläge zum Besprechen. Sie hängen an der Einordnung des Bereichs, nicht an einer Aussage über die
 * Personen: Wer einen Bereich zukauft, verantwortet ihn trotzdem. Der Gedanke, Teile eines Startups als fertige Komponenten einzubinden,
 * geht auf Günter Faltin zurück (Kopf schlägt Kapital); die Einordnung der einzelnen Bereiche ist unsere.
 */
export function waysFor(sourcing: string, locale: AppLocale, audience: "team" | "staff" = "team"): { title: string; text: string; first?: boolean }[] {
  // Begleitung (03.12.2026): "das Team" statt "ihr"; dieselben Wege.
  const staff = audience === "staff";
  if (sourcing === "component")
    return [
      { title: text(locale, "Zukaufen", "Source it"), text: staff ? text(locale, "Als Dienstleistung oder Werkzeug einbinden, zum Beispiel Freelancer, Agentur, Kanzlei oder Software. Das Team bleibt für Auswahl und Qualität zuständig.", "Bring it in as a service or tool, such as a freelancer, agency, law firm or software. The team stays responsible for choice and quality.") : text(locale, "Als Dienstleistung oder Werkzeug einbinden, zum Beispiel Freelancer, Agentur, Kanzlei oder Software. Ihr bleibt für Auswahl und Qualität zuständig.", "Bring it in as a service or tool, such as a freelancer, agency, law firm or software. You stay responsible for choice and quality."), first: true },
      { title: text(locale, "Später selbst aufbauen", "Build it up later"), text: text(locale, "Wächst der Bereich oder wird er teuer, kann er ins Team wandern.", "If the area grows or gets expensive, it can move into the team.") },
      { title: text(locale, "Mit Werkzeugen vorbereiten", "Prepare with tools"), text: staff ? text(locale, "Vieles lässt sich mit Software und KI vorbereiten. Prüfen und entscheiden muss das Team trotzdem.", "Much can be prepared with software and AI. The team still has to check and decide.") : text(locale, "Vieles lässt sich mit Software und KI vorbereiten. Prüfen und entscheiden müsst ihr trotzdem.", "Much can be prepared with software and AI. You still have to check and decide.") },
    ];
  if (sourcing === "internal_only")
    return [
      { title: text(locale, "Im Team aufbauen", "Build it in the team"), text: text(locale, "Wer im Team die größte Nähe hat, übernimmt. Training, Mentoring oder Coaching helfen beim Aufbau.", "Whoever is closest takes it on. Training, mentoring or coaching help to build it up."), first: true },
      { title: text(locale, "Mitgründer:in oder früh Mitarbeitende", "Co-founder or early hires"), text: text(locale, "Gehört der Bereich zum Kern und hat niemand Zeit, früh jemanden an Bord holen.", "If the area is core and nobody has the time, bring someone on early.") },
      { title: text(locale, "Begleitung", "Support"), text: text(locale, "Eine Advisorin oder ein Mentor aus dem Netzwerk, zeitlich begrenzt.", "An advisor or mentor from the network, for a limited time.") },
    ];
  return [
    { title: text(locale, "Im Gespräch klären", "Talk it through"), text: staff ? text(locale, "Ob der Bereich im Team bleiben muss oder zukaufbar ist, hängt vom Vorhaben ab.", "Whether the area has to stay in the team or can be sourced depends on the venture.") : text(locale, "Ob der Bereich im Team bleiben muss oder zukaufbar ist, hängt von eurem Vorhaben ab.", "Whether the area has to stay in the team or can be sourced depends on your venture."), first: true },
    { title: text(locale, "Teilweise zukaufen", "Source part of it"), text: staff ? text(locale, "Einzelne Aufgaben lassen sich abgeben, die Richtung bleibt beim Team.", "Single tasks can be handed over; the direction stays with the team.") : text(locale, "Einzelne Aufgaben lassen sich abgeben, die Richtung bleibt bei euch.", "Single tasks can be handed over; the direction stays with you.") },
    { title: text(locale, "Lernen", "Learn"), text: text(locale, "Ein Kurs oder eine Begleitung, wenn jemand den Bereich übernehmen will.", "A course or mentoring if someone wants to take the area on.") },
  ];
}

function Chip({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "accent" }) {
  return <span className={`ws-chip rp-cm-chip ${tone === "accent" ? "rp-cm-chip-accent" : ""}`}>{children}</span>;
}

function AreaBlock({ row, locale, core = false }: { row: Row; locale: AppLocale; core?: boolean }) {
  const withEntry = row.cells.filter((c) => c.entry);
  const without = row.cells.filter((c) => !c.entry).map((c) => c.name);
  const source = SOURCING_CHIP[row.sourcing as string] ?? null;
  const state = STATE_ORDER.find((entry) => row.states.includes(entry)) ?? null;
  const ways = waysFor(row.sourcing as string, locale);
  const ai = AI_LEVEL[row.area.area_id] ?? null;
  return (
    <article className="ws-text-card rp-cm-card">
      <div className="rp-cm-top">
        <p className="rp-cm-fam">{familyName(row.area.family_id, locale)}</p>
        <span className="rp-cm-badges">
          {core ? <span className="rp-cm-core">{text(locale, "Kernbereich", "Core area")}</span> : null}
          {source ? <span className={`rp-cm-src rp-cm-${source.tone}`}>{locale === "en" ? source.en : source.de}</span> : null}
        </span>
      </div>
      <h4 className="rp-cm-title">{areaName(row.area.area_id, locale)}</h4>
      {ai ? <p className="rp-cm-ailine"><span className={`rp-cm-ai rp-cm-ai-${ai}`}>{locale === "en" ? AI_CHIP[ai].en : AI_CHIP[ai].de}</span></p> : null}
      {state ? <p className="rp-cm-state">{locale === "en" ? STATE_EN[state] : COMPONENT_LABELS[state]}</p> : null}
      <ul className="rp-cm-people">
        {withEntry.map((c) => {
          const experience = experienceChip(c.entry!.application_level, locale);
          const wish = c.entry!.ownership_wish ? (locale === "en" ? WISH_EN : WISH)[c.entry!.ownership_wish] : null;
          return (
            <li key={c.personId}>
              <span className="rp-cm-name">{c.name}</span>
              <span className="rp-cm-chips">
                {experience ? <Chip>{experience}</Chip> : null}
                {wish ? <Chip tone={c.entry!.ownership_wish === "own" ? "accent" : "neutral"}>{wish}</Chip> : null}
                {!experience && !wish ? <span className="rp-cm-none">{text(locale, "Bereich angegeben, ohne Stufe und Wunsch", "Area added without an experience level or preference")}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
      {without.length > 0 && <p className="rp-cm-none">{text(locale, "Keine Angabe:", "No entry:")} {without.join(", ")}</p>}
      <details className="ws-details rp-tile-more rp-cm-ways">
        <summary>{text(locale, "Mögliche Wege", "Possible ways")}</summary>
        <div className="rp-cm-ways-body">
          <p className="rp-cm-hint">{text(locale, "Vorschläge zum Besprechen, keine Empfehlung für euer Vorhaben.", "Suggestions to discuss, not a recommendation for your venture.")}</p>
          <div className="rp-cm-ways-grid">
            {ways.map((way) => (
              <div key={way.title} className={way.first ? "rp-cm-way rp-cm-way-first" : "rp-cm-way"}>
                <b>{way.title}</b>
                <span>{way.text}</span>
              </div>
            ))}
          </div>
        </div>
      </details>
    </article>
  );
}

/**
 * Faehigkeiten & Verantwortung im Teamreport (Phase 11.7B).
 *
 * Drei getrennte Achsen, nie verrechnet:
 * - Erfahrung (application_level): was jemand nach eigener Angabe anwenden kann,
 * - Verantwortungswunsch (ownership_wish): nur `own` heisst "moechte verantworten",
 * - Sourcing (capability_areas.sourcing): ob ein Bereich intern liegen sollte.
 * Eine vereinbarte Rolle entsteht erst im Founder Setup.
 *
 * Aufbau: A) "Wo Verantwortung noch offen ist" (kompakt), B) "Wer was
 * mitbringt" mit Textchips statt Symbolen - prominent nur Bereiche mit einem
 * Verantwortungswunsch, viel Erfahrung oder offener Verantwortung, alle
 * weiteren eingeklappt. Personen ohne Angabe nur als grauer Einzeiler.
 *
 * Phase 11.7B.1: dieselbe Komponente auf /teams/[id]/roles (`heading={false}`,
 * die Seite traegt den Titel selbst) - keine zweite Darstellung.
 */
export function ComponentMatrix({
  people,
  areas,
  heading = true,
  locale = "de",
  startupType = null,
  typeHref,
}: {
  people: CapabilityPerson[];
  areas: CapabilityArea[];
  heading?: boolean;
  locale?: AppLocale;
  /** Art des Vorhabens (software, consumer, hardware, service, platform): markiert Kernbereiche. Nur eine Ansicht, nichts wird gespeichert. */
  startupType?: string | null;
  /** Adresse fuer die Auswahl der Art; ohne sie gibt es keine Auswahl. */
  typeHref?: (id: string | null) => string;
}) {
  const types = startupTypesFromParam(startupType);
  const coreIds = new Set<string>(types.flatMap((entry) => entry.core));
  const typeNames = types.map((entry) => (locale === "en" ? entry.en : entry.de));
  const allRows = componentRows(people, areasForTypes(areas, types));
  const rows = allRows.filter((r) => r.cells.some((c) => c.entry));
  const open = rows.filter((r) => r.states.includes("OPEN_INTERNAL") || r.states.includes("MULTI_COVERED") ||
    (r.externalPreference.length > 0 && r.sourcing === "internal_only"));
  const relevant = rows.filter(
    (r) => open.includes(r) || r.owners.length > 0 || r.cells.some((c) => (c.entry?.application_level ?? 0) >= EXPERIENCED),
  );
  const further = rows.filter((r) => !relevant.includes(r));
  const familyGroups = (list: Row[]) => [...new Set(list.map((r) => r.area.family_id))].map((id) => ({ id, rows: list.filter((r) => r.area.family_id === id) }));
  const empty = allRows.length - rows.length;
  const unknownCore = types.length ? allRows.filter((r) => coreIds.has(r.area.area_id) && !r.cells.some((c) => c.entry)).map((r) => areaName(r.area.area_id, locale)) : [];
  return (
    <section className="rp-cm space-y-6" id="komponenten" aria-labelledby={heading ? "ws-components-title" : undefined}>
      <div>
        {heading ? (
          <h2 id="ws-components-title" className="text-2xl font-semibold tracking-tight text-slate-950">{text(locale, "Fähigkeiten & Verantwortung", "Skills and responsibilities")}</h2>
        ) : null}
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {text(locale,
            "Was ihr nach eigener Angabe mitbringt und was ihr verantworten möchtet – getrennt nebeneinander. Erfahrung ist kein Verantwortungswunsch, ein Verantwortungswunsch ist noch keine Rolle, und „extern lösbar“ sagt nichts über eure Kompetenz. Vereinbart wird im Founder Setup.",
            "Your self-reported experience and the responsibilities you would like to take on, shown separately. Experience does not imply a responsibility preference, and a preference is not an agreed role. External support being an option says nothing about your skills. Agreements are made in Founder Setup.")}
        </p>
        <div className="rp-cm-legend" aria-label={text(locale, "Einordnung der Bereiche", "How areas are classified")}>
          <span><span className="rp-cm-src rp-cm-in">{text(locale, "muss im Team sein", "has to be in the team")}</span> {text(locale, "liegt im Kern", "core of the team")}</span>
          <span><span className="rp-cm-src rp-cm-co">{text(locale, "lässt sich zukaufen", "can be sourced")}</span> {text(locale, "als Komponente einbinden", "bring in as a component")}</span>
          <span><span className="rp-cm-src rp-cm-de">{text(locale, "kommt aufs Vorhaben an", "depends on the venture")}</span> {text(locale, "im Gespräch klären", "talk it through")}</span>
        </div>
        <details className="rp-cm-how ws-details">
          <summary>{text(locale, "Wie diese Übersicht entsteht", "How this overview comes about")}</summary>
        <p className="rp-cm-fine">
          {text(locale,
            "Der Gedanke, Teile eines Startups als fertige Komponenten einzubinden, geht auf Günter Faltin zurück (Kopf schlägt Kapital). Die Einordnung der einzelnen Bereiche ist unsere, redaktionell und je Bereich, nicht je Person.",
            "The idea of bringing parts of a startup in as ready-made components goes back to Prof. Faltin's work on entrepreneurial design. The classification of each area is ours: editorial, per area, not per person.")}
        </p>
        <p className="rp-cm-fine">
          {text(locale,
            "Die KI-Einstufung je Bereich ist eine redaktionelle Einschätzung (Fassung 2, Stand 30. November 2026, noch nicht von Fachleuten geprüft). Sie ist ein Anlass zum Gespräch, kein Messwert und löst nie von selbst etwas aus.",
            "The AI rating per area is an editorial assessment (version 2, 30 November 2026, not yet reviewed by experts). It is a prompt for a conversation, not a measurement, and never triggers anything by itself.")}
        </p>
        </details>
        {typeHref ? (
          <nav className="rp-cm-types ws-no-print" aria-label={text(locale, "Art des Vorhabens", "Type of venture")}>
            <span className="rp-cm-types-label">{text(locale, "Art des Vorhabens (auch mehrere)", "Type of venture (several allowed)")}</span>
            <Link href={typeHref(null)} scroll={false} className={`rp-cm-type ${types.length ? "" : "rp-cm-type-on"}`} aria-current={types.length ? undefined : "true"}>
              {text(locale, "Keine Angabe", "Not specified")}
            </Link>
            {STARTUP_TYPES.map((entry) => (
              <Link key={entry.id} href={typeHref(toggleStartupType(startupType, entry.id))} scroll={false} className={`rp-cm-type ${types.some((t) => t.id === entry.id) ? "rp-cm-type-on" : ""}`} aria-pressed={types.some((t) => t.id === entry.id)}>
                {locale === "en" ? entry.en : entry.de}
              </Link>
            ))}
          </nav>
        ) : null}
        {types.length ? (
          <p className="rp-cm-fine">
            {text(locale, `Kernbereiche bei „${typeNames.join(" + ")}“ sind Vorschläge, in welchen Bereichen die Verantwortung im Team liegen sollte. Auch die Einordnung (im Team, zukaufbar, kommt darauf an) passt sich an. Bei Mischformen gilt die strengere.`, `Core areas for “${typeNames.join(" + ")}” are suggestions of the areas where responsibility should sit in the team. The classification (in the team, can be sourced, depends) adapts too. For hybrids, the stricter one applies.`)}
            {unknownCore.length > 0
              ? " " + text(locale, `Zu diesen Kernbereichen hat bisher niemand etwas angegeben: ${unknownCore.join(", ")}. Das heißt nicht, dass etwas fehlt, es ist unbekannt.`, `Nobody has entered anything for these core areas yet: ${unknownCore.join(", ")}. That does not mean anything is missing; it is unknown.`)
              : ""}
          </p>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm">{text(locale, "Es sind noch keine Angaben zu Fähigkeiten sichtbar.", "No skills entries are visible yet.")}</p>
      ) : (
        <>
          <div>
            <h3 className="text-lg font-semibold text-slate-950">{text(locale, "Wo Verantwortung noch offen ist", "Responsibilities to discuss")}</h3>
            {open.length ? (
              <ul className="rp-cm-open mt-3">
                {open.map((row) => (
                  <li key={row.area.area_id} className="ws-text-card px-4 py-3 text-sm leading-6">
                    <span className="font-semibold text-slate-950">{areaName(row.area.area_id, locale)}</span>
                    <span className="text-slate-700">
                      {" – "}
                      {row.states.includes("OPEN_INTERNAL")
                        ? text(locale, "bisher möchte es niemand verantworten", "No one has indicated that they want to take responsibility yet")
                        : row.states.includes("MULTI_COVERED")
                          ? `${text(locale, "mehrere möchten es verantworten:", "Several people would like to take responsibility:")} ${row.owners.map((o) => o.name).join(", ")}`
                          : locale === "en" ? `${row.externalPreference.join(", ")} would prefer external support; this area is marked as internal` : `${row.externalPreference.join(", ")} ${row.externalPreference.length === 1 ? "möchte" : "möchten"} es lieber extern lösen; der Bereich ist als intern einzuordnen`}
                      {row.sourcing === "component" || row.sourcing === "depends" ? text(locale, " · extern denkbar", " · external support is an option") : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-600">{text(locale, "In den Bereichen mit Angaben ist keine Verantwortung offen.", "No responsibilities are open in the areas with entries.")}</p>
            )}
          </div>

          {relevant.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold text-slate-950">{text(locale, "Wer was mitbringt", "What each person brings")}</h3>
              <div className="rp-cm-fams mt-3">
                {familyGroups(relevant).map((group) => (
                  <details key={group.id} className="rp-cm-fam" open={group.rows.some((row) => open.includes(row))}>
                    <summary>
                      <b>{familyName(group.id, locale)}</b>
                      <span>
                        {locale === "en" ? `${group.rows.length} ${group.rows.length === 1 ? "area" : "areas"}` : `${group.rows.length} ${group.rows.length === 1 ? "Bereich" : "Bereiche"}`}
                        {group.rows.some((row) => open.includes(row)) ? text(locale, " · hier ist etwas offen", " · something is open here") : ""}
                      </span>
                    </summary>
                    <div className="rp-cm-grid mt-3">
                      {group.rows.map((row) => (
                        <AreaBlock key={row.area.area_id} row={row} locale={locale} core={coreIds.has(row.area.area_id)} />
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          )}

          {further.length > 0 && (
            <details className="ws-details rounded-2xl border border-slate-200 bg-white/70 p-4">
              <summary className="cursor-pointer text-sm font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] focus-visible:ring-offset-2">
                {text(locale, "Weitere Bereiche mit Angaben", "More areas with entries")} ({further.length})
              </summary>
              <div className="rp-cm-fams mt-4">
                {familyGroups(further).map((group) => (
                  <details key={group.id} className="rp-cm-fam">
                    <summary>
                      <b>{familyName(group.id, locale)}</b>
                      <span>{locale === "en" ? `${group.rows.length} ${group.rows.length === 1 ? "area" : "areas"}` : `${group.rows.length} ${group.rows.length === 1 ? "Bereich" : "Bereiche"}`}</span>
                    </summary>
                    <div className="rp-cm-grid mt-3">
                      {group.rows.map((row) => (
                        <AreaBlock key={row.area.area_id} row={row} locale={locale} core={coreIds.has(row.area.area_id)} />
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            </details>
          )}

          <p className="text-sm leading-6 text-slate-600">
            {empty > 0 ? locale === "en" ? `There are no entries for ${empty} other areas. This does not mean anything is missing. ` : `Zu ${empty} weiteren Bereichen hat niemand etwas angegeben – das heißt nicht, dass etwas fehlt. ` : ""}
            {text(locale, "Alle Angaben sind Selbstauskünfte. „Extern denkbar“ ist eine Eigenschaft des Bereichs und heißt noch nicht, dass etwas beauftragt ist.", "All entries are self-reported. External support being an option is a property of the area; it does not mean anything has been contracted out yet.")}
          </p>
        </>
      )}
    </section>
  );
}
