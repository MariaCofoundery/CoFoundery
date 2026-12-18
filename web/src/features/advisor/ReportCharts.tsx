import type { AttendanceStatus, ReportEvent, ReportTeam } from "@/features/advisor/programReport";

/**
 * Grafiken der Begleiter-Auswertung (Stilregeln v2, 18.12.2026). Sie zeigen Zaehlwerte - wer war da, wer war
 * entschuldigt, wer fehlte - und nie eine Quote, einen Prozentwert oder eine Rangfolge: Teams stehen alphabetisch,
 * Veranstaltungen nach Datum. Jede Zahl steht zusaetzlich als Text daneben (Legende mit Anzahl, Tabelle zum
 * Aufklappen), damit nichts nur an der Farbe haengt.
 *
 * Die vier Zustandsfarben sind mit dem Farbenblindheits-Pruefer der Diagramm-Richtlinien getestet (Lila, Tuerkis,
 * Bernstein; "nicht eingetragen" ist neutrales Grau). Die Balken wachsen beim ersten Anzeigen einmal ein
 * (.m2f-grow-x/-y in globals.css); wer "weniger Bewegung" eingestellt hat, sieht sie sofort vollstaendig.
 */

export type StateKey = AttendanceStatus | "unmarked";
export const STATE_ORDER: StateKey[] = ["present", "excused", "absent", "unmarked"];

const FILL: Record<StateKey, string> = {
  present: "bg-action",
  excused: "bg-[#1aa3bb]",
  absent: "bg-[#d0892a]",
  unmarked: "bg-line-strong",
};

type Tally = Record<StateKey, number>;

function Swatch({ state }: { state: StateKey }) {
  return <span aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full ${FILL[state]}`} />;
}

/** Legende mit Anzahl: die Zahl steht immer als Text, die Farbe nur daneben. */
export function StateLegend({ tally, labelOf }: { tally?: Tally; labelOf: (state: StateKey) => string }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-small text-ink-soft">
      {STATE_ORDER.map((state) => (
        <li key={state} className="inline-flex items-center gap-2">
          <Swatch state={state} />
          {labelOf(state)}
          {tally ? <span className="font-semibold tabular-nums text-ink">{tally[state]}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Ein Balken fuer alle Eintraege zusammen: Teile nach Anzahl, mit 2px Luft dazwischen. */
export function AttendanceBar({ tally, labelOf, summary }: { tally: Tally; labelOf: (state: StateKey) => string; summary: string }) {
  const total = STATE_ORDER.reduce((sum, state) => sum + tally[state], 0);
  if (total === 0) return null;
  return (
    <div className="grid gap-3">
      <div role="img" aria-label={summary} className="m2f-grow-x flex h-4 w-full gap-[2px] overflow-hidden rounded-full">
        {STATE_ORDER.filter((state) => tally[state] > 0).map((state) => (
          <span
            key={state}
            title={`${labelOf(state)}: ${tally[state]}`}
            className={`h-full first:rounded-l-full last:rounded-r-full ${FILL[state]}`}
            style={{ flexGrow: tally[state], flexBasis: 0 }}
          />
        ))}
      </div>
      <StateLegend tally={tally} labelOf={labelOf} />
    </div>
  );
}

/**
 * Verlauf: je Veranstaltung eine Saeule, nach Datum. Stattgefundene Veranstaltungen zeigen, wie die Teams
 * eingetragen sind; geplante stehen als gestrichelter Umriss in Hoehe der eingeladenen Teams. Eine Skala fuer alle.
 */
export function EventTimeline({
  events,
  labelOf,
  dateOf,
  plannedLabel,
  scaleLabel,
}: {
  events: ReportEvent[];
  labelOf: (state: StateKey) => string;
  dateOf: (startsAt: string) => string;
  plannedLabel: string;
  scaleLabel: (count: number) => string;
}) {
  const sorted = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const max = Math.max(1, ...sorted.map((event) => event.teams));
  return (
    <div className="grid gap-3">
      <p aria-hidden="true" className="text-micro text-muted">{scaleLabel(max)}</p>
      <div className="-mt-2 overflow-x-auto pb-1">
        <div className="relative min-w-max">
          {/* Eine Hilfslinie oben beim Hoechstwert - recessiv, damit die Saeulen sprechen. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1 border-t border-dashed border-line" />
          <ol className="flex h-40 items-end gap-2 border-b border-line-strong pt-1">
            {sorted.map((event, index) => {
              const height = `${(event.teams / max) * 100}%`;
              const label = `${event.title}, ${dateOf(event.startsAt)}: ${
                event.held
                  ? STATE_ORDER.map((state) => `${labelOf(state)} ${event.attendance[state]}`).join(", ")
                  : `${plannedLabel}, ${event.teams}`
              }`;
              return (
                <li key={event.eventId} className="flex h-full w-11 flex-col justify-end" title={label} aria-label={label}>
                  {event.held ? (
                    <span
                      className="m2f-grow-y flex flex-col-reverse gap-[2px] overflow-hidden rounded-t-[4px]"
                      style={{ height, animationDelay: `${Math.min(index, 12) * 50}ms` }}
                    >
                      {STATE_ORDER.filter((state) => event.attendance[state] > 0).map((state) => (
                        <span key={state} className={FILL[state]} style={{ flexGrow: event.attendance[state], flexBasis: 0 }} />
                      ))}
                    </span>
                  ) : (
                    <span className="rounded-t-[4px] border-2 border-b-0 border-dashed border-action/40" style={{ height }} />
                  )}
                </li>
              );
            })}
          </ol>
          <ol aria-hidden="true" className="mt-1.5 flex gap-2">
            {sorted.map((event) => (
              <li key={event.eventId} className="w-11 text-center text-micro tabular-nums text-muted">
                {dateOf(event.startsAt)}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        <StateLegend labelOf={labelOf} />
        <span className="inline-flex items-center gap-2 text-small text-ink-soft">
          <span aria-hidden="true" className="inline-block h-2.5 w-3 rounded-t-[3px] border-2 border-b-0 border-dashed border-action/40" />
          {plannedLabel}
        </span>
      </div>
    </div>
  );
}

/**
 * Wer war wo: eine Zeile je Team (alphabetisch), eine Spalte je stattgefundener Veranstaltung, ein Punkt je
 * Eintrag (grau = noch nicht eingetragen). Ein Strich heisst: die Veranstaltung galt fuer das Team nicht.
 */
export function PresenceMatrix({
  teams,
  events,
  unnamed,
  labelOf,
  dateOf,
  notCounted,
}: {
  teams: ReportTeam[];
  events: ReportEvent[];
  unnamed: string;
  labelOf: (state: StateKey) => string;
  dateOf: (startsAt: string) => string;
  notCounted: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-max border-separate border-spacing-0">
        <thead>
          <tr>
            <th scope="col" className="sr-only">Team</th>
            {events.map((event) => (
              <th key={event.eventId} scope="col" title={event.title} className="w-11 px-0.5 pb-2 align-bottom text-micro font-normal tabular-nums text-muted">
                <span className="sr-only">{event.title}, </span>
                {dateOf(event.startsAt)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {teams.map((team) => (
            <tr key={team.programId} className="group">
              <th scope="row" className="max-w-[14rem] truncate border-t border-line py-2 pr-4 text-left text-small font-medium text-ink">
                {team.teamName ?? unnamed}
              </th>
              {events.map((event) => {
                const counted = event.eventId in team.byEvent;
                const state: StateKey = team.byEvent[event.eventId] ?? "unmarked";
                const text = counted ? labelOf(state) : notCounted;
                return (
                  <td key={event.eventId} className="border-t border-line px-0.5 py-2 text-center" title={`${team.teamName ?? unnamed} · ${event.title}: ${text}`}>
                    <span className="sr-only">{text}</span>
                    {!counted ? (
                      <span aria-hidden="true" className="inline-block h-px w-3 bg-line-strong align-middle" />
                    ) : (
                      <span aria-hidden="true" className={`inline-block size-3 rounded-full align-middle ${FILL[state]}`} />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
