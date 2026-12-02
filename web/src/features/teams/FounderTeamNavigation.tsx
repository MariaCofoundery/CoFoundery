import Link from "next/link";
import { TeamTabsActiveIntoView } from "@/features/teams/TeamTabsActiveIntoView";

type NavigationKey =
  | "overview" | "workstyle" | "roles" | "values" | "strengths" | "library"
  | "venture" | "setup" | "tradeoffs" | "financing" | "testproject" | "checkin"
  | "alignment"
  /** Seite ohne eigenen Reiter (freiwillige Ergaenzungen wie Emotionale Kompetenzen): kein Reiter leuchtet. */
  | "none";

type Props = {
  teamId: string;
  active: NavigationKey;
  labels: {
    ariaLabel: string;
    overview: string;
    workstyle: string;
    roles: string;
    values: string;
    strengths: string;
    library: string;
    venture: string;
    setup: string;
    tradeoffs: string;
    financing: string;
    testproject: string;
    checkin: string;
    /** Nicht mehr in der Leiste: das "Mehr" ist seit 30.11.2026 entfallen. Bleibt im Typ, damit alte Aufrufer nicht brechen. */
    more?: string;
    alignment?: string;
  };
};

/**
 * Die Reiter eines Teams - je RAUM nur die seines Raums (seit 30.11.2026, Maria: "zu viele Menüführungen").
 *
 * Links in der Seitenleiste steht der Raum: Ich, Wir, Unser Vorhaben. Die Reiter hier gehören jeweils zu dem Raum, in dem man gerade ist:
 *   Wir              - Übersicht, Zusammenspiel, Fähigkeiten & Verantwortung, Werte, Stärken & Antrieb, Library
 *   Unser Vorhaben   - Übersicht, Vorhaben, Founder Setup, Zielkonflikte, Finanzierung, Testprojekt, Check-in
 * (Durchsicht 30.11.2026: "Übersicht" auch hier vorn - die Team-Startseite gehört zu beiden Räumen, sonst gibt es im Vorhaben-Raum keinen Weg zurück.)
 * Kein "Mehr", kein Aufklappmenü: alles, was im Raum liegt, steht als Reiter da (am Handy waagerecht scrollbar). Welche Seite zu welchem
 * Raum gehört, steht in `alignRoomOfPath` - die Leiste und die Seitenleiste sagen damit dasselbe.
 */
export const WIR_TABS = ["overview", "workstyle", "roles", "values", "strengths", "library"] as const;
export const VORHABEN_TABS = ["overview", "venture", "setup", "tradeoffs", "financing", "testproject", "checkin"] as const;

export function FounderTeamNavigation({ teamId, active, labels }: Props) {
  const team = encodeURIComponent(teamId);
  const hrefs: Record<string, string> = {
    overview: `/teams/${team}`,
    workstyle: `/teams/${team}/workstyle`,
    roles: `/teams/${team}/roles`,
    values: `/teams/${team}/werte`,
    strengths: `/teams/${team}/staerken`,
    library: `/teams/${team}/founder-library`,
    venture: `/teams/${team}/vorhaben-beta`,
    setup: `/teams/${team}/setup`,
    tradeoffs: `/teams/${team}/zielkonflikte`,
    financing: `/teams/${team}/finanzierung`,
    testproject: `/teams/${team}/test-project`,
    checkin: `/teams/${team}/check-in`,
  };
  // Die Übersicht steht in beiden Leisten; auf ihr selbst gilt die Wir-Leiste.
  const inVorhaben = active !== "overview" && (VORHABEN_TABS as readonly string[]).includes(active);
  const tabs = (inVorhaben ? VORHABEN_TABS : WIR_TABS) as readonly (keyof typeof hrefs)[];
  const tab = (on: boolean) =>
    `-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] focus-visible:ring-offset-1 ${
      on ? "border-violet-500 font-semibold text-slate-950" : "border-transparent font-medium text-slate-500 hover:border-slate-300 hover:text-slate-900"
    }`;

  return (
    <nav aria-label={labels.ariaLabel} className="ws-no-print team-tabs mt-4 overflow-x-auto border-b border-slate-200">
      <ul className="flex min-w-max items-end gap-x-1 sm:gap-x-2">
        {tabs.map((key) => (
          <li key={key}>
            <Link href={hrefs[key]!} aria-current={active === key ? "page" : undefined} className={tab(active === key)}>
              {labels[key as keyof typeof labels] as string}
            </Link>
          </li>
        ))}
      </ul>
      <TeamTabsActiveIntoView />
    </nav>
  );
}
