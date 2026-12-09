import Link from "next/link";
import type { ReactNode } from "react";
import type { AppLocale } from "@/i18n/config";
import { reportText } from "@/features/reporting/workstyle/display";
import { ExpandAllButton } from "@/features/profile/ExpandAllButton";
import { GlanceViewSwitch } from "@/features/teams/GlanceViewSwitch";
import { TeamSideBySide } from "@/features/teams/TeamSideBySide";
import type { TeamGlanceData } from "@/features/teams/teamGlanceData";
import "@/features/profile/profile-cards.css";

/**
 * "Wir auf einen Blick" (30.11.2026): die Kurzfassung des Teams im selben Kartenstil wie das Ich-Profil - Zusammenspiel, Fähigkeiten und
 * Verantwortung, Vorhaben, Werte, Stärken, Vereinbarungen. Jede Karte zeigt ihr Wichtigstes ohne Klick; ist noch nicht alles geteilt, sagt
 * sie ruhig, wer noch fehlt, und was man selbst tun kann. Alles kommt fertig herein; diese Datei lädt und rechnet nichts.
 * Keine Zahl über ein Team, keine Wertung, keine Ampel: Zustandswörter beschreiben nur, wie nah die Angaben beieinander liegen.
 */
const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
const ICONS = {
  together: <Svg><circle cx="9" cy="12" r="5.5" /><circle cx="15" cy="12" r="5.5" /></Svg>,
  capability: <Svg><rect x="3" y="8" width="18" height="12" rx="3" /><path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8M3 13.5h18M10.5 13.5V15h3v-1.5" /></Svg>,
  venture: <Svg><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></Svg>,
  values: <Svg><path d="M12 3v18M5 8l7-5 7 5M5 16l7 5 7-5" /></Svg>,
  strengths: <Svg><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></Svg>,
  setup: <Svg><rect x="5" y="4" width="14" height="17" rx="2.5" /><path d="M9 9.5l1.5 1.5L14 7.5M9 15.5h6" /></Svg>,
};
const CHEVRON = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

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

export type TeamGlanceSetup = { started: boolean; summary: string | null; documentHref: string | null };
/** Wohin die Fuesse der Karten fuehren, wenn die Begleitung liest (`staff`): ein Weg je Karte oder keiner (`null`/fehlt). */
export type TeamGlanceStaffLinks = Partial<Record<"workstyle" | "roles" | "venture" | "values" | "strengths" | "setup", string | null>>;

export function TeamGlance({
  data,
  locale,
  teamId,
  setup,
  teamName,
  nextHref,
  staff = false,
  staffLinks,
}: {
  data: TeamGlanceData;
  locale: AppLocale;
  teamId: string;
  setup: TeamGlanceSetup;
  teamName: string;
  /** Wohin der Hinweis "noch nicht geteilt" führt (eigene Teamfreigabe). */
  nextHref: string;
  /**
   * Die Begleitung liest dieselbe Uebersicht (09.12.2026): dritte Person in den Ueberschriften, nie ein Weg auf eine Teamseite (nur `staffLinks`),
   * keine Aufforderung an „mich“, Karten ohne Freigabe des Programms (`data.visible`) entfallen.
   */
  staff?: boolean;
  staffLinks?: TeamGlanceStaffLinks;
}) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  const base = `/teams/${encodeURIComponent(teamId)}`;
  const you = r("Du", "You");
  const nameOf = (person: { name: string; isViewer: boolean }) => (person.isViewer ? you : person.name);
  const shows = (key: "capability" | "venture" | "values" | "strengths" | "setup") => data.visible?.[key] !== false;
  // Fuer das Team der Weg auf die Teamseite, fuer die Begleitung nur der, der ausdruecklich angegeben ist.
  const to = (founder: string, key: keyof TeamGlanceStaffLinks) => (staff ? (staffLinks?.[key] ?? null) : founder);
  const ventureHref = to(
    data.venture.state === "waiting" && (data.venture.own !== "completed" || !data.venture.ownShared)
      ? `/founder-alignment/vorhaben/beta?venture=${encodeURIComponent(teamId)}${data.venture.own === "completed" ? "#teilen" : ""}`
      : `${base}/vorhaben-beta`,
    "venture",
  );
  const KIND = {
    similar: r("ähnlich", "similar"),
    nuance: r("etwas verschieden", "a bit different"),
    opposite: r("entgegengesetzt", "opposite"),
    insufficient: r("noch zu wenige Antworten", "not enough answers yet"),
  };

  return (
    <div className="pc-root" id="blick" aria-label={r(`${teamName} auf einen Blick`, `${teamName} at a glance`)}>
      <GlanceViewSwitch
        labels={{ group: r("Ansicht", "View"), cards: r("Karten", "Cards"), sideBySide: r("Nebeneinander", "Side by side") }}
        sideBySide={data.sideBySide ? <TeamSideBySide data={data.sideBySide} locale={locale} /> : <p className="pc-muted">{r("Gerade nicht verfügbar.", "Not available right now.")}</p>}
        cards={<>
      <div className="pc-bar">
        <ExpandAllButton target="#blick" openLabel={r("Alles aufklappen", "Expand all")} closeLabel={r("Alles zuklappen", "Collapse all")} />
      </div>
      <div className="pc-grid">
        {/* ZUSAMMENSPIEL */}
        <article className="pc-card pc-v pc-s7" id="blick-zusammenspiel" aria-labelledby="blick-zusammenspiel-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.together}</span>
              <h3 id="blick-zusammenspiel-titel">{staff ? r("Das Zusammenspiel", "How the team works together") : r("Euer Zusammenspiel", "How you work together")}</h3>
            </div>
            {data.workstyle.state === "ready" ? (
              <ul className="pc-chips">
                {data.workstyle.areas.map((area) => (
                  <li key={area.key} className={`pc-chip ${area.kind === "opposite" ? "" : "pc-line"}`}>
                    {area.name} · <b>{KIND[area.kind]}</b>
                  </li>
                ))}
              </ul>
            ) : data.workstyle.state === "waiting" ? (
              <>
                <p className="pc-muted">{r("Der Vergleich erscheint, sobald alle ihre Arbeitsweise mit dem Team geteilt haben.", "The comparison appears once everyone has shared their work style with the team.")}</p>
                <ul className="pc-chips">
                  {data.workstyle.members.map((member) => (
                    <li key={`${member.name}-${member.isViewer}`} className={`pc-chip ${member.shared ? "" : "pc-line"}`}>
                      {member.isViewer ? you : member.name} · <b>{member.shared ? r("geteilt", "shared") : r("noch nicht geteilt", "not shared yet")}</b>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="pc-muted">{r("Gerade nicht verfügbar.", "Not available right now.")}</p>
            )}
          </div>
          {data.workstyle.state === "ready" ? (
            <More label={r("Was das bei euch heißt", "What this looks like for you")}>
              {data.workstyle.areas.map((area) => (
                <div key={area.key}>
                  <h4>{area.name}</h4>
                  <p>{area.summary}</p>
                </div>
              ))}
            </More>
          ) : null}
          <div className="pc-foot">
            <span className="pc-muted">{r("Nur, was alle geteilt haben.", "Only what everyone has shared.")}</span>
            {to(data.workstyle.state === "waiting" && !data.workstyle.viewerShared ? nextHref : `${base}/workstyle`, "workstyle") ? (
              <Link href={to(data.workstyle.state === "waiting" && !data.workstyle.viewerShared ? nextHref : `${base}/workstyle`, "workstyle")!}>
                {data.workstyle.state === "ready" ? r("Bericht lesen →", "Read the report →") : data.workstyle.state === "waiting" && !data.workstyle.viewerShared && !staff ? r("Meine Arbeitsweise teilen →", "Share my work style →") : r("Zum Bericht →", "To the report →")}
              </Link>
            ) : <span />}
          </div>
        </article>

        {/* FAEHIGKEITEN & VERANTWORTUNG */}
        {shows("capability") ? (
        <article className="pc-card pc-e pc-s5" id="blick-faehigkeiten" aria-labelledby="blick-faehigkeiten-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.capability}</span>
              <h3 id="blick-faehigkeiten-titel">{r("Fähigkeiten & Verantwortung", "Skills & responsibility")}</h3>
            </div>
            {data.capability.state === "ready" ? (
              <>
                <p className="pc-muted">
                  {data.capability.contributing === 1
                    ? r(`1 von ${data.capability.memberCount} hat Angaben geteilt.`, `1 of ${data.capability.memberCount} has shared entries.`)
                    : r(`${data.capability.contributing} von ${data.capability.memberCount} haben Angaben geteilt.`, `${data.capability.contributing} of ${data.capability.memberCount} have shared entries.`)}
                </p>
                {data.capability.open.length > 0 ? (
                  <>
                    <p className="pc-muted">{r("Hier ist die Verantwortung noch zu klären:", "Responsibility is still to be clarified here:")}</p>
                    <ul className="pc-chips">
                      {data.capability.open.map((area) => (
                        <li key={area.areaId} className="pc-chip">
                          {area.name} · <b>{area.several ? r("mehrere möchten das übernehmen", "several want to own it") : r("niemand bisher", "nobody yet")}</b>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="pc-muted">{r("In den Bereichen mit Angaben ist keine Verantwortung offen.", "No responsibility is open in the areas with entries.")}</p>
                )}
              </>
            ) : data.capability.state === "empty" ? (
              <p className="pc-muted">{r("Noch hat niemand Fähigkeiten mit dem Team geteilt.", "Nobody has shared skills with the team yet.")}</p>
            ) : (
              <p className="pc-muted">{r("Gerade nicht verfügbar.", "Not available right now.")}</p>
            )}
          </div>
          <div className="pc-foot">
            <span />
            {to(`${base}/roles`, "roles") ? <Link href={to(`${base}/roles`, "roles")!}>{r("Ansehen →", "View →")}</Link> : <span />}
          </div>
        </article>
        ) : null}

        {/* VORHABEN */}
        {shows("venture") ? (
        <article className="pc-card pc-r pc-s7" id="blick-vorhaben" aria-labelledby="blick-vorhaben-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.venture}</span>
              <h3 id="blick-vorhaben-titel">{staff ? r("Das Vorhaben", "The venture") : r("Unser Vorhaben", "Our venture")}</h3>
            </div>
            {data.venture.state === "ready" ? (
              data.venture.blocks.length > 0 ? (
                <>
                  <p className="pc-muted">{staff ? r("Hier lohnt ein Gespräch, bevor das Team etwas festlegt:", "Worth a conversation before the team decides anything:") : r("Hier lohnt ein Gespräch, bevor ihr etwas festlegt:", "Worth a conversation before you decide anything:")}</p>
                  <ul className="pc-chips">
                    {data.venture.blocks.map((block) => (
                      <li key={block} className="pc-chip">{block}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="pc-muted">{r("In euren Antworten zum Vorhaben gibt es nichts, das ihr unbedingt vorher klären müsstet. Das heißt nicht, dass alles geklärt ist.", "Nothing in your venture answers calls for clarifying first. That does not mean everything is settled.")}</p>
              )
            ) : data.venture.state === "waiting" ? (
              <>
                <p className="pc-muted">
                  {data.venture.extended
                    ? r("Die Fragen zum Vorhaben sind erweitert worden. Der Vergleich erscheint wieder, sobald alle die neuen Fragen beantwortet und geteilt haben.", "The venture questions have been extended. The comparison appears again once everyone has answered and shared the new questions.")
                    : r("Der Vergleich erscheint, sobald alle ihre Angaben zum Vorhaben abgegeben und mit dem Team geteilt haben.", "The comparison appears once everyone has submitted their venture answers and shared them with the team.")}
                </p>
                <ul className="pc-chips">
                  {!staff ? (<li className="pc-chip pc-line">
                    {you} · <b>{data.venture.own === "completed" ? (data.venture.ownShared ? r("abgegeben und geteilt", "submitted and shared") : r("abgegeben, noch nicht geteilt", "submitted, not shared yet")) : data.venture.own === "in_progress" ? r("in Arbeit", "in progress") : data.venture.extended ? r("neue Fragen offen", "new questions open") : r("noch nicht begonnen", "not started yet")}</b>
                  </li>) : null}
                </ul>
              </>
            ) : (
              <p className="pc-muted">{r("Gerade nicht verfügbar.", "Not available right now.")}</p>
            )}
          </div>
          <div className="pc-foot">
            <span className="pc-muted">{staff ? r("Wünsche und Erwartungen, keine Vereinbarung.", "Wishes and expectations, not an agreement.") : r("Eure Wünsche und Erwartungen, keine Vereinbarung.", "Your wishes and expectations, not an agreement.")}</span>
            {/* Durchsicht 30.11.2026: Seit die Extra-Karte entfallen ist, ist das hier der Einstieg - direkt in die Fragen bzw. zur Freigabe, ohne Umweg. */}
            {ventureHref ? (
              <Link href={ventureHref}>
                {staff ? r("Zum Vergleich →", "To the comparison →") : data.venture.state === "waiting" && data.venture.extended ? r("Neue Fragen beantworten →", "Answer the new questions →") : data.venture.state === "waiting" && data.venture.own !== "completed" ? r("Meine Angaben machen →", "Enter my answers →") : data.venture.state === "waiting" && !data.venture.ownShared ? r("Für den Vergleich freigeben →", "Share for the comparison →") : r("Zum Vergleich →", "To the comparison →")}
              </Link>
            ) : <span />}
          </div>
        </article>
        ) : null}

        {/* WERTE */}
        {shows("values") ? (
        <article className="pc-card pc-i pc-s5" id="blick-werte" aria-labelledby="blick-werte-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.values}</span>
              <h3 id="blick-werte-titel">{staff ? r("Werte im Team", "Values in the team") : r("Eure Werte", "Your values")}</h3>
            </div>
            {"people" in data.values ? (
              <ul className="pc-lines">
                {data.values.people.map((person) => (
                  <li key={`${person.name}-${person.isViewer}`}>
                    <b>{nameOf(person)}</b>{" "}
                    {person.shared ? (person.values.length > 0 ? person.values.slice(0, 5).join(" · ") : <span className="pc-muted">{r("noch keine Werte festgehalten", "no values recorded yet")}</span>) : <span className="pc-muted">{r("noch nicht geteilt", "not shared yet")}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pc-muted">{r("Gerade nicht verfügbar.", "Not available right now.")}</p>
            )}
          </div>
          <div className="pc-foot">
            <span />
            {to(`${base}/werte`, "values") ? <Link href={to(`${base}/werte`, "values")!}>{r("Mit Fragen fürs Gespräch →", "With questions for your talk →")}</Link> : <span />}
          </div>
        </article>
        ) : null}

        {/* STAERKEN */}
        {shows("strengths") ? (
        <article className="pc-card pc-a pc-s6" id="blick-staerken" aria-labelledby="blick-staerken-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.strengths}</span>
              <h3 id="blick-staerken-titel">{r("Stärken und Antrieb", "Strengths and drive")}</h3>
            </div>
            {"people" in data.strengths && data.strengths.people.length > 0 ? (
              <ul className="pc-lines">
                {data.strengths.people.map((person) => (
                  <li key={`${person.name}-${person.isViewer}`}>
                    <b>{nameOf(person)}</b>{" "}
                    {person.strengths.join(" · ")}
                    {person.drive ? (
                      <span className="pc-muted pc-sub">
                        {r("Antrieb: ", "Drive: ")}
                        {person.drive}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : "people" in data.strengths ? (
              <p className="pc-muted">{r("Hier erscheinen Stärken und Antrieb aller, die sie mit dem Team teilen. Bisher hat das noch niemand getan.", "Strengths and drive appear here for everyone who shares them with the team. Nobody has done so yet.")}</p>
            ) : (
              <p className="pc-muted">{r("Gerade nicht verfügbar.", "Not available right now.")}</p>
            )}
          </div>
          <div className="pc-foot">
            <span />
            {staff ? (
              to("", "strengths") ? <Link href={to("", "strengths")!}>{r("Alles ansehen →", "See everything →")}</Link> : <span />
            ) : "people" in data.strengths && !data.strengths.ownShared ? (
              <Link href={`${base}/staerken#freigabe`}>{r("Meine Stärken teilen →", "Share my strengths →")}</Link>
            ) : (
              <Link href={`${base}/staerken`}>{r("Alles ansehen →", "See everything →")}</Link>
            )}
          </div>
        </article>
        ) : null}

        {/* VEREINBARUNGEN */}
        {shows("setup") ? (
        <article className="pc-card pc-s pc-s6" id="blick-vereinbarungen" aria-labelledby="blick-vereinbarungen-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.setup}</span>
              <h3 id="blick-vereinbarungen-titel">{r("Founder Setup", "Founder Setup")}</h3>
            </div>
            <p className="pc-lead">{setup.started ? setup.summary : staff ? r("Noch nichts vereinbart. Hier hält das Team fest, was es vereinbart.", "Nothing agreed yet. This is where the team records what it agrees on.") : r("Noch nicht gestartet. Hier haltet ihr fest, was ihr vereinbart.", "Not started yet. This is where you record what you agree on.")}</p>
            <p className="pc-muted">{r("Eine Absprache gilt erst, wenn alle sie bestätigt haben.", "An agreement only counts once everyone has confirmed it.")}</p>
          </div>
          <div className="pc-foot">
            {setup.documentHref ? <Link href={setup.documentHref}>{r("Dokument ansehen", "View document")}</Link> : <span />}
            {to(`${base}/setup`, "setup") ? <Link href={to(`${base}/setup`, "setup")!}>{staff ? r("Founder Setup ansehen →", "View Founder Setup →") : setup.started ? r("Founder Setup öffnen →", "Open Founder Setup →") : r("Founder Setup starten →", "Start Founder Setup →")}</Link> : <span />}
          </div>
        </article>
        ) : null}
      </div>
        </>}
      />
      {/* Klären und Ausführlich stehen seit 07.12.2026 in der Stufen-Leiste über den Karten; hier bleibt nur das Beispiel. */}
      {staff ? null : (
        <p className="pc-muted">
          <Link href="/align/beispiel/team">{r("Beispielbericht ansehen →", "See an example report →")}</Link>
        </p>
      )}
    </div>
  );
}
