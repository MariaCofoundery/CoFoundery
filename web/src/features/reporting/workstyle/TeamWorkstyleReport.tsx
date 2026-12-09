import type { AppLocale } from "@/i18n/config";
import { workstyleAreas, reportText } from "./display";
import capabilityEn from "../../../../messages/en/capability.json";
import setupEn from "../../../../messages/en/teams.json";
import { workstyleSetupHref } from "./setupHandoff";
import Link from "next/link";
import { Fragment } from "react";
import {
  distinctNames,
  firstNames,
  validProductTeam,
  type AreaKey,
  type ProductTeam,
} from "@/features/reporting/workstyle/model";
import { teamAreaFinding, teamLead } from "@/features/reporting/workstyle/narrative";
import { ReportTabs } from "@/features/reporting/workstyle/ReportTabs";
import { TeamWorkstyleSummary } from "@/features/reporting/workstyle/TeamWorkstyleSummary";
import { WorkstyleSignature } from "@/features/reporting/workstyle/WorkstyleSignature";
import { openResponsibilityRows } from "@/features/reporting/workstyle/ComponentMatrix";
import { ComponentTable } from "@/features/reporting/langbericht/ComponentTable";
import capabilityDe from "../../../../messages/de/capability.json";
import setupDe from "../../../../messages/de/teams.json";
import "@/features/reporting/workstyle/report.css";
import { UserText } from "@/features/ui/UserText";

type ConversationCard = { label: string; question: string; context: string | null; href: string | null; claim: string };

const areaName = (key: string, locale: AppLocale) => ((locale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>)[key] ?? key;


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
 * 9. reportText(locale, "Was der Bericht aussagt und was nicht", "What this report says and what it does not")
 */
export function TeamWorkstyleReport({
  team: input,
  locale = "de",
  canDiscuss = false,
  full = false,
  startupType = null,
  typeHref,
  audience = "team",
  ventureHref = null,
}: {
  team: ProductTeam;
  locale?: AppLocale;
  canDiscuss?: boolean;
  full?: boolean;
  /** Art des Vorhabens fuer die Kernbereiche in der Komponenten-Aufstellung (nur eine Ansicht, nichts wird gespeichert). */
  startupType?: string | null;
  /** Wer liest: das Team (Ihr-Form) oder die Begleitung im Team-Arbeitsplatz (dritte Person, Fragen bleiben Ihr-Form). */
  audience?: "team" | "staff";
  typeHref?: (id: string | null) => string;
  /** Nur Begleitung: der Vorhaben-Vergleich im Team-Arbeitsplatz des Programms (`null`, wenn das Programm ihn nicht sehen darf). */
  ventureHref?: string | null;
}) {
  const setupCopy = locale === "en" ? setupEn : setupDe;
  if (!validProductTeam(input))
    return <p>{reportText(locale, "Die geteilten Arbeitsprofile sind noch nicht gemeinsam auswertbar.", "The shared workstyle profiles cannot be summarized together yet.")}</p>;
  const team = { ...input, people: distinctNames(firstNames(input.people)) };
  const members = team.people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
  const people = members.map((m) => ({ id: m.person_id, name: m.name, profile: m.profile }));
  // Begleitung (03.12.2026): Beschreibungen in der dritten Person, Fragen in der Ihr-Form (abgenommen: https://claude.ai/artifact/MKZiKDbsvVBe4demDHzzBU).
  const staff = audience === "staff";
  const findings = workstyleAreas(locale).map((area) => ({ area, finding: teamAreaFinding(members, area.key, locale, audience) }));
  const setupHref = (area: AreaKey) => (canDiscuss ? workstyleSetupHref(team.team_id, area) : null);
  const rolesHref = canDiscuss ? `/teams/${encodeURIComponent(team.team_id)}/setup/roles_responsibilities` : null;
  // Die Wege zur ganzen Vorhaben-Auswertung: das Team hat Vergleich, ausfuehrlichen Bericht und Klaerblatt; die Begleitung nur den Vergleich ihres Programms.
  const teamBase = `/teams/${encodeURIComponent(team.team_id)}`;
  const ventureEntries: { title: string; text: string; href: string }[] = staff
    ? ventureHref
      ? [{ title: reportText(locale, "Vorhaben-Vergleich", "Venture comparison"), text: reportText(locale, "Die Antworten des Teams zum Vorhaben, Frage für Frage nebeneinander.", "The team's answers about the venture, question by question side by side."), href: ventureHref }]
      : []
    : canDiscuss
      ? [
          { title: reportText(locale, "Vorhaben-Vergleich", "Venture comparison"), text: reportText(locale, "Eure Antworten zu Ziel, Zeit, Geld, Tempo und Entscheiden nebeneinander.", "Your answers on goals, time, money, pace and decisions side by side."), href: `${teamBase}/vorhaben-beta` },
          { title: reportText(locale, "Ausführlicher Bericht", "Full report"), text: reportText(locale, "Alles am Stück, zum Lesen, Drucken und als PDF.", "Everything in one go, to read, print or save as PDF."), href: `${teamBase}/langbericht` },
          { title: reportText(locale, "Klärblatt", "Clarification sheet"), text: reportText(locale, "Was ihr vor dem Gründen festlegt.", "What to settle before you found."), href: `${teamBase}/klaeren` },
        ]
      : [];

  const hasOpposite = findings.some(({ finding }) => finding.kind === "opposite");
  // Mit Gegensaetzen nur ein kurzer Satz und die Themen als Etiketten; sonst der ganze Einstiegssatz.
  const lead = teamLead(findings.map(({ finding }) => finding), locale, { short: hasOpposite, size: members.length, audience });
  // --- Weitere Gespraechsanlaesse: Verantwortung und Vorhaben, feste Reihenfolge, keine Rangliste ---
  const otherCards: ConversationCard[] = [
    ...openResponsibilityRows(team.people, team.taxonomy.areas).slice(0, 2).map((row) => ({
      label: reportText(locale, "Fähigkeiten & Verantwortung", "Skills & responsibility"),
      question: row.states.includes("OPEN_INTERNAL")
        ? locale === "en" ? `No one has indicated that they want responsibility for ${areaName(row.area.area_id, locale)} yet. Who will take it on, or will we use external support?` : `Für ${areaName(row.area.area_id, locale)} möchte bisher niemand Verantwortung übernehmen. Wer kümmert sich – oder lösen wir es extern?`
        : locale === "en" ? `Several people would like to take responsibility for ${areaName(row.area.area_id, locale)}. Who will take responsibility, and who will support them?` : `Für ${areaName(row.area.area_id, locale)} möchten mehrere Verantwortung übernehmen. Wer verantwortet es, und wer unterstützt?`,
      context: null,
      href: rolesHref,
      claim: row.states.includes("OPEN_INTERNAL") ? "CAPABILITY.OPEN_INTERNAL" : "CAPABILITY.MULTI_COVERED",
    })),
  ];
  const shownCards = otherCards.slice(0, 6);

  return (
    <div className={`ws-report rp-sheet ${full ? "ws-print-full" : ""}`} lang={locale}>
      <header id="gespraech" className="rp-cover">
        <div>
          <p className="rp-eyebrow">{staff ? reportText(locale, "Zusammenspiel des Teams · Arbeitsweise", "How the team works together · work style") : reportText(locale, "Euer Zusammenspiel · Arbeitsweise", "How you work together · work style")}</p>
          <h2 id="ws-talk-title" className="rp-title">{staff ? reportText(locale, "Das Wichtigste fürs Gespräch mit dem Team", "What matters most for your conversation with the team") : reportText(locale, "Das Wichtigste für euer Gespräch", "What matters most for your conversation")}</h2>
          <ul className="rp-people" aria-label={reportText(locale, "Wer vergleicht", "Who is compared")}>
            {team.people.map((p, n) => (
              <li key={p.person_id} className={`rp-c${n % 4}`}>
                <i aria-hidden />
                {p.name}
              </li>
            ))}
          </ul>
        </div>
        <svg className="rp-cover-deco" viewBox="0 0 220 120" aria-hidden="true">
          <circle cx="82" cy="60" r="46" className="ca" />
          <circle cx="138" cy="60" r="46" className="cb" />
          <circle cx="82" cy="60" r="3.5" className="fa" />
          <circle cx="138" cy="60" r="3.5" className="fb" />
          <path d="M10 112 H210" className="ln" />
        </svg>
      </header>

      <ReportTabs
        label={reportText(locale, "Abschnitte des Berichts", "Report sections")}
        tabs={[
          {
            id: "zusammenspiel",
            label: reportText(locale, "Zusammenspiel", "Working together"),
            children: (
              <Fragment key="zusammenspiel">
                {lead && (
                  <section aria-label={reportText(locale, "Kurz gesagt", "In short")}>
                    <p className="rp-lead" style={{ marginTop: 0 }}>{lead}</p>
                    {hasOpposite && (
                      <div className="rp-chips">
                        {findings
                          .filter(({ finding }) => finding.kind === "opposite")
                          .map(({ area }) => (
                            <a key={area.key} className="rp-chip ws-no-print" href={`#k-${area.key}`}>
                              {area.team}
                            </a>
                          ))}
                      </div>
                    )}
                  </section>
                )}

                <TeamWorkstyleSummary findings={findings} people={people} locale={locale} setupHref={setupHref} audience={audience} />

                {shownCards.length > 0 && (
                  <section aria-labelledby="ws-more-title">
                    <h2 id="ws-more-title" className="rp-label">{reportText(locale, "Außerdem lohnt sich ein Gespräch über", "Also worth talking about")}</h2>
                    <ul className="rp-more">
                      {shownCards.map((card) => (
                        <li key={card.question} className="ws-talk-card ws-text-card" data-claim={card.claim}>
                          <span className="rp-more-label">{card.label}</span>
                          <p>{card.question}</p>
                          {card.href && (
                            <Link className="ws-no-print rp-btn" href={card.href}>
                              {reportText(locale, "Im Founder Setup festhalten", "Record in Founder Setup")}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <p className="rp-note" style={{ marginTop: 0 }}>
                  {staff
                    ? reportText(locale, "Absprachen hält das Team im Founder Setup fest. Sie gelten erst, wenn alle sie bestätigt haben.", "The team records arrangements in Founder Setup. They only count once everyone has confirmed them.")
                    : reportText(locale, "Haltet fest, welche Absprache ihr ausprobiert und wann ihr sie gemeinsam überprüft. Eine Absprache gilt erst, wenn alle sie im Founder Setup bestätigt haben.", "Record which arrangement you will try and when you will review it together. An arrangement only becomes an agreement when everyone has confirmed it in Founder Setup.")}
                </p>

                <details className="ws-appendix rp-how" open={full}>
                  <summary>{reportText(locale, "Alle Antworten im Detail", "All responses in detail")}</summary>
                  <div className="mt-5">
                    <WorkstyleSignature locale={locale} people={people} />
                  </div>
                </details>
              </Fragment>
            ),
          },
          {
            id: "verantwortung",
            label: reportText(locale, "Fähigkeiten & Verantwortung", "Skills & responsibility"),
            children: (
              <Fragment key="verantwortung">
      {/* Durchsicht 30.11.2026: dieselbe Tabelle wie im Langbericht - eine Darstellung der Komponenten statt Karten hier und Tabelle dort.
          Der `lb`-Rahmen liefert nur Farben und Schrift der Tabelle. */}
      <div className="lb lb-e" id="komponenten">
        <ComponentTable locale={locale} people={team.people} areas={team.taxonomy.areas} startupType={startupType} typeHref={typeHref} audience={audience} />
      </div>

              </Fragment>
            ),
          },
          {
            id: "vorhaben",
            label: reportText(locale, "Vorhaben", "Venture"),
            children: (
              <section key="vorhaben" id="venture" aria-labelledby="ws-venture-title">
                <h2 id="ws-venture-title" className="text-2xl font-semibold tracking-tight text-slate-950">{staff ? reportText(locale, "Was das Team aufbauen will", "What the team wants to build") : reportText(locale, "Was ihr aufbauen wollt", "What you want to build")}</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                  {staff
                    ? reportText(locale, "Getrennt von den Arbeitsweisen: die Wünsche und Erwartungen der Einzelnen an dieses Vorhaben, kein beobachtetes Verhalten und noch keine Vereinbarung. Den Vergleich siehst du im Reiter „Vorhaben“, wenn er auf der Liste des Programms steht und alle abgegeben und geteilt haben.", "Separate from the work styles: each person's wishes and expectations for this venture, not observed behaviour and not yet an agreement. You see the comparison in the “Venture” tab if it is on the programme's list and everyone has submitted and shared.")
                    : reportText(locale, "Getrennt von euren Arbeitsweisen: eure Wünsche und Erwartungen an dieses konkrete Vorhaben – kein beobachtetes Verhalten und noch keine Vereinbarung. Den Vergleich gibt es für das Team auf einer eigenen Seite: Er erscheint, sobald alle abgegeben und geteilt haben.", "Separate from your workstyles: your wishes and expectations for this specific venture – not observed behavior and not yet an agreement. The comparison has its own page for the team: it appears once everyone has submitted and shared.")}
                </p>
                {/* Wege in die ganze Auswertung zum Vorhaben (09.12.2026, Rueckmeldung: der Reiter zeigte nur einen Satz und einen Knopf, fuer die
                    Begleitung gar keinen). Die Seiten selbst sagen, wenn noch etwas fehlt - der Weg dorthin steht immer da. */}
                {ventureEntries.length > 0 ? (
                  <ul className="ws-no-print mt-5 grid gap-3 sm:grid-cols-3" data-venture-entries>
                    {ventureEntries.map((entry, index) => (
                      <li key={entry.href} className="flex">
                        <Link
                          href={entry.href}
                          className={`flex w-full flex-col gap-1 rounded-2xl border p-4 transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${index === 0 ? "border-violet-300 bg-violet-50" : "border-slate-200 bg-white"}`}
                        >
                          <span className="text-[15px] font-semibold text-slate-950">{entry.title} →</span>
                          <span className="text-[13.5px] leading-5 text-slate-600">{entry.text}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ),
          },
          {
            id: "vereinbarungen",
            label: reportText(locale, "Vereinbarungen", "Agreements"),
            children: (
              <Fragment key="vereinbarungen">
      <section id="vereinbarungen" aria-labelledby="ws-setup-title">
        <h2 id="ws-setup-title" className="text-2xl font-semibold tracking-tight text-slate-950">{staff ? reportText(locale, "Was das Team bereits vereinbart hat", "What the team has already agreed") : reportText(locale, "Was ihr bereits vereinbart habt", "What you have already agreed")}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {staff
            ? reportText(locale, "Nur Vereinbarungen aus Founder Setup, die alle aktuellen Mitglieder bestätigt haben. Alles andere ist noch nicht vereinbart, auch dort, wo sie ähnlich antworten.", "Only agreements from Founder Setup that all current members have confirmed. Everything else hasn't been agreed yet, even where their responses are similar.")
            : reportText(locale, "Nur Vereinbarungen aus Founder Setup, die alle aktuellen Mitglieder bestätigt haben. Alles andere ist noch nicht vereinbart – auch dort, wo ihr ähnlich antwortet.", "Only agreements from Founder Setup that all current members have confirmed. Everything else hasn't been agreed yet, even where your responses are similar.")}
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
        {team.setup_available && !staff && (
          <Link className="ws-no-print mt-4 inline-block underline" href={`/teams/${team.team_id}/setup`}>
            {reportText(locale, "Founder Setup öffnen", "Open Founder Setup")}
          </Link>
        )}
      </section>

              </Fragment>
            ),
          },
        ]}
      />

      <section aria-labelledby="ws-team-method-title" className="ws-text-card rounded-2xl border border-slate-200 bg-white/70 p-5">
        <h2 id="ws-team-method-title" className="text-base font-semibold">{reportText(locale, "Was der Bericht aussagt und was nicht", "What this report says and what it does not")}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {staff
            ? reportText(locale, "Dieser Bericht stellt die Selbstauskünfte des Teams nebeneinander. Er sagt nicht, wie gut die Personen zusammenpassen, sondern zeigt, wie ihre Zusammenarbeit aussehen könnte und worüber sich ein Gespräch lohnt. Ähnlichkeit ist kein Ziel, ein Unterschied kein Makel. Wie das Vorgehen der einen bei den anderen ankommt, misst der Bericht nicht. Das Instrument ist noch in Entwicklung.", "This report shows the team's self-reported responses side by side. It does not rate how well the people fit together; it shows what their collaboration might look like and what is worth talking about. Similarity is not a goal, and difference is not a flaw. The report does not measure how one person's approach lands with the others. The instrument is still in development.")
            : reportText(locale, "Dieser Bericht stellt eure Selbstauskünfte nebeneinander. Er sagt nicht, wie gut ihr zusammenpasst, sondern zeigt, wie eure Zusammenarbeit aussehen könnte und worüber sich ein Gespräch lohnt. Ähnlichkeit ist kein Ziel, ein Unterschied kein Makel – beides sind Gesprächsanlässe, keine Bewertung. Wie euer Vorgehen beim jeweils anderen ankommt, misst der Bericht nicht. Das Workstyle-Instrument ist noch in Entwicklung.", "This report shows your self-reported responses side by side. It does not rate compatibility. It shows what working together might look like and what you could discuss. Similarity is not a goal, and difference is not a flaw. Both are discussion points, not ratings. The report does not measure how others experience your approach. The workstyle instrument is still in development.")}
        </p>
      </section>
    </div>
  );
}
