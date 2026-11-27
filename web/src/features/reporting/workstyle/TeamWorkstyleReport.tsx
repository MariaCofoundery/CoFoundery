import { alignmentDisplayEntry, alignmentDisplayItem, alignmentDisplayText, alignmentSectionTitle } from "@/features/instruments/align/display";
import type { AppLocale } from "@/i18n/config";
import { workstyleAreas, reportText } from "./display";
import capabilityEn from "../../../../messages/en/capability.json";
import setupEn from "../../../../messages/en/teams.json";
import { workstyleSetupHref } from "./setupHandoff";
import Link from "next/link";
import {
  distinctNames,
  validProductTeam,
  type AreaKey,
  type ProductTeam,
} from "@/features/reporting/workstyle/model";
import { teamAreaFinding, teamLead, type TeamAreaFinding } from "@/features/reporting/workstyle/narrative";
import { WorkstyleGlance } from "@/features/reporting/workstyle/WorkstyleGlance";
import { WorkstyleSignature } from "@/features/reporting/workstyle/WorkstyleSignature";
import { ComponentMatrix, openResponsibilityRows } from "@/features/reporting/workstyle/ComponentMatrix";
import { alignmentPatterns, readoutText } from "@/features/reporting/workstyle/alignmentModel";
import capabilityDe from "../../../../messages/de/capability.json";
import setupDe from "../../../../messages/de/teams.json";
import "@/features/reporting/workstyle/report.css";
import { UserText } from "@/features/ui/UserText";

const GLANCE_EN = { similar: "You work similarly here.", nuance: "You work a little differently here.", opposite: "Here you pull in opposite directions.", insufficient: "Not enough shared responses yet." };

type ConversationCard = { label: string; question: string; context: string | null; href: string | null; claim: string };

const areaName = (key: string, locale: AppLocale) => ((locale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>)[key] ?? key;

/** Ein kurzer Satz je Bereichskarte - nie staerker als der Text darunter. */
const GLANCE_LINE: Record<TeamAreaFinding["kind"], string> = {
  similar: "Hier arbeitet ihr ähnlich.",
  nuance: "Hier arbeitet ihr etwas verschieden.",
  opposite: "Hier zieht ihr in entgegengesetzte Richtungen.",
  insufficient: "Noch zu wenige gemeinsame Antworten.",
};

const STATE_DE = { similar: "Ähnlich", nuance: "Etwas verschieden", opposite: "Entgegengesetzt" };
const STATE_EN = { similar: "Similar", nuance: "A bit different", opposite: "Opposite" };

const DETAILS_SUMMARY_CLASS =
  "cursor-pointer text-sm font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] focus-visible:ring-offset-2";

/**
 * Der Teamreport (workstyle-report/1.0.0) fuer 2-4 Founder.
 *
 * Die Frage ist nicht "Wie gut passt ihr?", sondern "Wie koennte eure
 * Zusammenarbeit aussehen - und worueber lohnt sich ein Gespraech?".
 *
 * Align-Berichte (11/2026) - erste Seite zuerst, jede Aussage einmal:
 * 1. Das Wichtigste fuer euer Gespraech: Einstiegssatz, je Gegensatz ein Block
 *    (was verschieden ist, ein Beispiel, was ihr vor dem Gruenden festlegt),
 *    dann verschieden / aehnlich in je einer Zeile, dann Verantwortung und Vorhaben
 * 2. Euer Zusammenspiel auf einen Blick (eine Spur je Person, auch zu zweit)
 * 3. Bereich fuer Bereich (eingeklappt, nur die Belege)
 * 6. Faehigkeiten & Verantwortung
 * 7. Was ihr aufbauen wollt
 * 8. Was ihr bereits vereinbart habt
 * 9. reportText(locale, "So lest ihr das", "How to read this report")
 */
export function TeamWorkstyleReport({
  team: input,
  locale = "de",
  canDiscuss = false,
  full = false,
}: {
  team: ProductTeam;
  locale?: AppLocale;
  canDiscuss?: boolean;
  full?: boolean;
}) {
  const setupCopy = locale === "en" ? setupEn : setupDe;
  if (!validProductTeam(input))
    return <p>{reportText(locale, "Die geteilten Arbeitsprofile sind noch nicht gemeinsam auswertbar.", "The shared workstyle profiles cannot be summarized together yet.")}</p>;
  const team = { ...input, people: distinctNames(input.people) };
  const members = team.people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
  const people = members.map((m) => ({ id: m.person_id, name: m.name, profile: m.profile }));
  const findings = workstyleAreas(locale).map((area) => ({ area, finding: teamAreaFinding(members, area.key, locale) }));
  const similar = findings.filter(({ finding }) => finding.kind === "similar" && /SIMILAR\.(UPPER|LOWER)/.test(finding.claim));
  const close = findings.filter(({ finding }) => finding.kind === "similar" && finding.claim.endsWith("NO_DIRECTION"));
  const opposite = findings.filter(({ finding }) => finding.kind === "opposite");
  const alignment = alignmentPatterns(team.people);
  const answered = alignment.filter((a) => a.entries.some((e) => e.entry));
  const differing = answered.filter((a) => a.different || a.ambiguous);
  const similarVenture = answered.filter((a) => !a.different && !a.ambiguous && a.status === "Ähnliche Erwartungen");
  const incomplete = answered.filter((a) => a.status === "Noch offen");
  const setupHref = (area: AreaKey) => (canDiscuss ? workstyleSetupHref(team.team_id, area) : null);
  const rolesHref = canDiscuss ? `/teams/${encodeURIComponent(team.team_id)}/setup/roles_responsibilities` : null;

  const lead = teamLead(findings.map(({ finding }) => finding), locale);
  const nuance = findings.filter(({ finding }) => finding.kind === "nuance");
  // --- Weitere Gespraechsanlaesse: Verantwortung und Vorhaben, feste Reihenfolge, keine Rangliste ---
  const otherCards: ConversationCard[] = [
    ...openResponsibilityRows(team.people, team.taxonomy.areas).slice(0, 2).map((row) => ({
      label: reportText(locale, "Verantwortung", "Responsibilities"),
      question: row.states.includes("OPEN_INTERNAL")
        ? locale === "en" ? `No one has indicated that they want responsibility for ${areaName(row.area.area_id, locale)} yet. Who will take it on, or will we use external support?` : `Für ${areaName(row.area.area_id, locale)} möchte bisher niemand Verantwortung übernehmen. Wer kümmert sich – oder lösen wir es extern?`
        : locale === "en" ? `Several people would like to take responsibility for ${areaName(row.area.area_id, locale)}. Who will take responsibility, and who will support them?` : `Für ${areaName(row.area.area_id, locale)} möchten mehrere Verantwortung übernehmen. Wer verantwortet es, und wer unterstützt?`,
      context: null,
      href: rolesHref,
      claim: row.states.includes("OPEN_INTERNAL") ? "CAPABILITY.OPEN_INTERNAL" : "CAPABILITY.MULTI_COVERED",
    })),
    ...[...new Set(differing.filter((a) => a.different).map((a) => a.item.section))].slice(0, 2).map((section) => ({
      label: reportText(locale, "Vorhaben", "Venture"),
      question: locale === "en" ? `Your expectations for “${alignmentSectionTitle(section, locale)}” differ. What should apply to your venture?` : `Ihr erwartet bei „${alignmentSectionTitle(section, locale)}“ Unterschiedliches. Was soll für euer Vorhaben gelten?`,
      context: null,
      href: null,
      claim: `VENTURE.DIFFERENT.${section}`,
    })),
  ];
  const shownCards = otherCards.slice(0, 6);

  return (
    <div className={`ws-report space-y-12 ${full ? "ws-print-full" : ""}`} lang={locale}>
      <section id="gespraech" aria-labelledby="ws-talk-title" className="ws-cover">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">{reportText(locale, "Euer Zusammenspiel · Arbeitsweise", "Your working together · workstyle")}</p>
        <h2 id="ws-talk-title" className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{reportText(locale, "Das Wichtigste für euer Gespräch", "What matters most for your conversation")}</h2>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={reportText(locale, "Wer vergleicht", "Who is compared")}>
          {team.people.map((p, n) => (
            <li key={p.person_id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3.5 text-sm font-medium text-slate-900">
              <span aria-hidden className={`h-5 w-5 rounded-full ${["bg-violet-700", "bg-cyan-600", "bg-fuchsia-600", "bg-amber-600"][n % 4]}`} />
              {p.name}
            </li>
          ))}
        </ul>
        {lead && <p className="mt-5 max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 text-[17px] leading-8 text-slate-800 sm:p-6">{lead}</p>}
      </section>

      <WorkstyleGlance
        locale={locale}
        people={people}
        title={reportText(locale, "Alle sechs Bereiche auf einen Blick", "All six areas at a glance")}
        sentences={Object.fromEntries(findings.map(({ area }) => [area.key, ""]))}
        states={Object.fromEntries(findings.filter(({ finding }) => finding.kind !== "insufficient").map(({ area, finding }) => [area.key, { label: (locale === "en" ? STATE_EN : STATE_DE)[finding.kind as "similar" | "nuance" | "opposite"], tone: finding.kind as "similar" | "nuance" | "opposite" }]))}
      />

      {opposite.length > 0 && (
        <section aria-labelledby="ws-clarify-title">
          <h2 id="ws-clarify-title" className="text-2xl font-semibold tracking-tight text-slate-950">{reportText(locale, "Das solltet ihr vor dem Gründen klären", "What to settle before you found")}</h2>
          <div className="mt-5 grid gap-4">
            {opposite.map(({ area, finding }) => {
              const example = (finding.hypothesis ?? "").replace(/^(Zum Beispiel|For example),? ?/, "");
              return (
                <article key={area.key} className="ws-text-card ws-friction rounded-2xl border border-slate-200 border-t-[3px] border-t-amber-700/80 bg-white p-5 sm:p-6" data-claim={finding.claim}>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">{reportText(locale, "Hier zieht ihr in entgegengesetzte Richtungen", "Here you pull in opposite directions")}</span>
                    <h3 className="text-lg font-semibold text-slate-950">{area.team}</h3>
                  </div>
                  <dl className="mt-4 grid gap-4">
                    <div className="grid gap-1 sm:grid-cols-[9rem_1fr] sm:gap-4">
                      <dt className="pt-0.5 text-xs font-semibold text-slate-500">{reportText(locale, "Was ist verschieden", "What differs")}</dt>
                      <dd className="max-w-3xl text-[15px] leading-7 text-slate-900">{finding.summary}</dd>
                    </div>
                    {example && (
                      <div className="grid gap-1 sm:grid-cols-[9rem_1fr] sm:gap-4">
                        <dt className="pt-0.5 text-xs font-semibold text-slate-500">{reportText(locale, "Zum Beispiel", "For example")}</dt>
                        <dd className="max-w-3xl text-[15px] leading-7 text-slate-700">{example.charAt(0).toUpperCase() + example.slice(1)}</dd>
                      </div>
                    )}
                  </dl>
                  {finding.question && (
                    <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-amber-900">{reportText(locale, "Legt vor dem Gründen fest", "Agree before you found")}</p>
                      <p className="mt-1 max-w-3xl text-[15px] font-medium leading-7 text-slate-900">{finding.question}</p>
                      {setupHref(area.key) && (
                        <Link className="ws-no-print mt-3 inline-block rounded-full border border-amber-300 bg-white px-3.5 py-1.5 text-sm font-semibold text-amber-900 hover:border-amber-700" href={setupHref(area.key)!}>
                          {reportText(locale, "Im Founder Setup festhalten", "Record in Founder Setup")}
                        </Link>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {(nuance.length > 0 || similar.length > 0 || close.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {nuance.length > 0 && (
            <section aria-labelledby="ws-differ-title" className="ws-text-card rounded-2xl border border-slate-200 bg-white p-5">
              <h2 id="ws-differ-title" className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{reportText(locale, "Wo ihr etwas verschieden arbeitet", "Where you work a little differently")}</h2>
              <ul className="mt-3 space-y-3">
                {nuance.map(({ area, finding }) => (
                  <li key={area.key} className="text-sm leading-6 text-slate-700" data-claim={finding.claim}>
                    <span className="block font-semibold text-slate-950">{area.team}</span>
                    {finding.summary}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(similar.length > 0 || close.length > 0) && (
            <section aria-labelledby="ws-similar-title" className="ws-text-card rounded-2xl border border-slate-200 bg-white p-5">
              <h2 id="ws-similar-title" className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{reportText(locale, "Wo ihr ähnlich arbeitet", "Where you work similarly")}</h2>
              <ul className="mt-3 space-y-3">
                {[...similar, ...close].map(({ area, finding }) => (
                  <li key={area.key} className="text-sm leading-6 text-slate-700" data-claim={finding.claim}>
                    <span className="block font-semibold text-slate-950">{area.team}</span>
                    {finding.summary}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {shownCards.length > 0 && (
        <section aria-labelledby="ws-more-title">
          <h2 id="ws-more-title" className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{reportText(locale, "Außerdem lohnt sich ein Gespräch über", "Also worth talking about")}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {shownCards.map((card) => (
              <li key={card.question} className="ws-talk-card ws-text-card flex flex-col rounded-2xl border border-violet-100 bg-gradient-to-br from-white to-violet-50/60 p-4" data-claim={card.claim}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-700">{card.label}</p>
                <p className="mt-2 text-base font-medium leading-7 text-slate-900">{card.question}</p>
                {card.href && (
                  <Link className="ws-no-print mt-auto pt-3 text-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-950" href={card.href}>
                    {reportText(locale, "Im Founder Setup festhalten", "Record in Founder Setup")}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="max-w-3xl text-sm leading-6 text-slate-600">
        {reportText(locale, "Haltet fest, welche Absprache ihr ausprobiert und wann ihr sie gemeinsam überprüft. Eine Absprache gilt erst, wenn alle sie im Founder Setup bestätigt haben.", "Record which arrangement you will try and when you will review it together. An arrangement only becomes an agreement when everyone has confirmed it in Founder Setup.")}
      </p>

      <section id="arbeitsweisen" aria-labelledby="ws-work-title">
        <h2 id="ws-work-title" className="text-2xl font-semibold tracking-tight text-slate-950">{reportText(locale, "Bereich für Bereich", "Each area in detail")}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {reportText(locale, "Die Einzelheiten je Bereich – aufklappen, wenn ihr tiefer einsteigen wollt. Gruppen erscheinen in der Reihenfolge der Antwortskala, nicht nach Größe.", "Open each area to explore the details. Groups appear in response-scale order, not by size.")}
        </p>
        <div className="mt-4 grid gap-3">
          {findings.map(({ area, finding }) => (
            <AreaDetails locale={locale} key={area.key} title={area.team} finding={finding} href={setupHref(area.key)} open={full} />
          ))}
        </div>
        <details className="ws-appendix mt-4 rounded-2xl border border-slate-200 bg-white/70 p-4" open={full}>
          <summary className={DETAILS_SUMMARY_CLASS}>{reportText(locale, "Alle Antworten im Detail", "All responses in detail")}</summary>
          <div className="mt-5">
            <WorkstyleSignature locale={locale} people={people} />
          </div>
        </details>
      </section>

      <ComponentMatrix locale={locale} people={team.people} areas={team.taxonomy.areas} />

      <section id="venture" aria-labelledby="ws-venture-title">
        <h2 id="ws-venture-title" className="text-2xl font-semibold tracking-tight text-slate-950">{reportText(locale, "Was ihr aufbauen wollt", "What you want to build")}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {reportText(locale, "Getrennt von euren Arbeitsweisen: eure Wünsche und Erwartungen an dieses konkrete Vorhaben – kein beobachtetes Verhalten und noch keine Vereinbarung. Fehlende Antworten sind keine Aussage über eine Person.", "Separate from workstyle: your wishes and expectations for this specific venture, not observed behavior or an agreement. Missing responses say nothing about a person.")}
        </p>
        {!answered.length ? (
          <p className="mt-4 text-sm">
            {reportText(locale, "Für dieses Vorhaben hat noch niemand Antworten abgegeben. Abgegebene Antworten sehen alle im Team.", "No one has submitted responses for this venture yet. Everyone on the team can see submitted responses.")}
            {/* Phase 12C.1C: Der Fragebogen ist ein Founder-Weg - Advisors (canDiscuss=false) sehen keinen CTA. */}
            {canDiscuss ? (
              <>
                {" "}
                <Link className="underline" href={`/founder-alignment/vorhaben/beta?venture=${team.team_id}`}>
                  {reportText(locale, "Zum Fragebogen", "Go to questionnaire")}
                </Link>
              </>
            ) : null}
          </p>
        ) : (
          <>
            {differing.length > 0 ? (
              [...new Set(differing.map((a) => a.item.section))].map((section) => (
                <section key={section} className="mt-6">
                  <h3 className="text-lg font-semibold">{alignmentSectionTitle(section, locale)}</h3>
                  {differing
                    .filter((a) => a.item.section === section)
                    .map((a) => (
                      <article key={a.item.itemId} className="ws-text-card mt-3 rounded-xl border border-slate-200 bg-white p-4">
                        <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">{alignmentDisplayText(a.status, locale)}</p>
                        <p className="mt-1 text-sm font-medium leading-6">{alignmentDisplayItem(a.item, locale).prompt}</p>
                        {a.ambiguous && (
                          <p className="mt-2 text-sm leading-6">
                            {reportText(locale, "Diese Frage bezieht sich auf eine einzelne andere Person. Bei mehr als zwei Foundern ist nicht eindeutig, wer gemeint war; deshalb wird daraus kein Teamvergleich abgeleitet.", "This question refers to one other person. With more than two founders, it is unclear who was meant, so no team comparison is drawn from it.")}
                          </p>
                        )}
                        <ul className="mt-2 space-y-1 text-sm leading-6">
                          {groupedAnswers(a.entries, locale).map((g) => (
                            <li key={g.names.join()}>
                              <span className="font-medium">{g.names.join(", ")}:</span> {g.text}
                            </li>
                          ))}
                        </ul>
                      </article>
                    ))}
                </section>
              ))
            ) : (
              <p className="mt-4 text-sm">{reportText(locale, "In den gemeinsam beantworteten Fragen habt ihr ähnliche Erwartungen.", "You have similar expectations in the questions you have all answered.")}</p>
            )}
            {incomplete.length > 0 && (
              <p className="mt-4 text-sm text-slate-600">
                {locale === "en" ? `${incomplete.length} ${incomplete.length === 1 ? "question is" : "questions are"} still awaiting responses from some team members.` : <>Zu {incomplete.length === 1 ? "einer Frage" : `${incomplete.length} Fragen`} liegen noch nicht von allen Antworten vor.</>}
              </p>
            )}
            {similarVenture.length > 0 && (
              <details className="ws-appendix mt-4 rounded-2xl border border-slate-200 bg-white/70 p-4" open={full}>
                <summary className={DETAILS_SUMMARY_CLASS}>{reportText(locale, "Ähnlich beantwortete Fragen", "Questions answered similarly")} ({similarVenture.length})</summary>
                <ul className="mt-4 space-y-2 text-sm leading-6">
                  {similarVenture.map((a) => (
                    <li key={a.item.itemId}>
                      {alignmentDisplayItem(a.item, locale).prompt} <span className="text-slate-600">– {readoutText(a.entries[0].entry ? alignmentDisplayEntry(a.entries[0].entry, locale) : null, locale)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </section>

      <section id="vereinbarungen" aria-labelledby="ws-setup-title">
        <h2 id="ws-setup-title" className="text-2xl font-semibold tracking-tight text-slate-950">{reportText(locale, "Was ihr bereits vereinbart habt", "What you have already agreed")}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {reportText(locale, "Nur Vereinbarungen aus Founder Setup, die alle aktuellen Mitglieder bestätigt haben. Alles andere ist noch nicht vereinbart – auch dort, wo ihr ähnlich antwortet.", "Only agreements from Founder Setup that all current members have confirmed. Everything else hasn't been agreed yet, even where your responses are similar.")}
        </p>
        {team.setup.length ? (
          <div className="mt-5 grid gap-4">
            {team.setup.map((s) => (
              <article key={s.item_key} className="ws-text-card rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="font-semibold">
                  {(setupCopy.setup.items as Record<string, { title: string }>)[s.item_key]?.title ?? s.item_key}
                </h3>
                <p className="mt-2 text-sm">
                  {(setupCopy.setup.outcomes as Record<string, string>)[s.resolution_status] ?? s.resolution_status}
                </p>
                {s.note && <p className="mt-2 whitespace-pre-wrap text-sm leading-6"><UserText text={s.note} /></p>}
                <p className="mt-2 text-xs text-slate-500">{reportText(locale, "Bestätigt am", "Confirmed on")} {new Date(s.confirmed_at).toLocaleDateString(locale === "en" ? "en-US" : "de-DE")}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm">{reportText(locale, "Es gibt noch keine Vereinbarungen, die alle aktuellen Mitglieder bestätigt haben.", "There are no agreements that all current members have confirmed yet.")}</p>
        )}
        {team.setup_available && (
          <Link className="ws-no-print mt-4 inline-block underline" href={`/teams/${team.team_id}/setup`}>
            {reportText(locale, "Founder Setup öffnen", "Open Founder Setup")}
          </Link>
        )}
      </section>

      <section aria-labelledby="ws-team-method-title" className="ws-text-card rounded-2xl border border-slate-200 bg-white/70 p-5">
        <h2 id="ws-team-method-title" className="text-base font-semibold">{reportText(locale, "So lest ihr das", "How to read this report")}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {reportText(locale, "Dieser Bericht stellt eure Selbstauskünfte nebeneinander. Er sagt nicht, wie gut ihr zusammenpasst, sondern zeigt, wie eure Zusammenarbeit aussehen könnte und worüber sich ein Gespräch lohnt. Ähnlichkeit ist kein Ziel, ein Unterschied kein Makel – beides sind Gesprächsanlässe, keine Bewertung. Wie euer Vorgehen beim jeweils anderen ankommt, misst der Bericht nicht. Das Workstyle-Instrument ist noch in Entwicklung.", "This report shows your self-reported responses side by side. It does not rate compatibility. It shows what working together might look like and what you could discuss. Similarity is not a goal, and difference is not a flaw. Both are discussion points, not ratings. The report does not measure how others experience your approach. The workstyle instrument is still in development.")}
        </p>
      </section>
    </div>
  );
}

/**
 * Gleiche Antworten zusammengefasst, in der Reihenfolge der Personen - nicht
 * nach Gruppengroesse. Eine einzelne Antwort steht gleichwertig neben einer
 * Gruppe; es gibt keine Mehrheit.
 */
function groupedAnswers(entries: { personId: string; name: string; entry: Parameters<typeof readoutText>[0] }[], locale: AppLocale) {
  const groups: { names: string[]; text: string }[] = [];
  for (const e of entries) {
    const text = readoutText(e.entry ? alignmentDisplayEntry(e.entry, locale) : null, locale) ?? reportText(locale, "Keine Antwort sichtbar", "No response visible");
    const group = groups.find((g) => g.text === text);
    if (group) group.names.push(e.name);
    else groups.push({ names: [e.name], text });
  }
  return groups;
}

function AreaDetails({ title, finding, href, open, locale }: { locale: AppLocale; title: string; finding: TeamAreaFinding; href: string | null; open: boolean }) {
  return (
    <details className="ws-details ws-text-card rounded-2xl border border-slate-200 bg-white p-4" data-claim={finding.claim} open={open}>
      <summary className={`${DETAILS_SUMMARY_CLASS} ws-summary-keep`}>
        <span className="text-base font-semibold text-slate-950">{title}</span>
        <span className="ml-2 text-sm font-normal text-slate-500">{(locale === "en" ? GLANCE_EN : GLANCE_LINE)[finding.kind]}</span>
      </summary>
      {finding.kind === "opposite" ? (
        <p className="mt-3 text-sm leading-6 text-slate-600">{reportText(locale, "Was das heißt und was ihr festlegen solltet, steht oben. Hier die Antworten, aus denen es sich ergibt.", "What this means and what to agree on is above. Here are the responses it comes from.")}</p>
      ) : (
        <p className="mt-3 text-sm leading-6 text-slate-800">{finding.summary}</p>
      )}
      {finding.situations.map((s) => (
        <div key={s.item} className="mt-3 border-t border-slate-100 pt-3">
          <p className="text-sm font-medium leading-6">{s.label.charAt(0).toUpperCase() + s.label.slice(1)}</p>
          <ul className="mt-1 space-y-1 text-sm leading-6">
            {s.groups.map((g) => (
              <li key={g.names.join()}>
                <span className="font-medium">{g.names.join(", ")}:</span> {g.answers.join(" / ")}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {finding.kind === "similar" && finding.question && <p className="mt-3 text-sm font-medium leading-6">{finding.question}</p>}
      {href && finding.kind === "similar" && finding.question && (
        <Link className="ws-no-print mt-2 inline-block text-sm underline" href={href}>
          {reportText(locale, "Im Founder Setup festhalten", "Record in Founder Setup")}
        </Link>
      )}
    </details>
  );
}
