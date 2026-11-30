import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { alignmentDisplayEntry, alignmentDisplayItem, alignmentSectionTitle } from "@/features/instruments/align/display";
import { WorkstyleScale } from "@/features/profile/WorkstyleScale";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import { ComponentMatrix } from "@/features/reporting/workstyle/ComponentMatrix";
import { alignmentPatterns, readoutText } from "@/features/reporting/workstyle/alignmentModel";
import { reportText, workstyleAreas } from "@/features/reporting/workstyle/display";
import { distinctNames, firstNames, validProductTeam, type ProductTeam } from "@/features/reporting/workstyle/model";
import { teamAreaFinding, teamLead } from "@/features/reporting/workstyle/narrative";
import { workstyleSetupHref } from "@/features/reporting/workstyle/setupHandoff";
import { UserText } from "@/features/ui/UserText";
import setupDe from "../../../../messages/de/teams.json";
import setupEn from "../../../../messages/en/teams.json";
import "@/features/profile/profile-cards.css";
import "@/features/reporting/workstyle/report.css";
import "@/features/reporting/langbericht/langbericht.css";

/**
 * Der Team-Langbericht (30.11.2026): "Euer Zusammenspiel" als ausfuehrliches Dokument - Deckblatt, Kapitel, je Arbeitsbereich eine Seite
 * mit allen Linien nebeneinander, Aufstellung nach Komponenten, Vorhaben, Vereinbarungen, naechste Schritte. Keine Zahl, kein
 * Gesamtwert, kein "passt/passt nicht": die Selbstauskuenfte stehen nebeneinander, die Zustandswoerter beschreiben nur.
 * Dieselbe Auswertung wie der Teambericht (`teamAreaFinding`, `alignmentPatterns`, `ComponentMatrix`); diese Datei rechnet nichts neu.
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
}: {
  team: ProductTeam;
  locale: AppLocale;
  asOf: string | null;
  startupType: string | null;
  typeHref: (id: string | null) => string;
  backHref: string;
  reportHref: string;
}) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  if (!validProductTeam(input)) {
    return <p>{r("Die geteilten Arbeitsprofile sind noch nicht gemeinsam auswertbar.", "The shared workstyle profiles cannot be summarized together yet.")}</p>;
  }
  const team = { ...input, people: distinctNames(firstNames(input.people)) };
  const members = team.people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
  const areas = workstyleAreas(locale);
  const findings = areas.map((area) => ({ area, finding: teamAreaFinding(members, area.key, locale) }));
  const hasOpposite = findings.some(({ finding }) => finding.kind === "opposite");
  const lead = teamLead(findings.map(({ finding }) => finding), locale, { short: hasOpposite });
  const states = STATE[locale === "en" ? "en" : "de"];
  const names = new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(team.people.map((p) => p.name));
  const setupCopy = locale === "en" ? setupEn : setupDe;
  const teamName = team.team_name?.trim() || r("Euer Team", "Your team");

  const patterns = alignmentPatterns(team.people).filter((a) => a.entries.some((e) => e.entry));
  const differing = patterns.filter((a) => a.different || a.ambiguous);
  const similarCount = patterns.length - differing.length;
  const sections = [...new Set(differing.map((a) => a.item.section))];

  const answerOf = (entry: Parameters<typeof readoutText>[0]) => readoutText(entry ? alignmentDisplayEntry(entry, locale) : null, locale) ?? r("Keine Antwort sichtbar", "No response visible");

  const chapters: [string, string][] = [
    ["s1", r("So lest ihr diesen Bericht", "How to read this report")],
    ["s2", r("Auf einen Blick", "At a glance")],
    ["s3", r("Eure Arbeitsweise: sechs Bereiche, je eine Seite", "Your workstyle: six areas, one page each")],
    ["s4", r("Aufstellung nach Komponenten", "Line-up by components")],
    ["s5", r("Euer Vorhaben", "Your venture")],
    ["s6", r("Was ihr schon vereinbart habt", "What you have already agreed")],
    ["s7", r("Nächste Schritte", "Next steps")],
  ];

  return (
    <div className="lb lb-team" id="team-langbericht" lang={locale}>
      <div className="lb-bar no-print">
        <Link href={backHref} className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm text-slate-700">
          {r("Zurück zum Teambericht", "Back to the team report")}
        </Link>
        <PrintReportButton label={r("Als PDF speichern", "Save as PDF")} eventName={null} module="base" />
      </div>

      {/* DECKBLATT */}
      <section className="lb-page lb-cover" aria-label={r("Deckblatt", "Cover")}>
        <p className="lb-kick">{r("Euer Zusammenspiel · ausführlicher Bericht", "Your working together · full report")}</p>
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
        <h2>{r("So lest ihr diesen Bericht", "How to read this report")}</h2>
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
            <b>{r("Was nicht", "What you do not")}</b>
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
        <ul className="lb-list" aria-label={r("Sechs Bereiche", "Six areas")}>
          {findings.map(({ area, finding }) => (
            <li key={area.key}>
              <span className="lb-row">
                <b>{area.team}</b>
                <span>{states[finding.kind]}</span>
              </span>
              <small>{finding.summary.split(/(?<=[.!?])\s+/)[0]}</small>
            </li>
          ))}
        </ul>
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
                <div className="lb-callout">
                  <b>{r("Die Situationen dahinter", "The situations behind it")}</b>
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
                </div>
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
            {finding.kind !== "insufficient" ? (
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
        <p className="lb-kick">{r("Kapitel 4", "Chapter 4")}</p>
        <h2>{r("Aufstellung nach Komponenten", "Line-up by components")}</h2>
        <div className="ws-report">
          <ComponentMatrix locale={locale} people={team.people} areas={team.taxonomy.areas} startupType={startupType} typeHref={typeHref} heading={false} />
        </div>
      </section>

      {/* 5 VORHABEN */}
      <section className="lb-page lb-r" id="s5">
        <p className="lb-kick">{r("Kapitel 5", "Chapter 5")}</p>
        <h2>{r("Euer Vorhaben", "Your venture")}</h2>
        <p className="lb-lead">
          {r(
            "Getrennt von euren Arbeitsweisen: eure Wünsche und Erwartungen an dieses konkrete Vorhaben – kein beobachtetes Verhalten und noch keine Vereinbarung.",
            "Separate from your workstyles: your wishes and expectations for this specific venture – not observed behavior and not yet an agreement.",
          )}
        </p>
        {patterns.length === 0 ? (
          <p className="lb-body">{r("Für dieses Vorhaben hat noch niemand Antworten abgegeben.", "No one has submitted answers for this venture yet.")}</p>
        ) : differing.length === 0 ? (
          <p className="lb-body">{r("In den gemeinsam beantworteten Fragen habt ihr ähnliche Erwartungen.", "In the questions you have answered together, your expectations are similar.")}</p>
        ) : (
          <>
            {sections.map((section) => (
              <div key={section} className="lb-fam">
                <h3>{alignmentSectionTitle(section, locale)}</h3>
                {differing
                  .filter((a) => a.item.section === section)
                  .map((a) => (
                    <div key={a.item.itemId} style={{ display: "grid", gap: 4 }}>
                      <p className="lb-body" style={{ fontSize: 15, fontWeight: 600 }}>{alignmentDisplayItem(a.item, locale).prompt}</p>
                      {a.ambiguous ? (
                        <p className="lb-muted">{r("Diese Frage bezieht sich auf eine einzelne andere Person; bei mehr als zwei Foundern ist nicht eindeutig, wer gemeint war.", "This question refers to one other person; with more than two founders it is not clear who was meant.")}</p>
                      ) : (
                        <ul className="lb-list">
                          {a.entries.map((entry) => (
                            <li key={entry.personId}>
                              <span className="lb-row">
                                <b>{entry.name}</b>
                              </span>
                              <small>{answerOf(entry.entry)}</small>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
              </div>
            ))}
          </>
        )}
        {patterns.length > 0 && similarCount > 0 ? (
          <p className="lb-muted">{r(`${similarCount} weitere Fragen habt ihr ähnlich beantwortet.`, `You answered ${similarCount} further questions similarly.`)}</p>
        ) : null}
      </section>

      {/* 6 VEREINBARUNGEN */}
      <section className="lb-page lb-i" id="s6">
        <p className="lb-kick">{r("Kapitel 6", "Chapter 6")}</p>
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
        <p className="lb-kick">{r("Kapitel 7", "Chapter 7")}</p>
        <h2>{r("Nächste Schritte", "Next steps")}</h2>
        <ul className="lb-qs">
          <li>{r("Lest zuerst die Bereiche mit „entgegengesetzt“ und sprecht darüber, bevor ihr etwas festlegt.", "Read the areas marked “opposite” first and talk about them before you decide anything.")}</li>
          <li>{r("Haltet im Founder Setup fest, welche Absprache ihr ausprobiert und wann ihr sie gemeinsam überprüft.", "Record in Founder Setup which agreement you will try and when you will review it together.")}</li>
          <li>{r("Klärt, wer welche Komponente verantworten will, und was ihr einkaufen oder ausbilden wollt.", "Clarify who wants to take responsibility for which component, and what you want to buy in or train for.")}</li>
        </ul>
        <p className="no-print">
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
  );
}
