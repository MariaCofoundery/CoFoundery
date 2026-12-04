import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import type { PersonStrength } from "@/features/capability/strengthData";
import { DIRECTION_FACETS } from "@/features/direction/directionInterviewGuide";
import type { DirectionStatement } from "@/features/direction/directionStatementData";
import { alignmentDisplayText } from "@/features/instruments/align/display";
import { WorkstyleScale } from "@/features/profile/WorkstyleScale";
import { AI_LEVEL, type AiLevel } from "@/features/capability/areaAssessments";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import type { CapabilityMap } from "@/features/reporting/capabilityMapModel";
import { EC_LB, ICH_GLANCE, REFLECTION } from "@/features/reporting/langbericht/copy";
import { IchEcBox, IchEcChapter } from "@/features/reporting/langbericht/EcLongChapter";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { VentureSnapshot as VentureSnapshotView } from "@/features/reporting/VentureSnapshot";
import type { VentureSnapshot } from "@/features/reporting/ventureSnapshotData";
import { reportText, workstyleAreas } from "@/features/reporting/workstyle/display";
import { validProductProfile, type ProductProfile } from "@/features/reporting/workstyle/model";
import { individualNarratives } from "@/features/reporting/workstyle/narrative";
import { valueName, type PersonValue, type ValueKey } from "@/features/values/valuesModel";
import "@/features/profile/profile-cards.css";
import "@/features/reporting/langbericht/langbericht.css";

/**
 * Der Langbericht (Entwurf 28.11.2026, von Maria in der Richtung abgenommen): "Dein Gründerprofil" als ausfuehrliches Dokument,
 * wie man es von Persoenlichkeitsberichten kennt - Kapitel, Erklaerung, Einordnung, Fragen zum Nachdenken -, nur ohne Typ, ohne
 * Punktzahl und ohne Rangfolge. Alles stammt aus den eigenen Angaben; diese Datei laedt und rechnet nichts (dieselbe Auswertung wie
 * die Profilseite: `narrative.ts`, `profileReadModel`).
 *
 * Auf dem Bildschirm Blaetter, im Druck eine Seite je Blatt (A4) - "Als PDF speichern" ist der Druckdialog.
 * Noch nicht enthalten: die Team-Aufstellung nach Komponenten (steht im Teambericht) und die KI-Einordnung (redaktionelle Entscheidung offen).
 */
export type LangberichtProps = {
  locale: AppLocale;
  name: string;
  asOf: string | null;
  workstyle: ProductProfile | null;
  strengths: PersonStrength[];
  capabilityMap: CapabilityMap;
  areaLabel: (areaId: string) => string;
  direction: DirectionStatement[];
  values: PersonValue[];
  snapshot: VentureSnapshot;
  ventureName: string | null;
  ventureAnswersHref: string | null;
  /** Die eigenen Antworten der Beta (die einzige Fassung seit 12.11.2026); hat Vorrang vor den früheren Antworten (`snapshot`, v1). */
  /** Beispielbericht (erfundene Person): keine Wege in ein echtes Konto. */
  example?: boolean;
  /** Wer schon in einem Team ist: Link zum Teamvergleich statt "Mitgründer:in einladen" (seit 02.12.2026). */
  teamHref?: string | null;
  ventureBeta?: { state: "draft" | "submitted"; blocks: { key: string; title: string; lines: string[] }[] } | null;
  backHref: string;
  /** Emotionale Kompetenzen (Paket 2, 04.12.2026): nur die eigenen Antworten; fehlt im Beispielbericht (dann kein Kapitel). */
  emotional?: { state: "done" | "started" | "open"; answers: EcStoredAnswer[] | null };
};

/** Ein Datum aus den Vorhaben-Antworten ("ab Datum"): JJJJ-MM-TT. Bewusst lokal, damit der Bericht den alten Pilotfragebogen nicht einbindet. */
const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

function Level({ level }: { level: number | null }) {
  if (!level) return null;
  return (
    <span className="lb-lvl" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= level ? "f" : ""} />
      ))}
    </span>
  );
}

export async function Langbericht(props: LangberichtProps) {
  const { locale, workstyle, strengths, capabilityMap, direction, values, snapshot } = props;
  const [tf, tCap, tVal, tDir] = await Promise.all([
    getTranslations("profile.founderProfile"),
    getTranslations("capability"),
    getTranslations("profile.values"),
    getTranslations("direction.statements.facets"),
  ]);
  const r = (de: string, en: string) => reportText(locale, de, en);
  const areas = workstyleAreas(locale);
  const work = workstyle && validProductProfile(workstyle) ? workstyle : null;
  const narratives = work ? individualNarratives(work, locale) : [];
  const rows = capabilityMap.families.flatMap((family) => family.rows);
  const valueNames = values.map((value) => valueName(value, (key: ValueKey) => tVal(`names.${key}`)));
  const dateLabel = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(value));

  const byAi = (level: AiLevel) => rows.filter((row) => AI_LEVEL[row.areaId] === level).map((row) => props.areaLabel(row.areaId));
  const aiGroups: { level: AiLevel; title: string; text: string; areas: string[] }[] = [
    { level: "takeover", title: r("KI übernimmt vieles", "AI can take over a lot"), text: r("Wiederkehrende, regelbasierte Arbeit mit klaren Eingaben und digitalem Ergebnis. Du prüfst Stichproben und entscheidest über Ausnahmen.", "Recurring, rule-based work with clear inputs and a digital result. You check samples and decide exceptions."), areas: byAi("takeover") },
    { level: "support", title: r("KI unterstützt", "AI supports"), text: r("Die Maschine bereitet vor, entwirft und wertet aus. Du entscheidest und verantwortest das Ergebnis.", "The machine prepares, drafts and analyses. You decide and answer for the result."), areas: byAi("support") },
    { level: "human", title: r("Mensch bleibt zentral", "People stay central"), text: r("Beziehung, Urteil, Verantwortung oder körperliche Arbeit. KI kann sparren, aber nicht tragen.", "Relationships, judgement, responsibility or physical work. AI can be a sparring partner, but it cannot carry it."), areas: byAi("human") },
  ];
  // Auf einen Blick (Paket 1, 04.12.2026): je Bereich EIN Satz mit der Richtung statt einer Liste von Bereichsnamen.
  const glanceCopy = ICH_GLANCE[locale === "en" ? "en" : "de"];
  const glance = narratives.flatMap(({ area, narrative }) => {
    const copy = glanceCopy[area.key as keyof typeof glanceCopy];
    const p = narrative.pattern;
    const line = !copy ? null : p.kind === "mixed" ? copy.mixed : p.kind === "direction" ? (p.band === "middle" ? copy.middle ?? null : copy[p.band]) : null;
    return line ? [{ key: area.key, lead: line[0], text: line[1] }] : [];
  });
  const listOf = (items: string[]) => new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(items);
  const ownAreas = rows.filter((row) => row.role === "own").map((row) => props.areaLabel(row.areaId));
  const quote = (text: string) => (locale === "en" ? `“${text.replace(/[.!?]$/, "")}”` : `„${text.replace(/[.!?]$/, "")}“`);
  // Kleine Zahlen als Wort ("sechs Bereiche"), groessere als Ziffer.
  const WORDS_DE = ["keinen", "einen", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
  const countDe = (n: number, one: string, many: string) => (n === 1 ? one : `${WORDS_DE[n] ?? n}${many ? ` ${many}` : ""}`);

  // Kapitelnummern zaehlen mit: "Im Miteinander" (Emotionale Kompetenzen) steht nach Kapitel 6, wenn es vorkommt (Paket 2).
  const chapterList: [string, string][] = [
    ["s1", r("Was in diesem Bericht steht", "What this report covers")],
    ["s2", r("Auf einen Blick", "At a glance")],
    ["s3", r("Wie du arbeitest: sechs Bereiche, je eine Seite", "How you work: six areas, one page each")],
    ["s4", r("Was du mitbringst: Hard Skills und Soft Skills", "What you bring: hard skills and soft skills")],
    ["s5", r("Deine Stärken", "Your strengths")],
    ["s6", r("Werte und Antrieb", "Values and drive")],
    ...(props.emotional ? ([["s6e", EC_LB[locale === "en" ? "en" : "de"].title]] as [string, string][]) : []),
    ["s7", r("So willst du gründen", "How you want to found")],
    ["s8", r("KI im Startup", "AI in a startup")],
    ["s9", r("Für dein Team", "For your team")],
    ["s10", r("Nächste Schritte", "Next steps")],
  ];
  const chapters: [string, string, string][] = chapterList.map(([id, title], index) => [String(index + 1), id, title]);
  const kick = (id: string) => {
    const n = chapterList.findIndex(([chapterId]) => chapterId === id) + 1;
    return r(`Kapitel ${n}`, `Chapter ${n}`);
  };

  return (
    <div className="lb-shell">
      <nav className="lb-side no-print" aria-label={r("Inhalt", "Contents")}>
        <p>{r("Inhalt", "Contents")}</p>
        <ol>
          {chapters.map(([number, id, title]) => (
            <li key={id}>
              <span>{number}</span>
              <a href={`#${id}`}>{title}</a>
            </li>
          ))}
        </ol>
      </nav>
    <div className="lb" id="langbericht">
      <div className="lb-bar no-print">
        <Link href={props.backHref} className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm text-slate-700">
          {props.example ? r("Zurück zu Align", "Back to Align") : r("Zurück zum Profil", "Back to profile")}
        </Link>
        <PrintReportButton label={r("Als PDF speichern", "Save as PDF")} eventName="founder_profile_print_clicked" module="base" />
      </div>

      {/* DECKBLATT */}
      <section className="lb-page lb-cover" aria-label={r("Deckblatt", "Cover")}>
        <p className="lb-kick">{r("Das bist du · ausführlicher Bericht", "This is you · full report")}</p>
        <div style={{ display: "grid", gap: 18 }}>
          <h1>{r("Wie du arbeitest, was du mitbringst und wohin du willst", "How you work, what you bring and where you are going")}</h1>
          <p>{r("Geschrieben aus deinen eigenen Antworten: wie du arbeitest, was du kannst und willst und was dich antreibt. Zum Nachlesen, zum Weiterdenken und fürs Gespräch mit deinem Team.", "Written from your own answers: how you work, what you can do and want to do, and what drives you. To read, to think further and for the conversation with your team.")}</p>
        </div>
        <p className="lb-who">
          {props.name}
          {props.asOf ? ` · ${props.asOf}` : ""}
        </p>
      </section>

      {/* 1 SO LIEST DU DIESEN BERICHT */}
      <section className="lb-page" id="s1">
        <p className="lb-kick">{kick("s1")}</p>
        <h2>{r("Was in diesem Bericht steht", "What this report covers")}</h2>
        <p className="lb-lead">
          {r(
            "Alles hier kommt aus deinen eigenen Antworten. Der Bericht beschreibt, wie du arbeitest und was dir wichtig ist, und was das für die Arbeit im Team heißen kann.",
            "Everything here comes from your own answers. The report describes how you work and what matters to you, and what that can mean for working in a team.",
          )}
        </p>
        <div className="lb-two">
          <div className="lb-callout">
            <b>{r("So ist er aufgebaut", "How it is built")}</b>
            {r(
              "Erst ein Überblick, dann deine Arbeitsweise in sechs Bereichen, je eine Seite. Danach, was du mitbringst, deine Stärken, Werte und wie du gründen willst. Jeder Satz geht auf eine Antwort von dir zurück.",
              "First an overview, then your way of working in six areas, one page each. After that, what you bring, your strengths, values and how you want to found. Every sentence goes back to an answer of yours.",
            )}
          </div>
          <div className="lb-callout">
            <b>{r("Was er nicht ist", "What it is not")}</b>
            {r(
              "Kein Test mit richtig oder falsch, kein Typ, keine Note. Er zeigt, wie du dich selbst siehst, nicht, wie andere dich erleben.",
              "Not a test with right or wrong answers, no type, no grade. It shows how you see yourself, not how others experience you.",
            )}
          </div>
        </div>
        <ol className="lb-toc">
          {chapters.map(([number, id, title]) => (
            <li key={id}>
              <span>{number}</span>
              <a href={`#${id}`}>{title}</a>
            </li>
          ))}
        </ol>
      </section>

      {/* 2 AUF EINEN BLICK */}
      <section className="lb-page" id="s2">
        <p className="lb-kick">{kick("s2")}</p>
        <h2>{r("Auf einen Blick", "At a glance")}</h2>
        <div className="lb-callout lb-glance-box" data-lb-glance>
          <b>{r("Arbeitsweise", "Way of working")}</b>
          {work && glance.length > 0 ? (
            <ul className="lb-glance">
              {glance.map((line) => (
                <li key={line.key} data-area={line.key}>
                  <b>{line.lead}</b> {line.text}
                </li>
              ))}
            </ul>
          ) : (
            r("Noch kein aktuelles Arbeitsprofil.", "No current work profile yet.")
          )}
        </div>
        {props.emotional?.state === "done" ? <IchEcBox locale={locale} answers={props.emotional.answers} /> : null}
        <div className="lb-two">
          <div className="lb-callout">
            <b>{r("Fähigkeiten", "Skills")}</b>
            {rows.length
              ? ownAreas.length === 0
                ? r(
                    `Du hast ${countDe(capabilityMap.counts.areas, "einen Bereich", "Bereiche")} beschrieben, Verantwortung übernehmen möchtest du bisher in keinem davon.`,
                    `You've described ${capabilityMap.counts.areas === 1 ? "one area" : `${capabilityMap.counts.areas} areas`}; so far you don't want to take responsibility in any of them.`,
                  )
                : ownAreas.length <= 3
                  ? r(
                      `Du hast ${countDe(capabilityMap.counts.areas, "einen Bereich", "Bereiche")} beschrieben. Verantwortung übernehmen möchtest du für ${listOf(ownAreas)}.`,
                      `You've described ${capabilityMap.counts.areas === 1 ? "one area" : `${capabilityMap.counts.areas} areas`}. You want to take responsibility for ${listOf(ownAreas)}.`,
                    )
                  : r(
                      `Du hast ${countDe(capabilityMap.counts.areas, "einen Bereich", "Bereiche")} beschrieben und möchtest in ${countDe(ownAreas.length, "einem", "")} davon Verantwortung übernehmen, darunter ${listOf(ownAreas.slice(0, 3))}.`,
                      `You've described ${capabilityMap.counts.areas} areas and want to take responsibility in ${ownAreas.length} of them, including ${listOf(ownAreas.slice(0, 3))}.`,
                    )
              : r("Noch keine Bereiche beschrieben.", "No areas described yet.")}
          </div>
          <div className="lb-callout">
            <b>{r("Stärken", "Strengths")}</b>
            {strengths.length
              ? (() => {
                  const labels = strengths.map((strength) => quote(strength.label ?? strength.statement));
                  const shown = labels.length > 4 ? [...labels.slice(0, 4), r(`${labels.length - 4} weitere`, `${labels.length - 4} more`)] : labels;
                  return r(`Deine Stärken, wie du sie festgehalten hast: ${listOf(shown)}.`, `Your strengths, as you recorded them: ${listOf(shown)}.`);
                })()
              : r("Noch keine Stärken festgehalten.", "No strengths recorded yet.")}
          </div>
          <div className="lb-callout">
            <b>{r("Werte und Antrieb", "Values and drive")}</b>
            {[
              values.length
                ? r(`Am wichtigsten sind dir ${listOf(valueNames.slice(0, 3))}.`, `What matters most to you: ${listOf(valueNames.slice(0, 3))}.`)
                : r("Werte hast du noch nicht festgehalten.", "You haven't recorded values yet."),
              direction[0] ? r(`Was dich antreibt: ${quote(direction[0].statement)}.`, `What drives you: ${quote(direction[0].statement)}.`) : "",
            ]
              .filter(Boolean)
              .join(" ")}
          </div>
        </div>
      </section>

      {/* 3 WIE DU ARBEITEST: sechs Seiten */}
      <div id="s3" />
      {work ? (
        narratives.map(({ area, narrative }, index) => {
          const meta = areas.find((entry) => entry.key === area.key);
          const questions = REFLECTION[locale === "en" ? "en" : "de"][area.key as keyof typeof REFLECTION.de];
          return (
            <section className="lb-page" key={area.key} aria-labelledby={`lb-area-${area.key}`}>
              <p className="lb-kick">{r(`Kapitel 3 · Bereich ${index + 1} von ${narratives.length}`, `Chapter 3 · Area ${index + 1} of ${narratives.length}`)}</p>
              <h2 id={`lb-area-${area.key}`}>{meta?.team}</h2>
              <p className="lb-lead">{meta?.title}</p>
              <div className="lb-scale">
                <WorkstyleScale
                  profile={work}
                  areaKey={area.key}
                  locale={locale}
                  showName={false}
                  labels={{ depends: r("↔ kommt auf die Situation an", "↔ depends on the situation"), middle: r("in der Mitte", "in the middle"), notEnough: r("noch zu wenige Antworten", "not enough answers yet") }}
                />
              </div>
              {narrative.pattern.kind === "insufficient" ? (
                <p className="lb-body">{r("Zu diesem Bereich liegen noch zu wenige Antworten vor, um etwas darüber zu sagen.", "There are not enough answers for this area yet to say anything about it.")}</p>
              ) : (
                <>
                  <p className="lb-body">{narrative.core}</p>
                  {narrative.exception ? <p className="lb-body">{narrative.exception}</p> : null}
                  <div className="lb-two">
                    {narrative.teamHint ? (
                      <div className="lb-callout">
                        <b>{r("Was das im Team heißen kann", "What this can mean in a team")}</b>
                        {narrative.teamHint}
                      </div>
                    ) : null}
                    {narrative.situations.length > 0 ? (
                      <details className="lb-more">
                        <summary>{r("Die Situationen dahinter", "The situations behind it")}</summary>
                        <p>{narrative.situations.map((situation) => `${situation.label}: ${situation.items.join("; ")}`).join(" · ")}</p>
                      </details>
                    ) : null}
                  </div>
                  {narrative.note ? <p className="lb-muted">{narrative.note}</p> : null}
                  <h3>{r("Zum Nachdenken", "To reflect on")}</h3>
                  <ul className="lb-qs">
                    {questions.slice(0, 1).map((question) => (
                      <li key={question}>{question}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          );
        })
      ) : (
        <section className="lb-page">
          <p className="lb-kick">{kick("s3")}</p>
          <h2>{r("Wie du arbeitest", "How you work")}</h2>
          <p className="lb-lead">{r("Dazu fehlt noch ein aktuelles Arbeitsprofil. Es entsteht aus 29 kurzen Situationen.", "A current work profile is still missing. It comes from 29 short situations.")}</p>
        </section>
      )}

      {/* 4 FAEHIGKEITEN */}
      <section className="lb-page lb-e" id="s4">
        <p className="lb-kick">{kick("s4")}</p>
        <h2>{r("Was du mitbringst: Hard Skills und Soft Skills", "What you bring: hard skills and soft skills")}</h2>
        <p className="lb-lead">{tf("bring.intro")}</p>
        {rows.length ? (
          <div className="lb-famgrid">
            {capabilityMap.families.map((family) => (
              <div className="lb-fam" key={family.familyId}>
                <h3>{tCap(`families.${family.familyId}`)}</h3>
                {family.rows.map((row) => (
                  <div className="lb-row" key={row.areaId}>
                    <span>
                      {props.areaLabel(row.areaId)}
                      <small className="lb-muted"> · {tf(`bring.roles.${row.role}`)}</small>
                    </span>
                    <Level level={row.level} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <p className="lb-body">{r("Noch keine Fähigkeitsbereiche beschrieben.", "No skill areas described yet.")}</p>
        )}
        <div className="lb-callout">
          <b>{r("Hard Skills und Soft Skills in einem Bild", "Hard skills and soft skills in one picture")}</b>
          {r(
            "Fachliche Bereiche (zum Beispiel Finanzen oder Technik) und Zusammenarbeit (zum Beispiel Entscheiden, wenn Informationen fehlen) stehen im selben Modell. Die Punkte zeigen deine eigene Angabe, keinen Messwert. Erfahrung ist kein Verantwortungswunsch: Was du übernehmen möchtest, steht daneben.",
            "Professional areas (such as finance or technology) and collaboration (such as deciding when information is missing) sit in the same model. The dots show your own entry, not a measurement. Experience is not a wish to take responsibility: what you want to take on is shown next to it.",
          )}
        </div>
      </section>

      {/* 5 STAERKEN */}
      <section className="lb-page lb-a" id="s5">
        <p className="lb-kick">{kick("s5")}</p>
        <h2>{r("Deine Stärken", "Your strengths")}</h2>
        <p className="lb-lead">{tCap("strengths.text")}</p>
        {strengths.length ? (
          <ul className="lb-list">
            {strengths.map((strength) => (
              <li key={strength.id}>
                <b>{strength.label ?? strength.statement}</b>
                <small>
                  {tf("strengths.self")}: {strength.selfFrequency ? tCap(`strengths.frequencies.${strength.selfFrequency}`) : tf("strengths.unanswered")}
                  {strength.reflectedWho && strength.reflectedFrequency ? ` · ${tCap(`strengths.groups.${strength.reflectedWho}`)}: ${tCap(`strengths.frequencies.${strength.reflectedFrequency}`)}` : ""}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="lb-body">{r("Noch keine Stärken festgehalten.", "No strengths recorded yet.")}</p>
        )}
        <p className="lb-muted">{r("Unterschiede zwischen deiner Einschätzung und der von anderen sind ein guter Anlass zum Gespräch, kein Befund.", "Differences between your view and that of others are a good reason for a conversation, not a finding.")}</p>
      </section>

      {/* 6 WERTE UND ANTRIEB */}
      <section className="lb-page lb-i" id="s6">
        <p className="lb-kick">{kick("s6")}</p>
        <h2>{r("Werte und Antrieb", "Values and drive")}</h2>
        <div className="lb-two">
          <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
            <h3>{tVal("title")}</h3>
            {values.length ? (
              <>
                <ol className="lb-chips">
                  {valueNames.map((valueText, index) => (
                    <li className="lb-chip" key={`${index}-${valueText}`}>
                      <b>{index + 1}</b> {valueText}
                    </li>
                  ))}
                </ol>
                <ul className="lb-list">
                  {values.map((value, index) =>
                    value.meaning ? (
                      <li key={`${index}-${valueNames[index]}`}>
                        <b>{valueNames[index]}</b>
                        <small>{value.meaning}</small>
                      </li>
                    ) : null,
                  )}
                </ul>
              </>
            ) : (
              <p className="lb-body">{r("Noch keine Werte festgehalten.", "No values recorded yet.")}</p>
            )}
          </div>
          <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
            <h3>{r("Was dich antreibt", "What drives you")}</h3>
            {direction.length ? (
              <>
                <p className="lb-quote">{direction[0].statement}</p>
                <ul className="lb-list">
                  {DIRECTION_FACETS.flatMap((facet) =>
                    direction
                      // Der erste Satz steht schon gross darueber - nicht noch einmal in der Liste (Paket 1, 04.12.2026).
                      .filter((statement) => statement.facet === facet && statement.id !== direction[0].id)
                      .map((statement) => (
                        <li key={statement.id}>
                          <small>{tDir(facet)}</small>
                          {statement.statement}
                        </li>
                      )),
                  )}
                </ul>
              </>
            ) : (
              <p className="lb-body">{r("Noch keine Aussagen festgehalten.", "No statements recorded yet.")}</p>
            )}
          </div>
        </div>
      </section>

      {/* IM MITEINANDER (Emotionale Kompetenzen, Paket 2) */}
      {props.emotional ? (
        <IchEcChapter locale={locale} id="s6e" kick={kick("s6e")} state={props.emotional.state} answers={props.emotional.answers} noLinks={Boolean(props.example)} />
      ) : null}

      {/* 7 VORHABEN */}
      <section className="lb-page lb-r" id="s7">
        <p className="lb-kick">{kick("s7")}</p>
        <h2>{r("So willst du gründen", "How you want to found")}</h2>
        {props.ventureBeta && props.ventureBeta.blocks.length > 0 ? (
          <>
            <p className="lb-lead">
              {props.ventureName
                ? r(`Deine Sicht auf das Vorhaben „${props.ventureName}“. Erst der Vorhaben-Vergleich stellt die Sichten nebeneinander.`, `Your view of the venture “${props.ventureName}”. Only the venture comparison puts the views side by side.`)
                : tf("venture.text")}
              {props.ventureBeta.state === "draft" ? r(" Noch ein Entwurf, nicht abgegeben.", " Still a draft, not submitted.") : ""}
            </p>
            <div className="lb-famgrid">
              {props.ventureBeta.blocks.map((block) => (
                <div key={block.key} className="lb-fam">
                  <h3>{block.title}</h3>
                  <ul className="lb-list">
                    {block.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            {props.ventureAnswersHref ? (
              <p className="no-print">
                <Link href={props.ventureAnswersHref} className="inline-flex min-h-11 items-center text-sm font-medium text-slate-700 underline underline-offset-2">
                  {tf("venture.allAnswers")}
                </Link>
              </p>
            ) : null}
          </>
        ) : snapshot.status !== "none" ? (
          <>
            <p className="lb-lead">
              {props.ventureName
                ? r(`Deine Sicht auf das Vorhaben „${props.ventureName}“: Zeit, Geld, Entscheidungen, Ziele und Grenzen. Erst der Vorhaben-Vergleich stellt die Sichten nebeneinander.`, `Your view of the venture “${props.ventureName}”: time, money, decisions, goals and limits. Only the venture comparison puts the views side by side.`)
                : tf("venture.text")}
            </p>
            <VentureSnapshotView
              cards={snapshot.cards}
              copy={{
                cardTitle: (key) => tf(`venture.cards.${key}`),
                factLabel: (itemId) => tf(`venture.facts.${itemId}`),
                number: (value) => new Intl.NumberFormat(locale).format(value),
                money: (amount, currency) => `${new Intl.NumberFormat(locale).format(amount)} ${currency}`,
                unit: (unit) => alignmentDisplayText(unit, locale),
                detail: (detail) => (isIsoDate(detail) ? dateLabel(detail) : detail),
              }}
            />
            {props.ventureAnswersHref ? (
              <p className="no-print">
                <Link href={props.ventureAnswersHref} className="inline-flex min-h-11 items-center text-sm font-medium text-slate-700 underline underline-offset-2">
                  {tf("venture.allAnswers")}
                </Link>
              </p>
            ) : null}
          </>
        ) : (
          <p className="lb-lead">{r("Noch keine Sicht auf ein Vorhaben beschrieben: Zeit, Geld, Entscheidungen, Ziele und Grenzen.", "No view of a venture described yet: time, money, decisions, goals and limits.")}</p>
        )}
      </section>

      {/* 8 KI IM STARTUP */}
      <section className="lb-page lb-f" id="s8">
        <p className="lb-kick">{kick("s8")}</p>
        <h2>{r("KI im Startup", "AI in a startup")}</h2>
        <p className="lb-lead">
          {r(
            "Immer mehr Abläufe lassen sich mit KI übernehmen oder gestalten. Das verändert, was du selbst können musst und was du automatisieren kannst. Hier siehst du deine Bereiche danach, was Maschinen heute übernehmen können.",
            "More and more processes can be taken over or shaped with AI. That changes what you have to be able to do yourself and what you can automate. Here you see your areas by what machines can take over today.",
          )}
        </p>
        {rows.length ? (
          <div className="lb-famgrid">
            {aiGroups.filter((group) => group.areas.length > 0).map((group) => (
              <div className="lb-fam" key={group.level}>
                <h3>{group.title}</h3>
                <p className="lb-muted">{group.text}</p>
                <ul className="lb-chips">
                  {group.areas.map((area) => (
                    <li className="lb-chip" key={area}>
                      {area}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="lb-body">{r("Sobald du Fähigkeitsbereiche beschrieben hast, siehst du sie hier nach KI-Stufe.", "Once you have described skill areas, you will see them here by AI level.")}</p>
        )}
        <div className="lb-callout">
          <b>{r("Was das heißt", "What this means")}</b>
          {r(
            "Die Einstufung ist eine redaktionelle Einschätzung (Fassung 2, Stand 30. November 2026, noch nicht von Fachleuten geprüft), kein Messwert und kein Versprechen. Sie ist ein Anlass zum Nachdenken: Was davon willst du früh an Werkzeuge geben, und wo bleibst du bewusst selbst dran? Sie löst nie von selbst etwas aus. In der KI-Checkliste deines Teams haltet ihr Werkzeuge und Abläufe gemeinsam fest.",
            "The rating is an editorial assessment (version 2, 30 November 2026, not yet reviewed by experts), not a measurement and not a promise. It is a prompt to think about: what do you want to hand to tools early, and where do you deliberately stay involved? It never triggers anything by itself. Your team's AI checklist is where you record tools and processes.",
          )}
        </div>
      </section>

      {/* 9 FUER DEIN TEAM */}
      <section className="lb-page lb-s" id="s9">
        <p className="lb-kick">{kick("s9")}</p>
        <h2>{r("Für dein Team", "For your team")}</h2>
        <p className="lb-lead">
          {r(
            "Was in diesem Bericht steht, ist zuerst nur für dich. Wenn du es mit deinem Team teilst, entsteht daraus ein gemeinsamer Teambericht: wo ihr ähnlich arbeitet, wo ihr verschieden seid und welche Fähigkeiten ihr als Team mitbringt.",
            "What is in this report is first only for you. If you share it with your team, it becomes a shared team report: where you work alike, where you differ and which skills you bring as a team.",
          )}
        </p>
        <div className="lb-callout">
          <b>{r("Euer Team als Komponenten", "Your team as components")}</b>
          {r(
            "Im Teambericht gibt es eine Übersicht je Fähigkeitsbereich: was im Team liegen muss, was sich zukaufen lässt und welche Wege ihr besprechen könnt, zum Beispiel Mitarbeitende, Externe oder Schulungen. Dort siehst du auch, was dein Team jeweils übernehmen möchte.",
            "The team report has an overview per skill area: what has to stay in the team, what can be sourced and which ways you could discuss, such as employees, externals or training. There you also see what your team wants to take on.",
          )}
        </div>
      </section>

      {/* 10 NAECHSTE SCHRITTE */}
      <section className="lb-page" id="s10">
        <p className="lb-kick">{kick("s10")}</p>
        <h2>{r("Nächste Schritte", "Next steps")}</h2>
        <ul className="lb-list">
          <li>
            <b>{r("Profil vervollständigen", "Complete your profile")}</b>
            <small>{r("Bereiche, die noch leer sind, ergänzt du unter „Profil bearbeiten“.", "You can fill in empty areas under “Edit profile”.")}</small>
          </li>
          {props.teamHref ? (
            <li>
              <b>{r("Euren Teamvergleich ansehen", "Look at your team comparison")}</b>
              <small>{r("Dort seht ihr, wo ihr ähnlich arbeitet und wo ihr verschieden seid.", "There you see where you work alike and where you differ.")}</small>
            </li>
          ) : (
            <li>
              <b>{r("Mit dem Team vergleichen", "Compare with your team")}</b>
              <small>{r("Lade deine Mitgründerin oder deinen Mitgründer ein und teilt eure Profile, dann entsteht der Teambericht.", "Invite your co-founder and share your profiles; the team report follows.")}</small>
            </li>
          )}
          <li>
            <b>{r("Fragen mitnehmen", "Take the questions along")}</b>
            <small>{r("Such dir zwei oder drei der Fragen zum Nachdenken aus Kapitel 3 und besprich sie bei eurem nächsten Treffen.", "Pick two or three of the questions to reflect on from chapter 3 and discuss them at your next meeting.")}</small>
          </li>
        </ul>
        <p className={props.example ? "hidden" : "no-print"}>
          {props.teamHref ? (
            <Link href={props.teamHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-violet-800 underline underline-offset-4">
              {r("Zum Teamvergleich →", "To the team comparison →")}
            </Link>
          ) : (
            <Link href="/invite/new" className="inline-flex min-h-11 items-center text-sm font-semibold text-violet-800 underline underline-offset-4">
              {r("Mitgründer:in einladen →", "Invite a co-founder →")}
            </Link>
          )}
        </p>

        <h3 style={{ marginTop: 10 }}>{r("Anhang: Methodik und Sicht", "Appendix: method and visibility")}</h3>
        <div className="lb-two">
          <div className="lb-callout">
            <b>{r("Methodik", "Method")}</b>
            {r(
              "Die Arbeitsweise stammt aus 29 Situationen mit zwei Polen. Fähigkeiten, Stärken, Werte und Vorhaben stammen aus deinen eigenen Angaben. Die Fragen sind noch in Entwicklung und nicht wissenschaftlich geprüft. Sie zeigen, wie du dich selbst einschätzt, nicht, wie du dich verhältst.",
              "Your work style comes from 29 situations with two poles. Skills, strengths, values and venture come from your own entries. The questions are still in development and have not been scientifically tested. They show how you see yourself, not how you behave.",
            )}
          </div>
          <div className="lb-callout">
            <b>{r("Wer was sieht", "Who sees what")}</b>
            {r(
              "Alles ist zuerst nur für dich. Dein Team sieht, was du beim Beitritt freigegeben hast. Advisor und Programme sehen nur, was du ihnen ausdrücklich freigibst, mit Frist. Jede Freigabe nimmst du einzeln zurück.",
              "Everything is first only for you. Your team sees what you shared when you joined. Advisors and programmes only see what you explicitly share with them, with an end date. You can withdraw each share on its own.",
            )}
          </div>
          <div className="lb-callout">
            <b>{r("Zu den Stärken", "On strengths")}</b>
            {r(
              "Stärken sind hier beobachtbare Arbeitsweisen aus Situationen, die du erzählt hast, keine Persönlichkeitseigenschaften und keine Punkte. „Wie oft“ ist deine eigene Einschätzung, daneben steht, was andere sagen würden. Aus der Forschung zu Gründungsteams wissen wir vor allem, dass Entscheiden unter Unsicherheit, sachlicher Umgang mit Konflikten und das Zusammenführen unterschiedlichen Wissens zählen. Eine ideale Mischung oder ein Wert für „Durchhaltevermögen“ lässt sich daraus nicht ableiten.",
              "Strengths here are observable ways of working from situations you described, not personality traits and not points. “How often” is your own estimate, with what others would say next to it. Research on founding teams mainly suggests that what matters is deciding under uncertainty, handling conflict factually and bringing together different knowledge. It does not support an ideal mix or a single number for “perseverance”.",
            )}
          </div>
        </div>
        <p className="lb-muted">{props.asOf ? props.asOf : ""}</p>
      </section>
    </div>
    </div>
  );
}
