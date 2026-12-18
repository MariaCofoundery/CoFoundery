import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import { openResponsibilityList } from "@/features/reporting/workstyle/ComponentMatrix";
import type { CapabilityPerson } from "@/features/reporting/workstyle/componentsModel";
import type { CapabilityArea } from "@/features/capability/capabilityTypes";
import { reportText, workstyleAreas } from "@/features/reporting/workstyle/display";
import { distinctNames, firstNames, validProductTeam, type ProductTeam } from "@/features/reporting/workstyle/model";
import { teamAreaFinding } from "@/features/reporting/workstyle/narrative";
import { workstyleSetupHref } from "@/features/reporting/workstyle/setupHandoff";
import type { FounderSetupReadModel } from "@/features/teams/founderSetupModel";
import capabilityDe from "../../../messages/de/capability.json";
import capabilityEn from "../../../messages/en/capability.json";
import setupDe from "../../../messages/de/teams.json";
import setupEn from "../../../messages/en/teams.json";
import "@/features/reporting/langbericht/langbericht.css";
import "@/features/teams/klaer-blatt.css";

/**
 * "Vor dem Gründen klären" (30.11.2026): ein druckbares Blatt mit allem, was das Team vor dem Gründen miteinander besprechen sollte -
 * aus dem Teambericht (Gegensätze der Arbeitsweise, offene Verantwortung, verschiedene Erwartungen ans Vorhaben) und aus dem Founder Setup
 * (Themen, die noch offen sind). Je Punkt eine Zeile zum Abhaken und Raum für das, was ihr vereinbart. Es zeigt nur Gesprächsanlässe:
 * keine Zahl, kein Fortschrittsbalken, kein Gesamtstand; eine Absprache gilt erst, wenn alle sie im Founder Setup bestätigt haben.
 * Die Auswertungen sind dieselben wie im Teambericht; diese Datei rechnet nichts neu.
 */
type Item = { key: string; title: string; question: string | null; href: string | null };

export function KlaerBlatt({
  team: input,
  setup,
  venture: ventureItems,
  teamId,
  teamLabel,
  locale,
  backHref,
  capability = null,
  staff = false,
  showDuties = true,
}: {
  /** `null`, solange noch nicht alle geteilt haben - dann steht nur der Founder-Setup-Teil. */
  team: ProductTeam | null;
  setup: FounderSetupReadModel | null;
  /** Aus dem Teamvergleich der Beta (die einzige Fassung seit 12.11.2026); `null`, solange nicht alle abgegeben und geteilt haben. */
  venture: { key: string; title: string; question: string | null }[] | null;
  teamId: string;
  teamLabel: string | null;
  locale: AppLocale;
  backHref: string;
  /** Fähigkeiten, die Mitglieder mit dem Team geteilt haben - auch wenn noch nicht alle geteilt haben (dieselbe Quelle wie die
   *  Team-Startseite, Durchsicht 30.11.2026). Nur genutzt, solange der gemeinsame Teambericht noch fehlt. */
  capability?: { people: CapabilityPerson[]; areas: CapabilityArea[]; contributing: number; memberCount: number } | null;
  /**
   * Die Begleitung liest dasselbe Blatt (09.12.2026): keine Wege in Teamseiten und kein Founder-Setup-Teil (die Begleitung sieht nur die gemeinsam
   * bestaetigten Punkte, nie die offenen). Die Fragen bleiben in der Ihr-Form, damit man sie dem Team direkt stellen kann.
   */
  staff?: boolean;
  /** Die offene Verantwortung nur, wenn sie gezeigt werden darf (Begleitung: nur mit „Fähigkeiten“ auf der Liste des Programms, 09.12.2026). */
  showDuties?: boolean;
}) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  const base = `/teams/${encodeURIComponent(teamId)}`;
  const areaName = (key: string) => ((locale === "en" ? capabilityEn : capabilityDe).areaLabels as Record<string, string>)[key] ?? key;
  const setupCopy = (locale === "en" ? setupEn : setupDe).setup.items as Record<string, { title: string; question?: string }>;

  const ready = input && validProductTeam(input) ? { ...input, people: distinctNames(firstNames(input.people)) } : null;

  const work: Item[] = [];
  const duties: Item[] = [];
  const venture: Item[] = [];
  if (ready) {
    const members = ready.people.map((p) => ({ person_id: p.person_id, name: p.name, profile: p.workstyle }));
    for (const area of workstyleAreas(locale)) {
      const finding = teamAreaFinding(members, area.key, locale);
      if (finding.kind === "opposite") work.push({ key: area.key, title: area.team, question: finding.question, href: staff ? null : workstyleSetupHref(ready.team_id, area.key) });
    }
  }
  // Offene Verantwortung: aus dem Teambericht, sonst aus dem, was bisher geteilt ist - dieselbe Regel und Anzahl wie auf der Startseite.
  const dutySource = !showDuties ? null : ready ? { people: ready.people as CapabilityPerson[], areas: ready.taxonomy.areas } : capability && capability.contributing > 0 ? capability : null;
  if (dutySource) {
    for (const row of openResponsibilityList(dutySource.people, dutySource.areas)) {
      const name = areaName(row.area.area_id);
      duties.push({
        key: row.area.area_id,
        title: name,
        question: row.states.includes("OPEN_INTERNAL")
          ? r(`Niemand hat bisher angegeben, dass er oder sie die Verantwortung übernehmen will. Wer kümmert sich, oder holt ihr es von außen?`, `No one has said they want responsibility yet. Who takes it on, or do you bring it in from outside?`)
          : r(`Mehrere möchten Verantwortung übernehmen. Wer trägt sie, und wer unterstützt?`, `Several would like responsibility. Who carries it, and who supports?`),
        href: staff ? null : `${base}/setup/roles_responsibilities`,
      });
    }
  }
  // Das Vorhaben kommt aus dem Teamvergleich der Beta und haengt nicht am Arbeitsweise-Bericht.
  for (const item of ventureItems ?? []) venture.push({ key: item.key, title: item.title, question: item.question, href: staff ? null : `${base}/vorhaben-beta` });
  const open = (!staff && setup?.started ? setup.items : []).filter((item) => item.displayStatus === "open" || item.displayStatus === "discussing" || item.displayStatus === "confirmation_pending");
  const setupItems: Item[] = open.map((item) => ({
    key: item.key,
    title: setupCopy[item.key]?.title ?? item.key,
    question: setupCopy[item.key]?.question ?? null,
    href: `${base}/setup/${item.key}`,
  }));
  const settled = setup?.started ? setup.items.length - open.length : 0;

  const groups: { id: string; title: string; text: string; items: Item[]; link: string }[] = [
    { id: "work", title: r("Eure Arbeitsweise: wo ihr in entgegengesetzte Richtungen zieht", "Your work styles: where you pull in opposite directions"), text: r("Sprecht darüber, bevor ihr etwas entscheidet, das diese Bereiche berührt.", "Talk about these before you decide anything that touches them."), items: work, link: r("Im Founder Setup festhalten", "Record in Founder Setup") },
    { id: "duties", title: r("Verantwortung: wo noch offen ist, wer sich kümmert", "Responsibility: where nobody has taken it on yet"), text: !ready && capability
      ? r(`Nach eigener Angabe der Einzelnen, bisher von ${capability.contributing} von ${capability.memberCount} geteilt. Erfahrung ist kein Verantwortungswunsch.`, `As stated by each person, so far shared by ${capability.contributing} of ${capability.memberCount}. Experience is not a wish to take responsibility.`)
      : r("Nach eigener Angabe der Einzelnen. Erfahrung ist kein Verantwortungswunsch.", "As stated by each person. Experience is not a wish to take responsibility."), items: duties, link: r("Verantwortung im Founder Setup klären", "Clarify responsibility in Founder Setup") },
    { id: "venture", title: r("Euer Vorhaben: wo eure Erwartungen auseinandergehen", "Your venture: where your expectations differ"), text: r("Wünsche an das Vorhaben, kein beobachtetes Verhalten und noch keine Vereinbarung.", "Wishes for the venture, not observed behavior and not yet an agreement."), items: venture, link: r("Zum Vergleich", "To the comparison") },
    { id: "setup", title: r("Founder Setup: Themen, die noch offen sind", "Founder Setup: topics that are still open"), text: setup?.started ? r("Themen, bei denen noch nicht alle zugestimmt haben.", "Topics where not everyone has agreed yet.") : r("Das Founder Setup ist noch nicht begonnen. Es ist der Ort, an dem eure Absprachen gelten.", "Founder Setup has not been started yet. It is where your agreements count."), items: setupItems, link: r("Thema öffnen", "Open topic") },
  ];
  const total = groups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="lb klb" id="klaer-blatt" lang={locale}>
      <div className="lb-bar no-print">
        {staff ? <span /> : (
          <Link href={backHref} className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-small text-ink-soft">
            {r("Zurück", "Back")}
          </Link>
        )}
        <PrintReportButton label={r("Blatt drucken / als PDF", "Print sheet / as PDF")} eventName={null} module="base" />
      </div>
      <section className="lb-page" aria-labelledby="klb-title">
        <p className="lb-kick">{teamLabel ? `${teamLabel} · ` : ""}{r("Vor dem Gründen", "Before you found")}</p>
        <h1 id="klb-title" className="klb-h1">{r("Das solltet ihr vor dem Gründen klären", "What you should clarify before you found")}</h1>
        {staff ? (
          <p className="lb-lead">
            {r(
              "Eine Liste von Gesprächsanlässen aus dem Bericht des Teams. Kein Test und keine Bewertung: Es sind Stellen, an denen ein Gespräch vorher viel spart. Haltet unten fest, was ihr besprecht – eine Absprache gilt erst, wenn alle im Team sie im Founder Setup bestätigt haben.",
              "A list of conversation topics from the team's report. Not a test and not a rating: these are places where talking first saves a lot. Note below what you discuss – an agreement only counts once everyone in the team has confirmed it in Founder Setup.",
            )}
          </p>
        ) : (
          <p className="lb-lead">
            {r(
              "Eine Liste von Gesprächsanlässen aus eurem Bericht und eurem Founder Setup. Kein Test und keine Bewertung: Es sind Stellen, an denen ein Gespräch vorher viel spart. Haltet unten fest, was ihr vereinbart, und bestätigt es danach im Founder Setup.",
              "A list of conversation topics from your report and your Founder Setup. Not a test and not a rating: these are places where talking first saves a lot. Write down below what you agree on, then confirm it in Founder Setup.",
            )}
          </p>
        )}
        {!ready ? (
          <p className="lb-muted">{r("Der Vergleich eurer Arbeitsweisen ist noch nicht verfügbar, weil noch nicht alle geteilt haben. Was schon geteilt ist, steht hier trotzdem.", "The comparison of your work styles is not available yet because not everyone has shared. What has been shared is listed here anyway.")}</p>
        ) : null}
        {total === 0 && ready ? <p className="lb-body">{r("Aus dem Bericht ergibt sich gerade nichts, was ihr unbedingt vorher klären müsstet. Das heißt nicht, dass alles geklärt ist – schaut ins Founder Setup.", "Nothing in the report currently calls for clarifying first. That does not mean everything is settled – look at Founder Setup.")}</p> : null}
        {settled > 0 ? <p className="lb-muted">{settled === 1
              ? r("Ein Thema ist im Founder Setup schon abgeschlossen.", "One topic in Founder Setup is already settled.")
              : r(`Im Founder Setup sind ${settled} Themen schon abgeschlossen.`, `${settled} topics in Founder Setup are already settled.`)}</p> : null}
      </section>

      {groups.filter((g) => !(staff && g.id === "setup")).filter((g) => g.items.length > 0 || (g.id === "setup" && !setup?.started)).map((group) => (
        <section key={group.id} className="lb-page klb-group" aria-labelledby={`klb-${group.id}`}>
          <h2 id={`klb-${group.id}`}>{group.title}</h2>
          <p className="lb-muted">{group.text}</p>
          <ul className="klb-list">
            {group.items.map((item) => (
              <li key={`${group.id}-${item.key}`} className="klb-item">
                <span className="klb-box" aria-hidden="true" />
                <div className="klb-body">
                  <h3>{item.title}</h3>
                  {item.question ? <p>{item.question}</p> : null}
                  <p className="klb-write">{r("Wir vereinbaren:", "We agree:")}</p>
                  <span className="klb-line" aria-hidden="true" />
                  <span className="klb-line" aria-hidden="true" />
                  {item.href ? (
                    <Link href={item.href} className="no-print klb-link">
                      {group.link} →
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {group.id === "setup" && !setup?.started && !staff ? (
            <p className="no-print">
              <Link href={`${base}/setup`} className="klb-link">{r("Founder Setup öffnen", "Open Founder Setup")} →</Link>
            </p>
          ) : null}
        </section>
      ))}
    </div>
  );
}
