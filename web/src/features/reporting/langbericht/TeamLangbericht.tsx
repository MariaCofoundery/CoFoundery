import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { WorkstyleScale } from "@/features/profile/WorkstyleScale";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import { openResponsibilityList } from "@/features/reporting/workstyle/ComponentMatrix";
import { areasForTypes, startupTypesFromParam } from "@/features/capability/areaAssessments";
import { ComponentTable } from "@/features/reporting/langbericht/ComponentTable";
import { reportText, workstyleAreas } from "@/features/reporting/workstyle/display";
import { distinctNames, firstNames, validProductTeam, type ProductTeam } from "@/features/reporting/workstyle/model";
import { teamAreaFinding, teamLead } from "@/features/reporting/workstyle/narrative";
import { workstyleSetupHref } from "@/features/reporting/workstyle/setupHandoff";
import type { TeamStrengthsPerson } from "@/features/teams/teamStrengthsData";
import type { TeamValuesReport } from "@/features/values/valuesModel";
import { UserText } from "@/features/ui/UserText";
import directionDe from "../../../../messages/de/direction.json";
import directionEn from "../../../../messages/en/direction.json";
import setupDe from "../../../../messages/de/teams.json";
import capabilityDe from "../../../../messages/de/capability.json";
import capabilityEn from "../../../../messages/en/capability.json";
import setupEn from "../../../../messages/en/teams.json";
import "@/features/profile/profile-cards.css";
import "@/features/reporting/workstyle/report.css";
import "@/features/reporting/langbericht/langbericht.css";

/**
 * Der Team-Langbericht (30.11.2026): "Euer Zusammenspiel" als ausfuehrliches Dokument - Deckblatt, Kapitel, je Arbeitsbereich eine Seite
 * mit allen Linien nebeneinander, Aufstellung nach Komponenten, Vorhaben, Vereinbarungen, naechste Schritte. Keine Zahl, kein
 * Gesamtwert, kein "passt/passt nicht": die Selbstauskuenfte stehen nebeneinander, die Zustandswoerter beschreiben nur.
 * Dieselbe Auswertung wie der Teambericht (`teamAreaFinding`, der Vorhaben-Vergleich der Beta, `ComponentMatrix`); diese Datei rechnet nichts neu.
 * Auf dem Bildschirm Blaetter, im Druck eine Seite je Blatt (A4) - "Als PDF speichern" ist der Druckdialog.
 */
const STATE = {
  de: { similar: "Ähnlich", nuance: "Etwas verschieden", opposite: "Entgegengesetzt", insufficient: "Noch zu wenige Antworten" },
  en: { similar: "Similar", nuance: "A bit different", opposite: "Opposite", insufficient: "Not enough answers yet" },
};

export function TeamLangbericht({
  team: input,
  locale,
  asOf,
  startupType,
  typeHref,
  backHref,
  reportHref,
  venture,
  ventureHref,
  strengths = null,
  strengthsHref,
  values = null,
  valuesHref,
  example = false,
}: {
  team: ProductTeam;
  locale: AppLocale;
  asOf: string | null;
  startupType: string | null;
  typeHref: (id: string | null) => string;
  backHref: string;
  reportHref: string;
  /** Aus dem Teamvergleich der Beta (die einzige Fassung seit 12.11.2026); `waiting`, solange nicht alle abgegeben und geteilt haben. */
  venture: { status: "waiting" } | { status: "ready"; hours?: { name: string; text: string }[] | null; blocks: { key: string; title: string; items: { itemId: string; prompt: string; answers: { name: string; text: string }[] }[] }[] };
  ventureHref: string;
  /** Stärken der Mitglieder, die sie für das Team freigegeben haben (eigene Freigabe `team_profile_shares`); `null`: nicht lesbar. Wer nicht geteilt hat, erscheint nicht. */
  strengths?: { people: TeamStrengthsPerson[]; ownShared: boolean } | null;
  strengthsHref?: string;
  /** Werte derer, die sie mit diesem Team geteilt haben (eigene Freigabe); `null`: nicht lesbar. Gleiche Regeln wie /teams/[id]/werte. */
  values?: TeamValuesReport | null;
  valuesHref?: string;
  /** Beispielbericht (erfundene Personen): keine Wege in ein echtes Team. */
  example?: boolean;
}) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  if (!validProductTeam(input)) {
    return <p>{r("Die geteilten Arbeitsprofile sind noch nicht gemeinsam auswertbar.", "The shared work style profiles cannot be summarized together yet.")}</p>;
  }
  const team = { ...input, people: distinctNames(firstNames(input.people)) };
  const members = team.people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
  const areas = workstyleAreas(locale);
  const findings = areas.map((area) => ({ area, finding: teamAreaFinding(members, area.key, locale) }));
  const hasOpposite = findings.some(({ finding }) => finding.kind === "opposite");
  const lead = teamLead(findings.map(({ finding }) => finding), locale, { short: hasOpposite, size: members.length });
  const states = STATE[locale === "en" ? "en" : "de"];
  // "Geteilt haben Nora, Carla und du." - die eigene Person zuletzt, ohne "von: dir".
  const sharedBy = (sharers: { isViewer?: boolean; name: string }[]) => {
    const others = sharers.filter((p) => !p.isViewer).map((p) => p.name);
    const self = sharers.some((p) => p.isViewer);
    if (!others.length) return r("Geteilt hast bisher nur du. Mehr in Kapitel 5.", "So far only you have shared. More in chapter 5.");
    return r(`Geteilt ${others.length === 1 && !self ? "hat" : "haben"} ${list([...others, ...(self ? ["du"] : [])])}. Mehr in Kapitel 5.`, `Shared by ${list([...others, ...(self ? ["you"] : [])])}. More in chapter 5.`);
  };
  const names = new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(team.people.map((p) => p.name));
  const setupCopy = locale === "en" ? setupEn : setupDe;
  const teamName = team.team_name?.trim() || r("Euer Team", "Your team");
  const areaLabel = (id: string) => ((locale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>)[id] ?? id;


  const chapters: [string, string][] = [
    ["s1", r("Was in diesem Bericht steht", "What this report covers")],
    ["s2", r("Auf einen Blick", "At a glance")],
    ["s3", r("Eure Arbeitsweise: sechs Bereiche, je eine Seite", "Your work styles: six areas, one page each")],
    ["s4", r("Euer Team als Komponenten", "Your team as components")],
    ["s4s", r("Eure Stärken und euer Antrieb", "Your strengths and drive")],
    ["s4v", r("Eure Werte", "Your values")],
    ["s5", r("Euer Vorhaben", "Your venture")],
    ["s6", r("Was ihr schon vereinbart habt", "What you have already agreed")],
    ["s7", r("Nächste Schritte", "Next steps")],
  ];

  const list = (items: string[]) => new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(items);
  // Wie in Kapitel 5: wer geteilt, aber weder Stärken noch Antrieb festgehalten hat, wird nicht genannt.
  const strengthPeople = (strengths?.people ?? []).filter((person) => person.strengths.length > 0 || person.direction.length > 0);
  const byKind = (kind: string) => findings.filter(({ finding }) => finding.kind === kind).map(({ area }) => area.team);
  const typeFilter = startupTypesFromParam(startupType);
  const openAreas = openResponsibilityList(team.people, areasForTypes(team.taxonomy.areas, typeFilter)).map((row) => row.area.area_id);
  return (
    <div className="lb-shell">
      <nav className="lb-side no-print" aria-label={r("Inhalt", "Contents")}>
        <p>{r("Inhalt", "Contents")}</p>
        <ol>
          {chapters.map(([id, title], index) => (
            <li key={id}>
              <span>{index + 1}</span>
              <a href={`#${id}`}>{title}</a>
            </li>
          ))}
        </ol>
      </nav>
    <div className="lb lb-team" id="team-langbericht" lang={locale}>
      <div className="lb-bar no-print">
        <Link href={backHref} className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm text-slate-700">
          {example ? r("Zurück zu Align", "Back to Align") : r("Zurück zum Teambericht", "Back to the team report")}
        </Link>
        <PrintReportButton label={r("Als PDF speichern", "Save as PDF")} eventName={null} module="base" />
      </div>

      {/* DECKBLATT */}
      <section className="lb-page lb-cover" aria-label={r("Deckblatt", "Cover")}>
        <p className="lb-kick">{r("Euer Zusammenspiel · ausführlicher Bericht", "How you work together · full report")}</p>
        <div style={{ display: "grid", gap: 18 }}>
          <h1>{r("Wie ihr arbeitet, wo ihr ähnlich seid und worüber ihr sprechen solltet", "How you work, where you are alike and what to talk about")}</h1>
          <p>
            {r(
              "Ein Bericht über euch als Team, geschrieben aus euren eigenen Antworten. Zum Nachlesen, zum gemeinsamen Gespräch und als Grundlage für das Founder Setup.",
              "A report about you as a team, written from your own answers. To read, to talk through together and as a basis for your Founder Setup.",
            )}
          </p>
        </div>
        <p className="lb-who">
          {teamName} · {names}
          {asOf ? ` · ${asOf}` : ""}
        </p>
      </section>

      {/* 1 SO LIEST IHR DIESEN BERICHT */}
      <section className="lb-page" id="s1">
        <p className="lb-kick">{r("Kapitel 1", "Chapter 1")}</p>
        <h2>{r("Was in diesem Bericht steht", "What this report covers")}</h2>
        <p className="lb-lead">
          {r(
            "Das ist kein Test mit richtig oder falsch und keine Aussage darüber, wie gut ihr zusammenpasst. Der Bericht stellt eure Selbstauskünfte nebeneinander und zeigt, wo ihr ähnlich arbeitet und wo es sich lohnt, vorher zu sprechen.",
            "This is not a test with right or wrong answers, and it says nothing about how well you fit together. The report puts your self-reports side by side and shows where you work alike and where it is worth talking first.",
          )}
        </p>
        <ul className="lb-toc" aria-label={r("Inhalt", "Contents")}>
          {chapters.map(([id, title], index) => (
            <li key={id}>
              <span>{index + 1}</span>
              <a href={`#${id}`}>{title}</a>
            </li>
          ))}
        </ul>
        <div className="lb-two">
          <div className="lb-callout">
            <b>{r("Was ihr hier seht", "What you see here")}</b>
            {r("Eure Antworten auf 29 kurze Situationen, je Bereich als Linie mit einem Punkt pro Situation. Die Wörter „ähnlich“, „etwas verschieden“ und „entgegengesetzt“ beschreiben nur, wie nah die Linien beieinander liegen.", "Your answers to 29 short situations, one line per area with a dot per situation. The words “similar”, “a bit different” and “opposite” only describe how close the lines are.")}
          </div>
          <div className="lb-callout">
            <b>{r("Was ihr hier nicht seht", "What you won’t find here")}</b>
            {r("Keine Punktzahl, kein Typ, keine Rangfolge. Eine Absprache gilt erst, wenn alle sie im Founder Setup bestätigt haben.", "No score, no type, no ranking. An agreement only counts once everyone has confirmed it in Founder Setup.")}
          </div>
        </div>
        <p className="lb-muted">{r("Selbstauskunft heißt: Es zeigt, wie ihr euch einschätzt, nicht, wie ihr euch tatsächlich verhaltet.", "Self-report means: it shows how you see yourselves, not how you actually behave.")}</p>
      </section>

      {/* 2 AUF EINEN BLICK */}
      <section className="lb-page" id="s2">
        <p className="lb-kick">{r("Kapitel 2", "Chapter 2")}</p>
        <h2>{r("Auf einen Blick", "At a glance")}</h2>
        {lead ? <p className="lb-lead">{lead}</p> : null}
        <div className="lb-two">
          <div className="lb-callout">
            <b>{r("Zusammenspiel", "Working together")}</b>
            {[
              // Bereichsnamen mit Punkt getrennt: in einem Satz stand sonst "… und Die Arbeit steuern".
              byKind("opposite").length ? r(`Entgegengesetzt: ${byKind("opposite").join(" · ")}.`, `Opposite: ${byKind("opposite").join(" · ")}.`) : "",
              byKind("nuance").length ? r(`Etwas verschieden: ${byKind("nuance").join(" · ")}.`, `A bit different: ${byKind("nuance").join(" · ")}.`) : "",
              byKind("similar").length ? r(`Ähnlich: ${byKind("similar").join(" · ")}.`, `Similar: ${byKind("similar").join(" · ")}.`) : "",
            ].filter(Boolean).join(" ")}
          </div>
          <div className="lb-callout">
            <b>{r("Fähigkeiten & Verantwortung", "Skills & responsibility")}</b>
            {openAreas.length > 0
              ? r(`Hier ist Verantwortung noch zu klären${typeFilter.length > 0 ? " (für die gewählte Art)" : ""}: ${list(openAreas.map((id) => areaLabel(id)))}.`, `Responsibility is still to be clarified here${typeFilter.length > 0 ? " (for the selected type)" : ""}: ${list(openAreas.map((id) => areaLabel(id)))}.`)
              : r("In den Bereichen mit Angaben ist keine Verantwortung offen.", "No responsibility is open in the areas with entries.")}
          </div>
          <div className="lb-callout">
            <b>{r("Vorhaben", "Venture")}</b>
            {venture.status === "ready"
              ? venture.blocks.length > 0
                ? r(`Hier lohnt ein Gespräch: ${list(venture.blocks.map((block) => block.title))}.`, `Worth a conversation: ${list(venture.blocks.map((block) => block.title))}.`)
                : r("Nichts, das ihr unbedingt vorher klären müsstet.", "Nothing you absolutely have to clarify first.")
              : r("Der Vergleich erscheint, sobald alle abgegeben und geteilt haben.", "The comparison appears once everyone has submitted and shared.")}
          </div>
          <div className="lb-callout">
            <b>{r("Stärken und Antrieb", "Strengths and drive")}</b>
            {strengthPeople.length > 0
              ? sharedBy(strengthPeople)
              : r("Bisher hat niemand Stärken und Antrieb mit dem Team geteilt.", "Nobody has shared strengths and drive with the team yet.")}
          </div>
          <div className="lb-callout">
            <b>{r("Werte", "Values")}</b>
            {values && values.people.length > 0
              ? values.shared.length > 0
                ? r(`Mehrere von euch nennen: ${list(values.shared)}.`, `Several of you name: ${list(values.shared)}.`)
                : r("Jede Person nennt eigene Begriffe.", "Each person names their own words.")
              : r("Bisher hat niemand Werte mit dem Team geteilt.", "Nobody has shared values with the team yet.")}
          </div>
          <div className="lb-callout">
            <b>{r("Vereinbarungen", "Agreements")}</b>
            {team.setup.length > 0
              ? r(`${team.setup.length} ${team.setup.length === 1 ? "Thema ist" : "Themen sind"} von allen bestätigt.`, `${team.setup.length} ${team.setup.length === 1 ? "topic is" : "topics are"} confirmed by everyone.`)
              : r("Noch nichts ist von allen bestätigt.", "Nothing is confirmed by everyone yet.")}
          </div>
        </div>
      </section>

      {/* 3 SECHS BEREICHE */}
      <div id="s3" />
      {findings.map(({ area, finding }, index) => {
        const setupHref = workstyleSetupHref(team.team_id, area.key);
        return (
          <section className="lb-page" key={area.key} aria-labelledby={`lbt-area-${area.key}`}>
            <p className="lb-kick">{r(`Kapitel 3 · Bereich ${index + 1} von ${findings.length}`, `Chapter 3 · Area ${index + 1} of ${findings.length}`)}</p>
            <h2 id={`lbt-area-${area.key}`}>{area.team}</h2>
            <p className="lb-kick" style={{ color: "var(--lb-mut)" }}>{states[finding.kind]}</p>
            <div className="lb-scale" role="group" aria-label={r("Die Linien aller Personen", "Everyone's lines")}>
              {team.people.map((person) => (
                <div key={person.person_id} className="lbt-person">
                  <b className="lbt-name">{person.name}</b>
                  <WorkstyleScale
                    profile={person.workstyle}
                    areaKey={area.key}
                    locale={locale}
                    showName={false}
                    labels={{ depends: r("↔ kommt auf die Situation an", "↔ depends on the situation"), middle: r("in der Mitte", "in the middle"), notEnough: r("noch zu wenige Antworten", "not enough answers yet") }}
                  />
                </div>
              ))}
            </div>
            <p className="lb-body">{finding.summary}</p>
            <div className="lb-two">
              {finding.hypothesis ? (
                <div className="lb-callout">
                  <b>{r("Was das im Team heißen kann", "What this can mean in a team")}</b>
                  {finding.hypothesis}
                </div>
              ) : null}
              {finding.situations.length > 0 ? (
                <details className="lb-more">
                  <summary>{r("Die Situationen dahinter", "The situations behind it")}</summary>
                  {finding.situations.map((situation) => (
                    <span key={situation.item} style={{ display: "block", marginTop: 6 }}>
                      {situation.label}
                      {situation.groups.map((group) => (
                        <span key={group.names.join()} style={{ display: "block", color: "var(--lb-mut)" }}>
                          {group.names.join(", ")}: {group.answers.join("; ")}
                        </span>
                      ))}
                    </span>
                  ))}
                </details>
              ) : null}
            </div>
            {finding.question ? (
              <>
                <h3>{r("Zum gemeinsamen Gespräch", "For your conversation")}</h3>
                <ul className="lb-qs">
                  <li>{finding.question}</li>
                </ul>
              </>
            ) : null}
            {finding.kind !== "insufficient" && !example ? (
              <p className="no-print">
                <Link href={setupHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
                  {r("Im Founder Setup festhalten", "Record in Founder Setup")} →
                </Link>
              </p>
            ) : null}
          </section>
        );
      })}

      {/* 4 KOMPONENTEN */}
      <section className="lb-page lb-e lbt-wide" id="s4">
        <p className="lb-kick">{r("Kapitel 4 · für euer Team", "Chapter 4 · for your team")}</p>
        <h2>{r("Euer Team als Komponenten", "Your team as components")}</h2>
        <ComponentTable hours={venture.status === "ready" ? venture.hours ?? venture.blocks.flatMap((b) => b.items).find((i) => i.itemId === "C01")?.answers ?? null : null} locale={locale} people={team.people} areas={team.taxonomy.areas} startupType={startupType} typeHref={typeHref} example={example} />
      </section>

      {/* 5 STAERKEN (eigene Freigabe) */}
      <section className="lb-page lb-a" id="s4s">
        <p className="lb-kick">{r("Kapitel 5 · für euer Team", "Chapter 5 · for your team")}</p>
        <h2>{r("Eure Stärken und euer Antrieb", "Your strengths and drive")}</h2>
        <p className="lb-lead">
          {r(
            "Stärken sind Arbeitsweisen, die in erzählten Situationen sichtbar wurden, der Antrieb ist das, was die Person bewegt: beides in den Worten der Person. Es steht nebeneinander, ohne Rangfolge, ohne Punkte und ohne Aussage darüber, wer was „besser“ kann.",
            "Strengths are ways of working that showed up in situations people described, drive is what moves the person: both in their own words. They stand side by side, without ranking, points or any statement about who is “better” at what.",
          )}
        </p>
        {strengths && strengths.people.some((person) => person.strengths.length > 0 || person.direction.length > 0) ? (
          <div className="lbs-grid">
            {strengths.people
              .filter((person) => person.strengths.length > 0 || person.direction.length > 0)
              .map((person) => (
                <div key={person.personId} className="lbs-card">
                  <h3>
                    {person.name}
                    {person.isViewer ? <small> · {r("du", "you")}</small> : null}
                  </h3>
                  <ul>
                    {person.strengths.map((strength, index) => (
                      <li key={`${person.personId}-${index}`}>
                        {strength.label ? <b>{strength.label}</b> : null}
                        <span>{strength.statement}</span>
                      </li>
                    ))}
                  </ul>
                  {person.direction.length > 0 ? (
                    <>
                      <p className="lbs-sub">{r("Antrieb", "Drive")}</p>
                      <ul className="lbs-drive">
                        {person.direction.map((item, index) => (
                          <li key={`${person.personId}-d${index}`}>
                            {item.facet ? <b>{(((locale === "en" ? directionEn : directionDe).statements.facets) as Record<string, string>)[item.facet] ?? item.facet}</b> : null}
                            <span>{item.statement}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              ))}
          </div>
        ) : (
          <p className="lb-body">
            {r(
              "Hier erscheinen Stärken und Antrieb, sobald Mitglieder sie für das Team freigeben. Jede Person entscheidet das für sich.",
              "Strengths and drive appear here as soon as members share them with the team. Each person decides that for themselves.",
            )}
          </p>
        )}
        <div className="lb-callout">
          <b>{r("So lest ihr das", "How to read this")}</b>
          {r(
            "Fragt euch: Wo ergänzt ihr euch, wo steht dieselbe Stärke mehrfach da, und was kommt gar nicht vor? Das Fehlen einer Angabe heißt nicht, dass es im Team fehlt: Wer nichts freigegeben hat, ist hier nicht zu sehen. Aus der Forschung wissen wir: Es kommt weniger auf die perfekte Mischung an als darauf, dass ihr euer Wissen zusammenbringt.",
            "Ask yourselves: where do you complement each other, which strength appears several times, and what does not appear at all? Something not showing up does not mean the team lacks it: whoever shared nothing is not visible here. Research suggests the perfect mix matters less than how well you pool what you know.",
          )}
        </div>
        <p className={example ? "hidden" : "no-print"}>
          {strengthsHref ? (
            <Link href={strengthsHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
              {strengths?.ownShared ? r("Stärken und Antrieb im Team ansehen →", "See strengths and drive in the team →") : r("Deine Stärken und deinen Antrieb für das Team freigeben →", "Share your strengths and drive with the team →")}
            </Link>
          ) : null}
        </p>
        <div className="lb-foot"><span>{r("Eure Stärken und euer Antrieb", "Your strengths and drive")}</span></div>
      </section>

      {/* 6 WERTE (Durchsicht 30.11.2026): Grundlage fuer Gespraech und Founder Setup wie die anderen Kapitel. Nur wer mit diesem Team geteilt hat;
          die Plaetze sind die eigene Reihenfolge jeder Person und werden nie verglichen. Fragen nach denselben Regeln wie /teams/[id]/werte. */}
      <section className="lb-page lb-i" id="s4v">
        <p className="lb-kick">{r("Kapitel 6 · für euer Team", "Chapter 6 · for your team")}</p>
        <h2>{r("Eure Werte", "Your values")}</h2>
        {values && values.people.length > 0 ? (
          <>
            <p className="lb-lead">
              {values.shared.length > 0
                ? r(`Mehrere von euch nennen: ${list(values.shared)}. Gleiches Wort heißt nicht gleiche Bedeutung, fragt nach.`, `Several of you name: ${list(values.shared)}. The same word does not mean the same thing, so ask each other.`)
                : r("Jede Person nennt eigene Begriffe. Ein Unterschied in der Betonung ist kein Gegensatz.", "Each person names their own words. A difference in emphasis is not a contradiction.")}
            </p>
            <div className="lbs-grid">
              {values.people.map((person) => (
                <article key={`${person.name}-${person.isViewer}`} className="lbs-card">
                  <h3>{person.isViewer ? r("Du", "You") : person.name}</h3>
                  <ol className="lbv-list">
                    {person.values.map((value) => (
                      <li key={value.name}>
                        <b>{value.name}</b>
                        {value.meaning ? <span><UserText text={value.meaning} /></span> : null}
                      </li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>
            <div className="lb-callout">
              <b>{r("Fragen für euer Gespräch", "Questions for your conversation")}</b>
              <ul className="lbv-questions">
                {values.questions.map((question) => <li key={question}>{question}</li>)}
              </ul>
            </div>
          </>
        ) : (
          <p className="lb-body">{r("Bisher hat niemand Werte mit diesem Team geteilt. Jede Person entscheidet selbst, ob und wann.", "Nobody has shared values with this team yet. Each person decides whether and when.")}</p>
        )}
        <p className={example ? "hidden" : "no-print"}>
          {valuesHref ? (
            <Link href={valuesHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{r("Eure Werte nebeneinander ansehen →", "See your values side by side →")}</Link>
          ) : null}
        </p>
        <div className="lb-foot"><span>{r("Eure Werte", "Your values")}</span></div>
      </section>

      {/* 7 VORHABEN */}
      <section className="lb-page lb-r" id="s5">
        <p className="lb-kick">{r("Kapitel 7", "Chapter 7")}</p>
        <h2>{r("Euer Vorhaben", "Your venture")}</h2>
        <p className="lb-lead">
          {r(
            "Getrennt von euren Arbeitsweisen: eure Wünsche und Erwartungen an dieses konkrete Vorhaben – kein beobachtetes Verhalten und noch keine Vereinbarung.",
            "Separate from your work styles: your wishes and expectations for this specific venture – not observed behavior and not yet an agreement.",
          )}
        </p>
        {venture.status === "waiting" ? (
          <p className="lb-body">
            {r(
              "Der gemeinsame Vorhaben-Vergleich erscheint, sobald alle aktuellen Mitglieder abgegeben und mit dem Team geteilt haben.",
              "The shared venture comparison appears once all current members have submitted and shared with the team.",
            )}
          </p>
        ) : venture.blocks.length === 0 ? (
          <p className="lb-body">{r("In den Fragen zum Vorhaben gibt es nichts, das ihr unbedingt vorher klären müsstet. Das heißt nicht, dass alles geklärt ist.", "Nothing in the venture questions calls for clarifying first. That does not mean everything is settled.")}</p>
        ) : (
          <>
            {venture.blocks.map((block) => (
              <div key={block.key} className="lb-fam">
                <h3>{block.title}</h3>
                {block.items.map((item) => (
                  <div key={item.itemId} style={{ display: "grid", gap: 4 }}>
                    <p className="lb-body" style={{ fontSize: 15, fontWeight: 600 }}>{item.prompt}</p>
                    <ul className="lb-list">
                      {item.answers.map((answer) => (
                        <li key={answer.name}>
                          <span className="lb-row">
                            <b>{answer.name}</b>
                          </span>
                          <small>{answer.text}</small>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </>
        )}
        <p className={example ? "hidden" : "no-print"}>
          <Link href={ventureHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
            {r("Zum Vorhaben-Vergleich", "To the venture comparison")} →
          </Link>
        </p>
      </section>

      {/* 6 VEREINBARUNGEN */}
      <section className="lb-page lb-i" id="s6">
        <p className="lb-kick">{r("Kapitel 8", "Chapter 8")}</p>
        <h2>{r("Was ihr schon vereinbart habt", "What you have already agreed")}</h2>
        <p className="lb-lead">
          {r(
            "Nur Vereinbarungen aus Founder Setup, die alle aktuellen Mitglieder bestätigt haben. Alles andere ist noch nicht vereinbart – auch dort, wo ihr ähnlich antwortet.",
            "Only agreements from Founder Setup that all current members have confirmed. Everything else is not yet agreed – even where your answers are similar.",
          )}
        </p>
        {team.setup.length > 0 ? (
          <ul className="lb-list">
            {team.setup.map((s) => (
              <li key={s.item_key}>
                <span className="lb-row">
                  <b>{(setupCopy.setup.items as Record<string, { title: string }>)[s.item_key]?.title ?? s.item_key}</b>
                  <span>{(setupCopy.setup.outcomes as Record<string, string>)[s.resolution_status] ?? s.resolution_status}</span>
                </span>
                {s.note ? <small><UserText text={s.note} /></small> : null}
                <small>{r("Bestätigt am", "Confirmed on")} {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(s.confirmed_at))}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="lb-body">{r("Es gibt noch keine Vereinbarungen, die alle aktuellen Mitglieder bestätigt haben.", "There are no agreements yet that all current members have confirmed.")}</p>
        )}
      </section>

      {/* 7 NAECHSTE SCHRITTE */}
      <section className="lb-page lb-f" id="s7">
        <p className="lb-kick">{r("Kapitel 9", "Chapter 9")}</p>
        <h2>{r("Nächste Schritte", "Next steps")}</h2>
        <ul className="lb-qs">
          <li>{r("Lest zuerst die Bereiche mit „entgegengesetzt“ und sprecht darüber, bevor ihr etwas festlegt.", "Read the areas marked “opposite” first and talk about them before you decide anything.")}</li>
          <li>{r("Haltet im Founder Setup fest, welche Absprache ihr ausprobiert und wann ihr sie gemeinsam überprüft.", "Record in Founder Setup which agreement you will try and when you will review it together.")}</li>
          <li>{r("Klärt, wer welche Komponente verantworten will, und was ihr einkaufen oder ausbilden wollt.", "Clarify who wants to take responsibility for which component, and what you want to buy in or train for.")}</li>
        </ul>
        <p className={example ? "hidden" : "no-print"}>
          <Link href={`/teams/${encodeURIComponent(team.team_id)}/setup`} className="inline-flex min-h-11 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-[15px] font-semibold text-white hover:opacity-90">
            {r("Founder Setup öffnen", "Open Founder Setup")}
          </Link>{" "}
          <Link href={reportHref} className="ml-2 text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
            {r("Zum Teambericht", "To the team report")}
          </Link>{" "}
          <Link href={`/teams/${encodeURIComponent(team.team_id)}/klaeren`} className="ml-2 text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
            {r("Vor dem Gründen klären", "Clarify before you found")}
          </Link>
        </p>
        <p className="lb-muted">{r("Dieser Bericht beschreibt eure Selbstauskünfte. Er bewertet weder Personen noch das Team.", "This report describes your self-reports. It does not rate people or the team.")}</p>
      </section>
    </div>
    </div>
  );
}
