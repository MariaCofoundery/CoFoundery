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
import { TRY_NOTE } from "@/features/reporting/workstyle/reportCopyV5";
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
  audience = "team",
  show = {},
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
  /**
   * Begleitung im Team-Arbeitsplatz (02.12.2026): derselbe Bericht, nur lesen, ohne Wege ins Team (Founder Setup, Freigaben, Teamseiten).
   * Die Texte bleiben in der Ihr-Form, ein Hinweis in Kapitel 1 sagt das.
   */
  audience?: "team" | "staff";
  /** Welche Kapitel erscheinen (Begleitung: nur, was auf der Liste des Programms steht). Ohne Angabe: alle. */
  show?: Partial<Record<"components" | "strengths" | "values" | "venture" | "setup", boolean>>;
}) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  if (!validProductTeam(input)) {
    return <p>{r("Die geteilten Arbeitsprofile sind noch nicht gemeinsam auswertbar.", "The shared work style profiles cannot be summarized together yet.")}</p>;
  }
  const team = { ...input, people: distinctNames(firstNames(input.people)) };
  const members = team.people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
  const areas = workstyleAreas(locale);
  // Begleitung (03.12.2026): Beschreibungen in der dritten Person, Fragen bleiben Ihr-Form.
  const findings = areas.map((area) => ({ area, finding: teamAreaFinding(members, area.key, locale, audience) }));
  const hasOpposite = findings.some(({ finding }) => finding.kind === "opposite");
  const lead = teamLead(findings.map(({ finding }) => finding), locale, { short: hasOpposite, size: members.length, audience });
  const states = STATE[locale === "en" ? "en" : "de"];
  // "Geteilt haben Nora, Carla und du." - die eigene Person zuletzt, ohne "von: dir".
  const sharedBy = (sharers: { isViewer?: boolean; name: string }[]) => {
    const others = sharers.filter((p) => !p.isViewer).map((p) => p.name);
    const self = sharers.some((p) => p.isViewer);
    const more = r(` Mehr in Kapitel ${num("s4s")}.`, ` More in chapter ${num("s4s")}.`);
    // Fuer die Begleitung: nicht "geteilt" (das meint das Team), sondern von wem es etwas zu sehen gibt.
    if (staff) return r(`Angaben gibt es von ${list(others)}.`, `There are entries from ${list(others)}.`) + more;
    if (!others.length) return r("Geteilt hast bisher nur du.", "So far only you have shared.") + more;
    return r(`Geteilt ${others.length === 1 && !self ? "hat" : "haben"} ${list([...others, ...(self ? ["du"] : [])])}.`, `Shared by ${list([...others, ...(self ? ["you"] : [])])}.`) + more;
  };
  const names = new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(team.people.map((p) => p.name));
  const setupCopy = locale === "en" ? setupEn : setupDe;
  const teamName = team.team_name?.trim() || r("Euer Team", "Your team");
  const areaLabel = (id: string) => ((locale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>)[id] ?? id;


  const staff = audience === "staff";
  const sees = (chapter: keyof typeof show) => show[chapter] !== false;
  // Keine Wege ins Team: im Beispiel (erfundene Personen) und fuer die Begleitung (nur lesen).
  const noLinks = example || staff;
  const allChapters: [string, string, boolean][] = [
    ["s1", r("Was in diesem Bericht steht", "What this report covers"), true],
    ["s2", r("Auf einen Blick", "At a glance"), true],
    ["s3", staff ? r("Arbeitsweise: sechs Bereiche, je eine Seite", "Work styles: six areas, one page each") : r("Eure Arbeitsweise: sechs Bereiche, je eine Seite", "Your work styles: six areas, one page each"), true],
    ["s4", staff ? r("Das Team als Komponenten", "The team as components") : r("Euer Team als Komponenten", "Your team as components"), sees("components")],
    ["s4s", staff ? r("Stärken und Antrieb", "Strengths and drive") : r("Eure Stärken und euer Antrieb", "Your strengths and drive"), sees("strengths")],
    ["s4v", staff ? r("Werte", "Values") : r("Eure Werte", "Your values"), sees("values")],
    ["s5", staff ? r("Vorhaben", "Venture") : r("Euer Vorhaben", "Your venture"), sees("venture")],
    ["s6", staff ? r("Was das Team schon vereinbart hat", "What the team has already agreed") : r("Was ihr schon vereinbart habt", "What you have already agreed"), sees("setup")],
    ["s7", staff ? r("Fürs Gespräch mit dem Team", "For your conversation with the team") : r("Nächste Schritte", "Next steps"), true],
  ];
  const chapters: [string, string][] = allChapters.filter(([, , visible]) => visible).map(([id, title]) => [id, title]);
  // Kapitelnummern folgen den sichtbaren Kapiteln; die Begleitung sieht nicht immer alle.
  const num = (id: string) => chapters.findIndex(([chapter]) => chapter === id) + 1;
  const title = (id: string) => chapters.find(([chapter]) => chapter === id)?.[1] ?? "";
  const kick = (id: string, forTeam = false) => `${r("Kapitel", "Chapter")} ${num(id)}${forTeam && !staff ? r(" · für euer Team", " · for your team") : ""}`;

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
          {example ? r("Zurück zu Align", "Back to Align") : staff ? r("Zur Kurzfassung", "To the summary") : r("Zurück zum Teambericht", "Back to the team report")}
        </Link>
        <PrintReportButton label={r("Als PDF speichern", "Save as PDF")} eventName={null} module="base" />
      </div>

      {/* DECKBLATT */}
      <section className="lb-page lb-cover" aria-label={r("Deckblatt", "Cover")}>
        <p className="lb-kick">{staff ? r("Zusammenspiel des Teams · ausführlicher Bericht", "How the team works together · full report") : r("Euer Zusammenspiel · ausführlicher Bericht", "How you work together · full report")}</p>
        <div style={{ display: "grid", gap: 18 }}>
          <h1>
            {staff
              ? r("Wie das Team arbeitet, wo es sich ähnlich ist und worüber es sprechen sollte", "How the team works, where it is alike and what it should talk about")
              : r("Wie ihr arbeitet, wo ihr ähnlich seid und worüber ihr sprechen solltet", "How you work, where you are alike and what to talk about")}
          </h1>
          <p>
            {staff
              ? r(
                  "Derselbe Bericht, den das Team liest, für deine Begleitung: aus den eigenen Antworten des Teams, zum Vorbereiten eines Gesprächs.",
                  "The same report the team reads, for your support work: from the team's own answers, to prepare a conversation.",
                )
              : r(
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
          {staff ? r(
            "Das ist kein Test mit richtig oder falsch und keine Aussage darüber, wie gut die Personen zusammenpassen. Der Bericht stellt ihre Selbstauskünfte nebeneinander und zeigt, wo sie ähnlich arbeiten und wo es sich lohnt, vorher zu sprechen.",
            "This is not a test with right or wrong answers, and it says nothing about how well the people fit together. The report puts their self-reports side by side and shows where they work alike and where it is worth talking first.",
          ) : r(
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
            <b>{staff ? r("Was du hier siehst", "What you see here") : r("Was ihr hier seht", "What you see here")}</b>
            {staff ? r("Die Antworten der Einzelnen auf 29 kurze Situationen, je Bereich als Linie mit einem Punkt pro Situation. Die Wörter „ähnlich“, „etwas verschieden“ und „entgegengesetzt“ beschreiben nur, wie nah die Linien beieinander liegen.", "Each person's answers to 29 short situations, one line per area with a dot per situation. The words “similar”, “a bit different” and “opposite” only describe how close the lines are.") : r("Eure Antworten auf 29 kurze Situationen, je Bereich als Linie mit einem Punkt pro Situation. Die Wörter „ähnlich“, „etwas verschieden“ und „entgegengesetzt“ beschreiben nur, wie nah die Linien beieinander liegen.", "Your answers to 29 short situations, one line per area with a dot per situation. The words “similar”, “a bit different” and “opposite” only describe how close the lines are.")}
          </div>
          <div className="lb-callout">
            <b>{staff ? r("Was du hier nicht siehst", "What you won’t find here") : r("Was ihr hier nicht seht", "What you won’t find here")}</b>
            {r("Keine Punktzahl, kein Typ, keine Rangfolge. Eine Absprache gilt erst, wenn alle sie im Founder Setup bestätigt haben.", "No score, no type, no ranking. An agreement only counts once everyone has confirmed it in Founder Setup.")}
          </div>
        </div>
        <p className="lb-muted">
          {staff
            ? r("Selbstauskunft heißt: Es zeigt, wie sie sich einschätzen, nicht, wie sie sich tatsächlich verhalten.", "Self-report means: it shows how they see themselves, not how they actually behave.")
            : r("Selbstauskunft heißt: Es zeigt, wie ihr euch einschätzt, nicht, wie ihr euch tatsächlich verhaltet.", "Self-report means: it shows how you see yourselves, not how you actually behave.")}
        </p>
        {staff ? (
          <div className="lb-callout" data-staff-frame>
            <b>{r("Für deine Begleitung", "For your support work")}</b>
            {r(
              "Die Beschreibungen sprechen über das Team. Die Fragen sind so formuliert, dass du sie dem Team direkt stellen kannst. Du siehst nur die Kapitel, die alle im Team für das Programm freigegeben haben. Der Bericht beschreibt Selbstauskünfte und ist keine Grundlage, um ein Team zu bewerten oder auszuwählen.",
              "The descriptions talk about the team. The questions are worded so you can put them to the team directly. You only see the chapters everyone in the team has shared with the programme. The report describes self-reports and is no basis for rating or selecting a team.",
            )}
          </div>
        ) : null}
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
          {sees("components") ? (
          <div className="lb-callout">
            <b>{r("Fähigkeiten & Verantwortung", "Skills & responsibility")}</b>
            {openAreas.length > 0
              ? r(`Hier ist Verantwortung noch zu klären${typeFilter.length > 0 ? " (für die gewählte Art)" : ""}: ${list(openAreas.map((id) => areaLabel(id)))}.`, `Responsibility is still to be clarified here${typeFilter.length > 0 ? " (for the selected type)" : ""}: ${list(openAreas.map((id) => areaLabel(id)))}.`)
              : r("In den Bereichen mit Angaben ist keine Verantwortung offen.", "No responsibility is open in the areas with entries.")}
          </div>
          ) : null}
          {sees("venture") ? (
          <div className="lb-callout">
            <b>{r("Vorhaben", "Venture")}</b>
            {venture.status === "ready"
              ? venture.blocks.length > 0
                ? r(`Hier lohnt ein Gespräch: ${list(venture.blocks.map((block) => block.title))}.`, `Worth a conversation: ${list(venture.blocks.map((block) => block.title))}.`)
                : r("Nichts, das ihr unbedingt vorher klären müsstet.", "Nothing you absolutely have to clarify first.")
              : r("Der Vergleich erscheint, sobald alle abgegeben und geteilt haben.", "The comparison appears once everyone has submitted and shared.")}
          </div>
          ) : null}
          {sees("strengths") ? (
          <div className="lb-callout">
            <b>{r("Stärken und Antrieb", "Strengths and drive")}</b>
            {strengthPeople.length > 0
              ? sharedBy(strengthPeople)
              : staff
                ? r("Bisher gibt es dazu nichts, das du sehen kannst.", "Nothing here yet that you can see.")
                : r("Bisher hat niemand Stärken und Antrieb mit dem Team geteilt.", "Nobody has shared strengths and drive with the team yet.")}
          </div>
          ) : null}
          {sees("values") ? (
          <div className="lb-callout">
            <b>{r("Werte", "Values")}</b>
            {values && values.people.length > 0
              ? values.shared.length > 0
                ? staff ? r(`Mehrere im Team nennen: ${list(values.shared)}.`, `Several in the team name: ${list(values.shared)}.`) : r(`Mehrere von euch nennen: ${list(values.shared)}.`, `Several of you name: ${list(values.shared)}.`)
                : r("Jede Person nennt eigene Begriffe.", "Each person names their own words.")
              : staff
                ? r("Bisher gibt es dazu nichts, das du sehen kannst.", "Nothing here yet that you can see.")
                : r("Bisher hat niemand Werte mit dem Team geteilt.", "Nobody has shared values with the team yet.")}
          </div>
          ) : null}
          {sees("setup") ? (
          <div className="lb-callout">
            <b>{r("Vereinbarungen", "Agreements")}</b>
            {team.setup.length > 0
              ? r(`${team.setup.length} ${team.setup.length === 1 ? "Thema ist" : "Themen sind"} von allen bestätigt.`, `${team.setup.length} ${team.setup.length === 1 ? "topic is" : "topics are"} confirmed by everyone.`)
              : r("Noch nichts ist von allen bestätigt.", "Nothing is confirmed by everyone yet.")}
          </div>
          ) : null}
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
                <h3>{staff ? r("Frage ans Team", "Question for the team") : r("Zum gemeinsamen Gespräch", "For your conversation")}</h3>
                <ul className="lb-qs">
                  <li>{finding.question}</li>
                </ul>
              </>
            ) : null}
            {/* Vorschlag zum Ausprobieren (bei Gegensatz) und Hinweis (bei etwas verschieden), 03.12.2026. */}
            {finding.proposal ? (
              <div className="lb-callout" data-proposal>
                <b>{staff ? r("Vorschlag fürs Team", "Suggestion for the team") : r("Vorschlag zum Ausprobieren", "Something to try")}</b>
                {finding.proposal}
                <span style={{ display: "block", marginTop: 6, color: "var(--lb-mut)" }}>{locale === "en" ? TRY_NOTE.en : TRY_NOTE.de}</span>
              </div>
            ) : null}
            {finding.hint ? (
              <div className="lb-callout" data-nuance-hint>
                <b>{staff ? r("Worauf das Team achten kann", "What the team can watch for") : r("Worauf ihr achten könnt", "What to watch for")}</b>
                {finding.hint}
              </div>
            ) : null}
            {finding.kind !== "insufficient" && !noLinks ? (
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
      {sees("components") ? (
      <section className="lb-page lb-e lbt-wide" id="s4">
        <p className="lb-kick">{kick("s4", true)}</p>
        <h2>{title("s4")}</h2>
        <ComponentTable audience={audience} hours={venture.status === "ready" ? venture.hours ?? venture.blocks.flatMap((b) => b.items).find((i) => i.itemId === "C01")?.answers ?? null : null} locale={locale} people={team.people} areas={team.taxonomy.areas} startupType={startupType} typeHref={typeHref} example={example} />
      </section>
      ) : null}

      {/* 5 STAERKEN (eigene Freigabe) */}
      {sees("strengths") ? (
      <section className="lb-page lb-a" id="s4s">
        <p className="lb-kick">{kick("s4s", true)}</p>
        <h2>{title("s4s")}</h2>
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
            {staff
              ? r("Hier erscheinen Stärken und Antrieb, sobald Mitglieder sie für das Programm freigeben. Jede Person entscheidet das für sich.", "Strengths and drive appear here as soon as members share them with the programme. Each person decides that for themselves.")
              : r(
                  "Hier erscheinen Stärken und Antrieb, sobald Mitglieder sie für das Team freigeben. Jede Person entscheidet das für sich.",
                  "Strengths and drive appear here as soon as members share them with the team. Each person decides that for themselves.",
                )}
          </p>
        )}
        <div className="lb-callout">
          <b>{staff ? r("So liest du das", "How to read this") : r("So lest ihr das", "How to read this")}</b>
          {staff ? r(
            "Wo ergänzen sie sich, wo steht dieselbe Stärke mehrfach da, und was kommt gar nicht vor? Das Fehlen einer Angabe heißt nicht, dass es im Team fehlt: Wer nichts freigegeben hat, ist hier nicht zu sehen. Aus der Forschung wissen wir: Es kommt weniger auf die perfekte Mischung an als darauf, dass ein Team sein Wissen zusammenbringt.",
            "Where do they complement each other, which strength appears several times, and what does not appear at all? Something not showing up does not mean the team lacks it: whoever shared nothing is not visible here. Research suggests the perfect mix matters less than how well a team pools what it knows.",
          ) : r(
            "Fragt euch: Wo ergänzt ihr euch, wo steht dieselbe Stärke mehrfach da, und was kommt gar nicht vor? Das Fehlen einer Angabe heißt nicht, dass es im Team fehlt: Wer nichts freigegeben hat, ist hier nicht zu sehen. Aus der Forschung wissen wir: Es kommt weniger auf die perfekte Mischung an als darauf, dass ihr euer Wissen zusammenbringt.",
            "Ask yourselves: where do you complement each other, which strength appears several times, and what does not appear at all? Something not showing up does not mean the team lacks it: whoever shared nothing is not visible here. Research suggests the perfect mix matters less than how well you pool what you know.",
          )}
        </div>
        <p className={noLinks ? "hidden" : "no-print"}>
          {strengthsHref ? (
            <Link href={strengthsHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
              {strengths?.ownShared ? r("Stärken und Antrieb im Team ansehen →", "See strengths and drive in the team →") : r("Deine Stärken und deinen Antrieb für das Team freigeben →", "Share your strengths and drive with the team →")}
            </Link>
          ) : null}
        </p>
        <div className="lb-foot"><span>{title("s4s")}</span></div>
      </section>
      ) : null}

      {/* 6 WERTE (Durchsicht 30.11.2026): Grundlage fuer Gespraech und Founder Setup wie die anderen Kapitel. Nur wer mit diesem Team geteilt hat;
          die Plaetze sind die eigene Reihenfolge jeder Person und werden nie verglichen. Fragen nach denselben Regeln wie /teams/[id]/werte. */}
      {sees("values") ? (
      <section className="lb-page lb-i" id="s4v">
        <p className="lb-kick">{kick("s4v", true)}</p>
        <h2>{title("s4v")}</h2>
        {values && values.people.length > 0 ? (
          <>
            <p className="lb-lead">
              {values.shared.length > 0
                ? staff
                  ? r(`Mehrere im Team nennen: ${list(values.shared)}. Gleiches Wort heißt nicht gleiche Bedeutung, da lohnt sich eine Nachfrage.`, `Several in the team name: ${list(values.shared)}. The same word does not mean the same thing, so it is worth asking.`)
                  : r(`Mehrere von euch nennen: ${list(values.shared)}. Gleiches Wort heißt nicht gleiche Bedeutung, fragt nach.`, `Several of you name: ${list(values.shared)}. The same word does not mean the same thing, so ask each other.`)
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
              <b>{staff ? r("Fragen ans Team", "Questions for the team") : r("Fragen für euer Gespräch", "Questions for your conversation")}</b>
              <ul className="lbv-questions">
                {values.questions.map((question) => <li key={question}>{question}</li>)}
              </ul>
            </div>
          </>
        ) : (
          <p className="lb-body">
            {staff
              ? r("Bisher gibt es hier keine Werte, die du sehen kannst. Jede Person entscheidet selbst, ob sie sie für das Programm freigibt.", "There are no values here yet that you can see. Each person decides whether to share them with the programme.")
              : r("Bisher hat niemand Werte mit diesem Team geteilt. Jede Person entscheidet selbst, ob und wann.", "Nobody has shared values with this team yet. Each person decides whether and when.")}
          </p>
        )}
        <p className={noLinks ? "hidden" : "no-print"}>
          {valuesHref ? (
            <Link href={valuesHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{r("Eure Werte nebeneinander ansehen →", "See your values side by side →")}</Link>
          ) : null}
        </p>
        <div className="lb-foot"><span>{title("s4v")}</span></div>
      </section>
      ) : null}

      {/* 7 VORHABEN */}
      {sees("venture") ? (
      <section className="lb-page lb-r" id="s5">
        <p className="lb-kick">{kick("s5")}</p>
        <h2>{title("s5")}</h2>
        <p className="lb-lead">
          {staff ? r(
            "Getrennt von den Arbeitsweisen: die Wünsche und Erwartungen der Einzelnen an dieses Vorhaben, kein beobachtetes Verhalten und noch keine Vereinbarung.",
            "Separate from the work styles: each person's wishes and expectations for this venture, not observed behaviour and not yet an agreement.",
          ) : r(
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
        <p className={noLinks ? "hidden" : "no-print"}>
          <Link href={ventureHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
            {r("Zum Vorhaben-Vergleich", "To the venture comparison")} →
          </Link>
        </p>
      </section>
      ) : null}

      {/* 6 VEREINBARUNGEN */}
      {sees("setup") ? (
      <section className="lb-page lb-i" id="s6">
        <p className="lb-kick">{kick("s6")}</p>
        <h2>{title("s6")}</h2>
        <p className="lb-lead">
          {staff ? r(
            "Nur Vereinbarungen aus Founder Setup, die alle aktuellen Mitglieder bestätigt haben. Alles andere ist noch nicht vereinbart, auch dort, wo sie ähnlich antworten.",
            "Only agreements from Founder Setup that all current members have confirmed. Everything else is not yet agreed, even where their answers are similar.",
          ) : r(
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
      ) : null}

      {/* 7 NAECHSTE SCHRITTE */}
      <section className="lb-page lb-f" id="s7">
        <p className="lb-kick">{kick("s7")}</p>
        <h2>{title("s7")}</h2>
        {staff ? (
          // Fuer die Begleitung: Anstoesse fuers Gespraech, keine Aufgaben fuer das Team und keine Bewertung.
          <ul className="lb-qs">
            <li>{r("Frag zuerst nach den Bereichen mit „entgegengesetzt“: Wie geht das Team heute damit um, und was hat es schon besprochen?", "Start with the areas marked “opposite”: how does the team handle them today, and what has it already discussed?")}</li>
            {sees("setup") ? <li>{r(`Schau in Kapitel ${num("s6")}, was das Team schon vereinbart hat, und frag, wann es die Absprachen überprüfen will.`, `Look at chapter ${num("s6")} to see what the team has already agreed, and ask when it wants to review those agreements.`)}</li> : null}
            {sees("components") ? <li>{r("Bei offener Verantwortung: Wer im Team will sie übernehmen, oder was kauft das Team dazu?", "Where responsibility is open: who in the team wants to take it on, or what does the team buy in?")}</li> : null}
            <li>{r("Die Fragen zum gemeinsamen Gespräch in Kapitel 3 sind fürs Team geschrieben. Du kannst sie in einem Termin direkt so stellen.", "The questions for the conversation in chapter 3 are written for the team. You can ask them in a session just as they are.")}</li>
          </ul>
        ) : (
        <ul className="lb-qs">
          <li>{r("Lest zuerst die Bereiche mit „entgegengesetzt“ und sprecht darüber, bevor ihr etwas festlegt.", "Read the areas marked “opposite” first and talk about them before you decide anything.")}</li>
          <li>{r("Haltet im Founder Setup fest, welche Absprache ihr ausprobiert und wann ihr sie gemeinsam überprüft.", "Record in Founder Setup which agreement you will try and when you will review it together.")}</li>
          <li>{r("Klärt, wer welche Komponente verantworten will, und was ihr einkaufen oder ausbilden wollt.", "Clarify who wants to take responsibility for which component, and what you want to buy in or train for.")}</li>
        </ul>
        )}
        <p className={noLinks ? "hidden" : "no-print"}>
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
        <p className="lb-muted">
          {staff
            ? r("Dieser Bericht beschreibt die Selbstauskünfte des Teams. Er bewertet weder Personen noch das Team.", "This report describes the team's self-reports. It does not rate people or the team.")
            : r("Dieser Bericht beschreibt eure Selbstauskünfte. Er bewertet weder Personen noch das Team.", "This report describes your self-reports. It does not rate people or the team.")}
        </p>
      </section>
    </div>
    </div>
  );
}
