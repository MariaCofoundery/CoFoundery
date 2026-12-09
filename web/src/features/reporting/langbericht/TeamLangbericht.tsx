import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { WorkstyleScale } from "@/features/profile/WorkstyleScale";
import { StateVenn, WorkstyleGlance } from "@/features/reporting/workstyle/WorkstyleGlance";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import { PrintOpenDetails } from "@/features/reporting/PrintOpenDetails";
import { openResponsibilityList } from "@/features/reporting/workstyle/ComponentMatrix";
import { areasForTypes, startupTypesFromParam } from "@/features/capability/areaAssessments";
import { ComponentTable } from "@/features/reporting/langbericht/ComponentTable";
import { HoursGrid, type HoursGridData } from "@/features/reporting/langbericht/HoursGrid";
import { EC_LB } from "@/features/reporting/langbericht/copy";
import { TeamEcBox, TeamEcChapter } from "@/features/reporting/langbericht/EcLongChapter";
import type { EcTeamData } from "@/features/reporting/emotional/teamData";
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
const capitalize = (text: string) => (text ? text[0].toLocaleUpperCase("de") + text.slice(1) : text);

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
  ecTeam,
}: {
  team: ProductTeam;
  locale: AppLocale;
  asOf: string | null;
  startupType: string | null;
  typeHref: (id: string | null) => string;
  backHref: string;
  reportHref: string;
  /** Aus dem Teamvergleich der Beta (die einzige Fassung seit 12.11.2026); `waiting`, solange nicht alle abgegeben und geteilt haben. */
  venture: { status: "waiting" } | { status: "ready"; hours?: { name: string; text: string }[] | null; hoursGrid?: HoursGridData | null; blocks: { key: string; title: string; items: { itemId: string; kind?: "clarify" | "talk"; prompt: string; answers: { name: string; text: string }[] }[] }[] };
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
  /**
   * Emotionale Kompetenzen (Paket 2, 04.12.2026): was get_ec_team liefert (gegenseitig je Bereich); `null` = nicht lesbar oder noch
   * nichts geteilt, ohne Angabe = kein Kapitel (Beispiel). Die Begleitung bekommt das Kapitel nie, auch wenn es uebergeben wird.
   */
  ecTeam?: EcTeamData | null;
}) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  if (!validProductTeam(input)) {
    return <p>{r("Die geteilten Arbeitsprofile sind noch nicht gemeinsam auswertbar.", "The shared work style profiles cannot be summarized together yet.")}</p>;
  }
  const team = { ...input, people: distinctNames(firstNames(input.people)) };
  // Stärken und Werte kommen mit dem vollen Anzeigenamen; im Bericht stehen dieselben Vornamen wie überall (Paket 4).
  const shortNames = new Map(input.people.map((p, index) => [p.name, team.people[index].name]));
  const short = (name: string) => shortNames.get(name) ?? name;
  const members = team.people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
  // Emotionale Kompetenzen mit denselben Namen wie der Rest des Berichts (Vornamen, eindeutig).
  const teamNameById = new Map(team.people.map((p) => [p.person_id, p.name]));
  const ecData = ecTeam ? { ...ecTeam, people: distinctNames(firstNames(ecTeam.people)).map((p) => ({ ...p, name: teamNameById.get(p.personId) ?? p.name })) } : ecTeam;
  const areas = workstyleAreas(locale);
  // Begleitung (03.12.2026): Beschreibungen in der dritten Person, Fragen bleiben Ihr-Form.
  const findings = areas.map((area) => ({ area, finding: teamAreaFinding(members, area.key, locale, audience) }));
  const hasOpposite = findings.some(({ finding }) => finding.kind === "opposite");
  const lead = teamLead(findings.map(({ finding }) => finding), locale, { short: hasOpposite, size: members.length, audience });
  const states = STATE[locale === "en" ? "en" : "de"];
  // "Geteilt haben Nora, Carla und du." - die eigene Person zuletzt, ohne "von: dir".
  const sharedBy = (sharers: { isViewer?: boolean; name: string }[]) => {
    const others = sharers.filter((p) => !p.isViewer).map((p) => short(p.name));
    const self = sharers.some((p) => p.isViewer);
    const more = r(` Sie stehen in Kapitel ${num("s4s")}.`, ` They are in chapter ${num("s4s")}.`);
    // Fuer die Begleitung: nicht "geteilt" (das meint das Team), sondern von wem es etwas zu sehen gibt.
    if (staff) return r(`Stärken und Antrieb gibt es von ${list(others)}.`, `Strengths and drive are available from ${list(others)}.`) + more;
    if (!others.length) return r("Bisher hast nur du deine Stärken und deinen Antrieb geteilt.", "So far only you have shared your strengths and drive.") + more;
    // Ohne Fuerwort ("ihre/seine"): das Objekt steht vorn, wenn die eigene Person nicht dabei ist.
    if (!self) return r(`Stärken und Antrieb ${others.length === 1 ? "hat" : "haben"} ${list(others)} geteilt.`, `${list(others)} ${others.length === 1 ? "has" : "have"} shared strengths and drive.`) + more;
    return r(`${list([...others, "du"])} habt eure Stärken und euren Antrieb geteilt.`, `${list([...others, "you"])} have shared your strengths and drive.`) + more;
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
    // Paket 3 (04.12.2026): der Titel sagt, worum es geht; der Fachbegriff steht in der Ueberschrift in Klammern.
    ["s4", r("Wer was übernimmt", "Who takes on what"), sees("components")],
    ["s4s", staff ? r("Stärken und Antrieb", "Strengths and drive") : r("Eure Stärken und euer Antrieb", "Your strengths and drive"), sees("strengths")],
    ["s4v", staff ? r("Werte", "Values") : r("Eure Werte", "Your values"), sees("values")],
    ["s4e", EC_LB[locale === "en" ? "en" : "de"].title, !staff && ecTeam !== undefined],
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
  // Hat bisher nur eine Person Werte geteilt, stimmt „Ihr nennt jeweils eigene Werte“ nicht (Paket 4, 04.12.2026).
  const onlyValues = values && values.people.length === 1 ? values.people[0] : null;
  const onlyValuesLine = onlyValues
    ? onlyValues.isViewer
      ? r("Bisher hast nur du deine Werte mit dem Team geteilt.", "So far only you have shared your values with the team.")
      : staff
        ? r(`Bisher gibt es Werte nur von ${short(onlyValues.name)}.`, `So far there are values only from ${short(onlyValues.name)}.`)
        : r(`Bisher hat nur ${short(onlyValues.name)} Werte mit dem Team geteilt.`, `So far only ${short(onlyValues.name)} has shared values with the team.`)
    : null;
  // Wie in Kapitel 5: wer geteilt, aber weder Stärken noch Antrieb festgehalten hat, wird nicht genannt.
  const strengthPeople = (strengths?.people ?? []).filter((person) => person.strengths.length > 0 || person.direction.length > 0);
  const typeFilter = startupTypesFromParam(startupType);
  // Eine Farbe je Person im Vorhaben-Kapitel - im Stundenbild und in den Karten dieselbe (Reihenfolge des Stundenbilds, dann der Antworten).
  const ventureOrder = new Map(
    [...new Set([...(venture.status === "ready" ? venture.hoursGrid?.people.map((person) => person.name) ?? [] : []), ...(venture.status === "ready" ? venture.blocks.flatMap((block) => block.items.flatMap((item) => item.answers.map((answer) => answer.name))) : [])])].map((name, index) => [name, index] as const),
  );
  const opposites = findings.filter(({ finding }) => finding.kind === "opposite").map(({ area }) => area.team);
  const SCALE_LABELS = { depends: r("↔ kommt auf die Situation an", "↔ depends on the situation"), middle: r("in der Mitte", "in the middle"), notEnough: r("noch zu wenige Antworten", "not enough answers yet") };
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
      <PrintOpenDetails selector="#team-langbericht" />
      <div className="lb-bar no-print">
        {/* Fuer die Begleitung steht der Wechsel schon oben im Reiter (Ausfuehrlich | Nur Arbeitsweise): kein zweiter Knopf darunter (09.12.2026). */}
        {staff ? <span /> : (
          <Link href={backHref} className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm text-slate-700">
            {example ? r("Zurück zu Align", "Back to Align") : r("Zurück zum Teambericht", "Back to the team report")}
          </Link>
        )}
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
                  "Geschrieben aus euren eigenen Antworten: wie ihr arbeitet, wo ihr euch ähnlich seid und worüber ihr sprechen solltet. Zum gemeinsamen Lesen und als Grundlage fürs Founder Setup.",
                  "Written from your own answers: how you work, where you are alike and what you should talk about. To read together and as a basis for your Founder Setup.",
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
            "Hier stehen die Antworten des Teams nebeneinander: wo es ähnlich arbeitet, wo es verschieden ist und worüber es reden sollte, bevor es im Alltag knirscht.",
            "Here the team's answers sit side by side: where it works alike, where it differs and what it should talk about before things start to grate in everyday work.",
          ) : r(
            "Hier stehen eure Antworten nebeneinander: wo ihr ähnlich arbeitet, wo ihr verschieden seid und worüber ihr reden solltet, bevor es im Alltag knirscht.",
            "Here your answers sit side by side: where you work alike, where you differ and what you should talk about before things start to grate in everyday work.",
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
            <b>{staff ? r("So liest du ihn", "How to read it") : r("So lest ihr ihn", "How to read it")}</b>
            {staff
              ? r("Je Bereich zeigt eine Linie, wo jede Person zwischen zwei Polen steht. „Ähnlich“, „etwas verschieden“ und „entgegengesetzt“ sagen nur, wie weit die Personen auseinanderliegen, nicht, ob das gut oder schlecht ist.", "For each area, a line shows where each person sits between two poles. “Similar”, “a bit different” and “opposite” only say how far apart the people are, not whether that is good or bad.")
              : r("Je Bereich zeigt eine Linie, wo jede Person zwischen zwei Polen steht. „Ähnlich“, „etwas verschieden“ und „entgegengesetzt“ sagen nur, wie weit ihr auseinanderliegt, nicht, ob das gut oder schlecht ist.", "For each area, a line shows where each of you sits between two poles. “Similar”, “a bit different” and “opposite” only say how far apart you are, not whether that is good or bad.")}
          </div>
          <div className="lb-callout">
            <b>{r("Was er nicht ist", "What it is not")}</b>
            {staff
              ? r("Kein Test, keine Note und keine Aussage darüber, ob das Team zusammenpasst. Er zeigt, wie sich die Personen selbst sehen. Vereinbart ist erst, was das Team im Founder Setup gemeinsam bestätigt hat.", "Not a test, no grade and no statement about whether the team fits together. It shows how the people see themselves. Only what the team has confirmed together in Founder Setup is agreed.")
              : r("Kein Test, keine Note und keine Aussage darüber, ob ihr zusammenpasst. Er zeigt, wie ihr euch selbst seht. Und vereinbart ist erst, was ihr im Founder Setup gemeinsam bestätigt habt.", "Not a test, no grade and no statement about whether you fit together. It shows how you see yourselves. And only what you have confirmed together in Founder Setup is agreed.")}
          </div>
        </div>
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
        {/* Seit 09.12.2026 (Skizze https://claude.ai/artifact/SsBHMBCNXygtDxjfBVkyok): zuerst je Teil eine Aussage als Karte, dann die sechs Bereiche
            als Kacheln mit den Punkten je Person (dieselben wie in „Je Thema“), die Saetze je Bereich zum Aufklappen (im Druck offen). */}
        <div className="lb-claims">
          <div className="lb-callout lb-claim lb-claim-v" data-claim="together">
            <b>{r("Zusammenspiel", "Working together")}</b>
            {opposites.length > 0
              ? staff
                ? r(`In entgegengesetzte Richtungen zieht das Team bei ${list(opposites)}.`, `The team pulls in opposite directions on ${list(opposites)}.`)
                : r(`In entgegengesetzte Richtungen zieht ihr bei ${list(opposites)}.`, `You pull in opposite directions on ${list(opposites)}.`)
              : staff
                ? r("In keinem Bereich zieht das Team in entgegengesetzte Richtungen.", "In no area does the team pull in opposite directions.")
                : r("In keinem Bereich zieht ihr in entgegengesetzte Richtungen.", "In no area do you pull in opposite directions.")}
          </div>
          {sees("components") ? (
          <div className="lb-callout lb-claim lb-claim-e">
            <b>{r("Fähigkeiten & Verantwortung", "Skills & responsibility")}</b>
            {openAreas.length > 0
              ? r(`Für ${list(openAreas.map((id) => areaLabel(id)))} möchte bisher noch niemand die Verantwortung übernehmen${typeFilter.length > 0 ? " (für die gewählte Art)" : ""}.`, `So far nobody wants to take responsibility for ${list(openAreas.map((id) => areaLabel(id)))}${typeFilter.length > 0 ? " (for the selected type)" : ""}.`)
              : staff
                ? r("Für jeden Bereich, zu dem das Team etwas angegeben hat, will jemand die Verantwortung übernehmen.", "For every area the team has entered, someone wants to take responsibility.")
                : r("Für jeden Bereich, zu dem ihr etwas angegeben habt, will jemand die Verantwortung übernehmen.", "For every area you have entered, someone wants to take responsibility.")}
          </div>
          ) : null}
          {sees("venture") ? (
          <div className="lb-callout lb-claim lb-claim-r">
            <b>{r("Vorhaben", "Venture")}</b>
            {venture.status === "ready"
              ? venture.blocks.length > 0
                ? staff
                  ? r(`Beim Vorhaben lohnt ein Gespräch über ${list(venture.blocks.map((block) => block.title))}.`, `On the venture, a conversation about ${list(venture.blocks.map((block) => block.title))} is worthwhile.`)
                  : r(`Bei eurem Vorhaben lohnt ein Gespräch über ${list(venture.blocks.map((block) => block.title))}.`, `On your venture, a conversation about ${list(venture.blocks.map((block) => block.title))} is worthwhile.`)
                : staff
                  ? r("Beim Vorhaben gibt es nichts, das das Team unbedingt vorher klären müsste.", "On the venture there is nothing the team absolutely has to clarify first.")
                  : r("Bei eurem Vorhaben gibt es nichts, das ihr unbedingt vorher klären müsstet.", "On your venture there is nothing you absolutely have to clarify first.")
              : staff
                ? r("Das Vorhaben vergleicht der Bericht, sobald alle ihre Sicht abgegeben und geteilt haben.", "The report compares the venture once everyone has submitted and shared their view.")
                : r("Euer Vorhaben vergleicht der Bericht, sobald alle ihre Sicht abgegeben und geteilt haben.", "The report compares your venture once everyone has submitted and shared their view.")}
          </div>
          ) : null}
          {sees("strengths") ? (
          <div className="lb-callout lb-claim lb-claim-a">
            <b>{r("Stärken und Antrieb", "Strengths and drive")}</b>
            {strengthPeople.length > 0
              ? sharedBy(strengthPeople)
              : staff
                ? r("Bisher gibt es dazu nichts, das du sehen kannst.", "Nothing here yet that you can see.")
                : r("Bisher hat niemand Stärken und Antrieb mit dem Team geteilt.", "Nobody has shared strengths and drive with the team yet.")}
          </div>
          ) : null}
          {sees("values") ? (
          <div className="lb-callout lb-claim lb-claim-i">
            <b>{r("Werte", "Values")}</b>
            {values && values.people.length > 0
              ? onlyValuesLine
                ? onlyValuesLine
                : values.shared.length > 0
                ? staff ? r(`${list(values.shared)} nennen mehrere im Team.`, `Several in the team name ${list(values.shared)}.`) : r(`${list(values.shared)} nennen mehrere von euch.`, `Several of you name ${list(values.shared)}.`)
                : staff ? r("Die Personen nennen jeweils eigene Werte, bisher keinen doppelt.", "Each person names their own values, none twice so far.") : r("Ihr nennt jeweils eigene Werte, bisher keinen doppelt.", "You each name your own values, none twice so far.")
              : staff
                ? r("Bisher gibt es dazu nichts, das du sehen kannst.", "Nothing here yet that you can see.")
                : r("Bisher hat niemand Werte mit dem Team geteilt.", "Nobody has shared values with the team yet.")}
          </div>
          ) : null}
          {!staff && ecTeam !== undefined ? <TeamEcBox locale={locale} data={ecData ?? null} chapterNumber={num("s4e")} /> : null}
          {sees("setup") ? (
          <div className="lb-callout lb-claim lb-claim-s">
            <b>{r("Vereinbarungen", "Agreements")}</b>
            {team.setup.length > 0
              ? staff
                ? r(`Im Founder Setup hat das Team ${team.setup.length === 1 ? "ein Thema" : `${team.setup.length} Themen`} gemeinsam bestätigt.`, `In Founder Setup the team has confirmed ${team.setup.length === 1 ? "one topic" : `${team.setup.length} topics`} together.`)
                : r(`Im Founder Setup habt ihr ${team.setup.length === 1 ? "ein Thema" : `${team.setup.length} Themen`} gemeinsam bestätigt.`, `In Founder Setup you have confirmed ${team.setup.length === 1 ? "one topic" : `${team.setup.length} topics`} together.`)
              : staff
                ? r("Im Founder Setup hat das Team noch nichts gemeinsam bestätigt.", "In Founder Setup the team has not confirmed anything together yet.")
                : r("Im Founder Setup habt ihr noch nichts gemeinsam bestätigt.", "In Founder Setup you have not confirmed anything together yet.")}
          </div>
          ) : null}
        </div>
        <WorkstyleGlance
          locale={locale}
          people={team.people.map((person) => ({ id: person.person_id, name: person.name, profile: person.workstyle }))}
          title={r("Die sechs Bereiche", "The six areas")}
          hideTitle
          headingId="lbt-glance-title"
          columns={3}
          sentences={Object.fromEntries(findings.map(({ area }) => [area.key, ""]))}
          states={Object.fromEntries(
            findings
              .filter(({ finding }) => finding.kind !== "insufficient")
              .map(({ area, finding }) => [area.key, { label: states[finding.kind], tone: finding.kind as "similar" | "nuance" | "opposite" }]),
          )}
        />
        <details className="lb-more lb-glance-box" data-lbt-glance>
          <summary>{r("Die sechs Bereiche in Sätzen", "The six areas in sentences")}</summary>
          {[
            { key: "differ", title: staff ? r("Hier ist das Team verschieden", "Where the team differs") : r("Hier seid ihr verschieden", "Where you differ"), items: findings.filter(({ finding }) => finding.kind === "opposite") },
            { key: "close", title: staff ? r("Hier liegt das Team nah beieinander", "Where the team is close") : r("Hier liegt ihr nah beieinander", "Where you are close"), items: findings.filter(({ finding }) => finding.kind !== "opposite") },
          ]
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <div key={group.key} data-lbt-glance-group={group.key}>
                <p className="lb-glance-group">{group.title}</p>
                <ul className="lb-glance">
                  {group.items.map(({ area, finding }) => (
                    <li key={area.key} data-area={area.key}>
                      <b>{area.team}:</b> {finding.summary}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </details>
      </section>

      {/* 3 SECHS BEREICHE */}
      <div id="s3" />
      {findings.map(({ area, finding }, index) => {
        const setupHref = workstyleSetupHref(team.team_id, area.key);
        return (
          <section className="lb-page" key={area.key} aria-labelledby={`lbt-area-${area.key}`}>
            <p className="lb-kick">{r(`Kapitel 3 · Bereich ${index + 1} von ${findings.length}`, `Chapter 3 · Area ${index + 1} of ${findings.length}`)}</p>
            <h2 id={`lbt-area-${area.key}`}>{area.team}</h2>
            {/* Seit 09.12.2026 (Skizze https://claude.ai/artifact/SsBHMBCNXygtDxjfBVkyok): oben die Aussage und die Frage, daneben die Linien;
                darunter „Im Alltag“ und der Vorschlag nebeneinander; die Situationen zum Aufklappen (im Druck offen). */}
            <div className="lbt-top">
              <div className="lbt-say">
                <span className={`lbt-badge lbt-badge-${finding.kind}`}>
                  {finding.kind !== "insufficient" ? <StateVenn tone={finding.kind} /> : null}
                  {states[finding.kind]}
                </span>
                <p className="lbt-sum">{finding.summary}</p>
                {finding.question ? (
                  <div className="lbt-q">
                    <b>{staff ? r("Frage ans Team", "Question for the team") : r("Zum gemeinsamen Gespräch", "For your conversation")}</b>
                    <p>{finding.question}</p>
                  </div>
                ) : null}
              </div>
              <div className="lb-scale" role="group" aria-label={r("Die Linien aller Personen", "Everyone's lines")}>
                {team.people.map((person, personIndex) => (
                  <div key={person.person_id} className="lbt-person">
                    <b className="lbt-name">{person.name}</b>
                    <WorkstyleScale
                      profile={person.workstyle}
                      areaKey={area.key}
                      locale={locale}
                      showName={false}
                      showPoles={personIndex === team.people.length - 1}
                      labels={SCALE_LABELS}
                    />
                  </div>
                ))}
              </div>
            </div>
            {finding.hypothesis || finding.proposal || finding.hint ? (
              <div className="lb-two">
                {finding.hypothesis ? (
                  <div className="lb-callout lbt-day">
                    <b>{r("Im Alltag", "In everyday work")}</b>
                    {finding.hypothesis}
                  </div>
                ) : null}
                {/* Vorschlag zum Ausprobieren (bei Gegensatz) und Hinweis (bei etwas verschieden), 03.12.2026. */}
                {finding.proposal ? (
                  <div className="lb-callout" data-proposal>
                    <b>{staff ? r("Vorschlag fürs Team", "Suggestion for the team") : r("Vorschlag zum Ausprobieren", "Something to try")}</b>
                    {finding.proposal}
                    <span style={{ display: "block", marginTop: 6, color: "var(--lb-mut)" }}>{locale === "en" ? TRY_NOTE.en : TRY_NOTE.de}</span>
                  </div>
                ) : finding.hint ? (
                  <div className="lb-callout" data-nuance-hint>
                    <b>{staff ? r("Worauf das Team achten kann", "What the team can watch for") : r("Worauf ihr achten könnt", "What to watch for")}</b>
                    {finding.hint}
                  </div>
                ) : null}
              </div>
            ) : null}
            {finding.situations.length > 0 ? (
              <details className="lb-more">
                <summary>{r("Die Situationen dahinter", "The situations behind it")}</summary>
                {/* Paket 5 (04.12.2026): Situation fett, darunter eine Zeile je Antwort - statt Namen, Doppelpunkten und Strichpunkten in einer Kette. */}
                {finding.situations.map((situation) => (
                  <div key={situation.item} className="lb-sit">
                    <b>{capitalize(situation.label)}</b>
                    <ul>
                      {situation.groups.map((group) => (
                        <li key={group.names.join()}>
                          {list(group.names)}: {group.answers.join(", ")}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </details>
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
        <h2>{title("s4")} <span className="lb-ec-sub">({r("Komponenten", "Components")})</span></h2>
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
            "Stärken und Antrieb in den eigenen Worten jeder Person: Stärken aus erzählten Situationen, Antrieb als das, was jemanden bewegt.",
            "Strengths and drive in each person's own words: strengths from situations they described, drive as what moves someone.",
          )}
        </p>
        {strengths && strengths.people.some((person) => person.strengths.length > 0 || person.direction.length > 0) ? (
          <div className="lbs-grid">
            {strengths.people
              .filter((person) => person.strengths.length > 0 || person.direction.length > 0)
              .map((person) => (
                <div key={person.personId} className="lbs-card">
                  <h3>
                    {short(person.name)}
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
          <b>{r("Zum Gespräch", "For your conversation")}</b>
          {staff ? r(
            "Wo ergänzen sie sich, wo steht dieselbe Stärke mehrfach, und was kommt gar nicht vor? Wer nichts geteilt hat, ist hier nicht zu sehen. Es kommt weniger auf die perfekte Mischung an als darauf, dass ein Team sein Wissen zusammenbringt.",
            "Where do they complement each other, which strength appears several times, and what does not appear at all? Whoever shared nothing is not visible here. The perfect mix matters less than how well a team pools what it knows.",
          ) : r(
            "Wo ergänzt ihr euch, wo steht dieselbe Stärke mehrfach, und was kommt gar nicht vor? Wer nichts geteilt hat, ist hier nicht zu sehen. Es kommt weniger auf die perfekte Mischung an als darauf, dass ihr euer Wissen zusammenbringt.",
            "Where do you complement each other, which strength appears several times, and what does not appear at all? Whoever shared nothing is not visible here. The perfect mix matters less than how well you pool what you know.",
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
              {onlyValuesLine
                ? onlyValuesLine
                : values.shared.length > 0
                ? staff
                  ? r(`${list(values.shared)} mehrere im Team. Dasselbe Wort kann für jede:n etwas anderes heißen, da lohnt sich eine Nachfrage.`, `Several in the team name ${list(values.shared)}. The same word can mean something different to each person, so it is worth asking.`)
                  : r(`${list(values.shared)} nennen mehrere von euch. Dasselbe Wort kann für jede:n etwas anderes heißen, fragt nach, was es für die anderen bedeutet.`, `Several of you name ${list(values.shared)}. The same word can mean something different to each of you, so ask what it means to the others.`)
                : staff
                  ? r("Die Personen nennen jeweils eigene Werte. Andere Begriffe heißen nicht, dass sie Gegensätzliches wollen.", "Each person names their own values. Different words do not mean they want opposite things.")
                  : r("Ihr nennt jeweils eigene Werte. Andere Begriffe heißen nicht, dass ihr Gegensätzliches wollt.", "You each name your own values. Different words do not mean you want opposite things.")}
            </p>
            <div className="lbs-grid">
              {values.people.map((person) => (
                <article key={`${person.name}-${person.isViewer}`} className="lbs-card">
                  <h3>
                    {short(person.name)}
                    {person.isViewer ? <small> · {r("du", "you")}</small> : null}
                  </h3>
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

      {/* IM MITEINANDER (Emotionale Kompetenzen, Paket 2): nur fuers Team selbst, nie fuer die Begleitung. */}
      {!staff && ecTeam !== undefined ? (
        <TeamEcChapter locale={locale} id="s4e" kick={kick("s4e", true)} data={ecData ?? null} teamId={team.team_id} noLinks={noLinks} />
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
        {venture.status === "ready" && venture.hoursGrid ? (
          <>
            <h3>{r("Zeit: was jede Person einbringt und erwartet", "Time: what each person puts in and expects")}</h3>
            <HoursGrid grid={venture.hoursGrid} locale={locale} staff={staff} />
          </>
        ) : null}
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
          <div className="lbq">
            {/* Seit 09.12.2026: je Themenblock eine Ueberschrift, darunter je Frage eine Karte mit den Antworten untereinander statt Fliesstext. */}
            {venture.blocks.map((block) => (
              <section key={block.key} className="lbq-block" aria-labelledby={`lbq-${block.key}`}>
                <h3 id={`lbq-${block.key}`} className="lbq-title">{block.title}</h3>
                <div className="lbq-cards">
                  {block.items.map((item) => (
                    <article key={item.itemId} className="lbq-card">
                      {item.kind ? <span className={`lbq-tag lbq-${item.kind}`}>{item.kind === "clarify" ? r("zu klären", "to clarify") : r("zum Besprechen", "to talk about")}</span> : null}
                      <p className="lbq-q">{item.prompt}</p>
                      <ul className="lbq-ans">
                        {item.answers.map((answer) => (
                          <li key={answer.name}>
                            <b className={`lbq-p${Math.min(ventureOrder.get(answer.name) ?? 0, 3)}`}>{answer.name}</b>
                            <span>{answer.text}</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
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
          <li>{r("Klärt, wer welchen Bereich verantworten will und was ihr zukaufen oder lernen wollt.", "Agree who wants to take responsibility for which area and what you want to source or learn.")}</li>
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
