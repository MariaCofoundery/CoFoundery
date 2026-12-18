import { getLocale, getTranslations } from "next-intl/server";
import { buildProgramReport, type AttendanceStatus, type EventKind } from "@/features/advisor/programReport";
import { getOrgNumbers, getOrgReportRows } from "@/features/advisor/teamProgramData";
import { AttendanceBar, EventTimeline, PresenceMatrix, STATE_ORDER, StateLegend, type StateKey } from "@/features/advisor/ReportCharts";
import { getPresentationLocale } from "@/i18n/presentationLocale";
import { createClient } from "@/lib/supabase/server";

const TH = "whitespace-nowrap px-3 py-2 text-left text-small font-semibold text-muted";
const TD = "whitespace-nowrap px-3 py-2 text-small text-ink-soft";
const NUM = `${TD} tabular-nums`;

/** Berliner Datum als YYYY-MM-DD, n Tage zurueck. */
const berlinDay = (daysBack: number) => {
  const date = new Date(Date.now() - daysBack * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(date);
};

/**
 * Auswertung fuer die Organisation: Veranstaltungen, Teilnahme, Zusagen und Gespraeche als Zaehlwerte,
 * mit Zeitraum und CSV. Welche Teams darin stehen, entscheidet die Datenbank (Inhaber alle, Bezugspersonen
 * die eigenen). Keine Quote, keine Rangfolge.
 */
/* min-w-0 an Raster und Kindern (03.12.2026): sonst wachsen die Rasterspalten mit den breiten Tabellen mit, und die Seite wird breiter als das Fenster. */
export async function OrgProgramReport({
  orgId,
  isOwner,
  guest = false,
  range,
}: {
  orgId: string;
  isOwner: boolean;
  /** Ein Gast sieht nur Zahlen ohne Namen: so viele Startups, so viele Termine (get_org_numbers). */
  guest?: boolean;
  range: { from: string | null; to: string | null };
}) {
  const t = await getTranslations("advisor.programReport");
  const tProgram = await getTranslations("advisor.teamProgram");
  const locale = getPresentationLocale(await getLocale());
  if (guest) {
    const numbers = await getOrgNumbers(await createClient(), orgId);
    return (
      <section aria-labelledby="report-title" className="grid min-w-0 gap-5 [&>*]:min-w-0">
        <div>
          <h2 id="report-title" className="text-xl font-semibold text-ink">{t("title")}</h2>
          <p className="mt-1 max-w-2xl text-body text-muted">{t("guestText")}</p>
        </div>
        {numbers ? (
          <dl className="grid grid-cols-3 gap-3">
            {[
              [t("guestTeams"), numbers.teamsActive],
              [t("guestUpcoming"), numbers.eventsUpcoming],
              [t("guestHeld"), numbers.eventsHeld],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-card border border-line bg-surface px-4 py-3">
                <dd className="text-2xl font-extrabold tracking-tight text-ink">{value}</dd>
                <dt className="mt-0.5 text-xs leading-5 text-muted">{label}</dt>
              </div>
            ))}
          </dl>
        ) : (
          <p className="rounded-card border border-line bg-surface px-4 py-4 text-small text-ink-soft">{t("guestOff")}</p>
        )}
      </section>
    );
  }
  const rows = await getOrgReportRows(await createClient(), orgId, range);
  const report = buildProgramReport(rows.attendance, rows.checkIns, new Date());

  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const dayOf = (value: string | null) => (value ? day.format(new Date(`${value}T00:00:00Z`)) : "–");
  const when = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
  const eventDay = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Europe/Berlin" });
  const kindLabel = (kind: EventKind) => tProgram(kind === "internal" ? "kindInternal" : kind === "external" ? "kindExternal" : "kindEducation");
  const statusLabel = (status: AttendanceStatus | null) => t(status ?? "unmarked");
  const stateLabel = (state: StateKey) => t(state);
  const shortDay = new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", timeZone: "Europe/Berlin" });

  const link = (from: string | null, to: string | null, extra: Record<string, string> = {}) => {
    const params = new URLSearchParams({ org: orgId, tab: "report", ...extra });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return params.toString();
  };
  const presets = [
    { key: "rangeAll", from: null, to: null },
    { key: "last30", from: berlinDay(29), to: berlinDay(0) },
    { key: "last90", from: berlinDay(89), to: berlinDay(0) },
  ] as const;
  const rangeText =
    range.from && range.to
      ? t("rangeBetween", { from: dayOf(range.from), to: dayOf(range.to) })
      : range.from
        ? t("rangeFrom", { from: dayOf(range.from) })
        : range.to
          ? t("rangeTo", { to: dayOf(range.to) })
          : t("rangeAll");
  const download = (kind: "attendance" | "teams") => {
    const params = new URLSearchParams({ org: orgId, kind });
    if (range.from) params.set("from", range.from);
    if (range.to) params.set("to", range.to);
    return `/advisor/organisation/auswertung?${params.toString()}`;
  };
  const held = report.events.filter((event) => event.held);
  const tracked = report.totals.checkIns !== null;

  return (
    <section aria-labelledby="report-title" className="grid min-w-0 gap-5 [&>*]:min-w-0">
      <div>
        <h2 id="report-title" className="text-xl font-semibold text-ink">{t("title")}</h2>
        <p className="mt-1 max-w-2xl text-body text-muted">{t("text")}</p>
        <p className="mt-1 text-xs text-muted">{t(isOwner ? "scopeOwner" : "scopeContact")}</p>
      </div>

      <form method="get" action="/advisor/organisation" className="advisor-card grid gap-3 p-4">
        <input type="hidden" name="org" value={orgId} />
        <input type="hidden" name="tab" value="report" />
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-small font-semibold text-ink">{t("rangeTitle")}</h3>
          <p className="text-small text-muted">{rangeText}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => {
            const on = preset.from === range.from && preset.to === range.to;
            return (
              <a
                key={preset.key}
                href={`/advisor/organisation?${link(preset.from, preset.to)}`}
                aria-current={on ? "true" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-small font-semibold ${on ? "border-violet-500 bg-violet-50 text-violet-900" : "border-line bg-surface text-ink-soft hover:bg-page"}`}
              >
                {t(preset.key)}
              </a>
            );
          })}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label>
            <span className="block text-xs font-semibold text-muted">{t("from")}</span>
            <input type="date" name="from" defaultValue={range.from ?? ""} className="mt-1 min-h-11 rounded-control border border-line px-3 text-small" />
          </label>
          <label>
            <span className="block text-xs font-semibold text-muted">{t("to")}</span>
            <input type="date" name="to" defaultValue={range.to ?? ""} className="mt-1 min-h-11 rounded-control border border-line px-3 text-small" />
          </label>
          <button type="submit" className="inline-flex min-h-11 items-center rounded-control bg-action px-5 text-small font-semibold text-white">{t("apply")}</button>
        </div>
      </form>

      {report.totals.teams === 0 && report.events.length === 0 ? (
        <p className="rounded-card border border-dashed border-line px-4 py-6 text-small text-muted">{t("empty")}</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: t("totalTeams"), value: report.totals.teams, note: null },
              { label: t("totalPeople"), value: report.totals.people, note: null },
              { label: t("totalEvents"), value: report.totals.eventsHeld, note: t("totalEventsNote", { planned: report.totals.eventsPlanned }) },
              tracked
                ? { label: t("totalCheckIns"), value: report.totals.checkIns, note: t("totalCheckInsNote", { teams: report.totals.teamsWithCheckIn ?? 0 }) }
                : { label: t("totalCheckIns"), value: null, note: t("checkInsOff") },
            ].map((tile) => (
              <div key={tile.label} className="advisor-card p-4">
                <dt className="text-small font-semibold text-muted">{tile.label}</dt>
                <dd className="mt-1 text-title font-bold tabular-nums text-ink">{tile.value ?? "–"}</dd>
                {tile.note ? <dd className="mt-0.5 text-micro text-muted">{tile.note}</dd> : null}
              </div>
            ))}
          </dl>

          {held.length > 0 ? (
            <div className="advisor-card p-4">
              <h3 className="text-body font-semibold text-ink">{t("attendanceTitle")}</h3>
              <div className="mt-3">
                <AttendanceBar
                  tally={report.totals.attendance}
                  labelOf={stateLabel}
                  summary={STATE_ORDER.map((key) => `${stateLabel(key)} ${report.totals.attendance[key]}`).join(", ")}
                />
              </div>
              <p className="mt-3 text-micro text-muted">{t("attendanceNote")}</p>
            </div>
          ) : null}

          {report.events.length > 0 ? (
            <div className="advisor-card p-4">
              <h3 className="text-body font-semibold text-ink">{t("timelineTitle")}</h3>
              <p className="mt-1 max-w-2xl text-small text-muted">{t("timelineText")}</p>
              <div className="mt-8">
                <EventTimeline
                  events={report.events}
                  labelOf={stateLabel}
                  dateOf={(startsAt) => shortDay.format(new Date(startsAt))}
                  plannedLabel={t("planned")}
                  scaleLabel={(count) => t("timelineScale", { count })}
                />
              </div>
            </div>
          ) : null}

          {report.teams.length > 0 ? (
            <div className="advisor-card p-4">
              <h3 className="text-small font-semibold text-ink">{t("teamsTitle")}</h3>
              <div className="mt-2 overflow-x-auto">
                <table className="min-w-full divide-y divide-line">
                  <thead>
                    <tr>
                      <th scope="col" className={TH}>{t("colTeam")}</th>
                      <th scope="col" className={TH}>{t("colPeople")}</th>
                      <th scope="col" className={TH}>{t("present")}</th>
                      <th scope="col" className={TH}>{t("absent")}</th>
                      <th scope="col" className={TH}>{t("excused")}</th>
                      <th scope="col" className={TH}>{t("unmarked")}</th>
                      {tracked ? (
                        <>
                          <th scope="col" className={TH}>{t("colCheckIns")}</th>
                          <th scope="col" className={TH}>{t("colLast")}</th>
                          <th scope="col" className={TH}>{t("colNext")}</th>
                        </>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {report.teams.map((team) => (
                      <tr key={team.programId}>
                        <th scope="row" className={`${TD} text-left font-medium`}>{team.teamName ?? tProgram("unnamedTeam")}</th>
                        <td className={NUM}>{team.members}</td>
                        <td className={NUM}>{team.attendance.present}</td>
                        <td className={NUM}>{team.attendance.absent}</td>
                        <td className={NUM}>{team.attendance.excused}</td>
                        <td className={NUM}>{team.attendance.unmarked}</td>
                        {tracked ? (
                          <>
                            <td className={NUM}>{team.checkIns ?? "–"}</td>
                            <td className={TD}>{dayOf(team.lastHeldOn)}</td>
                            <td className={TD}>{dayOf(team.nextOn)}</td>
                          </>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="advisor-card p-4">
            <h3 className="text-small font-semibold text-ink">{t("eventsTitle")}</h3>
            {report.events.length === 0 ? (
              <p className="mt-2 text-small text-muted">{t("emptyEvents")}</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="min-w-full divide-y divide-line">
                  <thead>
                    <tr>
                      <th scope="col" className={TH}>{t("colDate")}</th>
                      <th scope="col" className={TH}>{t("colEvent")}</th>
                      <th scope="col" className={TH}>{t("colTeams")}</th>
                      <th scope="col" className={TH}>{t("present")}</th>
                      <th scope="col" className={TH}>{t("absent")}</th>
                      <th scope="col" className={TH}>{t("excused")}</th>
                      <th scope="col" className={TH}>{t("unmarked")}</th>
                      <th scope="col" className={TH}>{t("colRsvp")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {report.events.map((event) => (
                      <tr key={event.eventId}>
                        <td className={TD}>{when.format(new Date(event.startsAt))}</td>
                        <th scope="row" className={`${TD} text-left font-medium`}>
                          {event.title}
                          <span className="block text-xs font-normal text-muted">{kindLabel(event.kind)}{event.held ? "" : ` · ${t("planned")}`}</span>
                        </th>
                        <td className={NUM}>{event.teams}</td>
                        {event.held ? (
                          <>
                            <td className={NUM}>{event.attendance.present}</td>
                            <td className={NUM}>{event.attendance.absent}</td>
                            <td className={NUM}>{event.attendance.excused}</td>
                            <td className={NUM}>{event.attendance.unmarked}</td>
                          </>
                        ) : (
                          <td colSpan={4} className={`${TD} text-muted`}>{t("planned")}</td>
                        )}
                        <td className={TD}>{t("rsvpCell", event.rsvp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {held.length > 0 && report.teams.length > 0 ? (
            <div className="advisor-card p-4">
              <h3 className="text-body font-semibold text-ink">{t("matrixTitle")}</h3>
              <p className="mt-1 max-w-2xl text-small text-muted">{t("matrixText")}</p>
              <div className="mt-4">
                <PresenceMatrix
                  teams={report.teams}
                  events={held}
                  unnamed={tProgram("unnamedTeam")}
                  labelOf={stateLabel}
                  dateOf={(startsAt) => shortDay.format(new Date(startsAt))}
                  notCounted={t("notCounted")}
                />
              </div>
              <div className="mt-3"><StateLegend labelOf={stateLabel} /></div>
              <details className="mt-3">
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-small font-semibold text-action-ink">{t("matrixAsTable")}</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="min-w-full divide-y divide-line">
                  <thead>
                    <tr>
                      <th scope="col" className={TH}>{t("colTeam")}</th>
                      {held.map((event) => (
                        <th key={event.eventId} scope="col" className={`${TH} normal-case tracking-normal`}>
                          {event.title}
                          <span className="block font-normal text-muted">{eventDay.format(new Date(event.startsAt))}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {report.teams.map((team) => (
                      <tr key={team.programId}>
                        <th scope="row" className={`${TD} text-left font-medium`}>{team.teamName ?? tProgram("unnamedTeam")}</th>
                        {held.map((event) => (
                          <td key={event.eventId} className={`${TD} ${team.byEvent[event.eventId] ? "" : "text-muted"}`}>
                            {event.eventId in team.byEvent ? statusLabel(team.byEvent[event.eventId]) : "–"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </details>
            </div>
          ) : null}

          <div className="advisor-card p-4">
            <h3 className="text-small font-semibold text-ink">{t("downloadTitle")}</h3>
            <ul className="mt-2 grid gap-1">
              <li><a href={download("attendance")} className="inline-flex min-h-11 items-center text-small font-semibold text-action-ink underline underline-offset-4">{t("downloadAttendance")}</a></li>
              <li><a href={download("teams")} className="inline-flex min-h-11 items-center text-small font-semibold text-action-ink underline underline-offset-4">{t("downloadTeams")}</a></li>
            </ul>
            <p className="mt-1 text-xs leading-5 text-muted">{t("downloadNote")}</p>
          </div>
        </>
      )}
    </section>
  );
}
