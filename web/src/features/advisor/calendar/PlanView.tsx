import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PlanEventList } from "@/features/advisor/PlanEventList";
import { restoreProgramEventAction } from "@/features/advisor/teamProgramActions";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { calendarHref } from "@/features/advisor/calendar/calendarModel";
import type { EventFormat, ProgramEvent } from "@/features/advisor/teamProgramData";
import { berlinDayOf } from "@/lib/berlinTime";

/**
 * Der Programmplan (06.11.2026): hier traegt man die Termine des Programms ein - einzeln, mehrere auf einmal (tippen
 * oder diktieren) und mit den Formaten - und sieht sie als Liste. Das Raster mit Posts und Aufgaben ist der Kalender.
 * Ein Klick auf einen Termin oeffnet sein Panel im Kalender.
 */
export async function PlanView({
  orgId,
  isOwner,
  events,
  archived,
  postCounts,
  formats,
  programs,
  today,
  locale,
  keep,
}: {
  orgId: string;
  isOwner: boolean;
  events: ProgramEvent[];
  /** Aus dem Plan genommen: eingefroren, zaehlen in den Auswertungen weiter, lassen sich wiederherstellen. */
  archived: ProgramEvent[];
  postCounts: Map<string, number>;
  formats: EventFormat[];
  programs: { programId: string; name: string }[];
  today: string;
  locale: string;
  keep: Record<string, string>;
}) {
  const t = await getTranslations("advisor.calendar.plan");
  const tp = await getTranslations("advisor.teamProgram");
  const date = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
  const upcoming = events.filter((event) => berlinDayOf(event.startsAt) >= today);
  const past = events.filter((event) => berlinDayOf(event.startsAt) < today).reverse();

  const row = (event: ProgramEvent) => {
    const day = berlinDayOf(event.startsAt);
    const [weekday, ...rest] = date.format(new Date(`${day}T00:00:00Z`)).split(" ");
    const posts = postCounts.get(event.eventId) ?? 0;
    const forTeams =
      event.audience === "internal"
        ? tp("event.audience.internal")
        : event.audience === "selected"
          ? tp("event.onlyFor", { teams: (event.programIds ?? []).map((id) => programs.find((program) => program.programId === id)?.name).filter(Boolean).join(", ") || "–" })
          : null;
    return (
      <li key={event.eventId}>
        <Link href={calendarHref(orgId, { ...keep, ansicht: null, termin: event.eventId })} className="flex items-center gap-3.5 rounded-card border border-line bg-surface p-3 hover:border-violet-300">
          <span className="flex h-[54px] w-[52px] shrink-0 flex-col items-center justify-center rounded-control bg-violet-100 text-violet-900">
            <span className="text-micro font-bold leading-tight">{weekday}</span>
            <span className="font-sans text-[18px] font-semibold leading-tight">{rest.join(" ")}</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-body font-semibold text-ink">{event.title}</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-soft">
              <span>{clock.format(new Date(event.startsAt))}{event.endsAt ? `–${clock.format(new Date(event.endsAt))}` : ""}</span>
              <span>· {[tp(`event.venue.${event.venue ?? "onsite"}`), event.location].filter(Boolean).join(" · ")}</span>
              {event.formatLabel ? <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-900">{event.formatLabel}</span> : null}
              {forTeams ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-950">{forTeams}</span> : null}
              {event.mandatory ? <span className="rounded-full bg-action px-2 py-0.5 text-xs font-semibold text-white">{tp("event.mandatory")}</span> : null}
            </span>
          </span>
          {event.audience !== "internal" ? (
            <span className={`hidden shrink-0 rounded-full px-2.5 py-1 text-xs font-bold sm:inline ${posts > 0 ? "bg-pink-100 text-pink-950" : "bg-amber-100 text-amber-950"}`}>{posts > 0 ? t("posts", { count: posts }) : t("noPosts")}</span>
          ) : null}
        </Link>
      </li>
    );
  };

  return (
    <section aria-labelledby="plan-title" className="grid gap-5">
      <div className="rounded-card border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-5 sm:p-6">
        <h2 id="plan-title" className="font-sans text-[24px] font-semibold text-ink">{t("title")}</h2>
        <p className="mt-1 max-w-2xl text-body leading-6 text-ink-soft">{t("text")}</p>
        {isOwner ? (
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link href={calendarHref(orgId, { ...keep, neu: "termin" })} className="inline-flex min-h-12 items-center gap-2 rounded-control bg-action px-5 text-body font-semibold text-white hover:bg-action-strong">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              {t("addOne")}
            </Link>
            <Link href={calendarHref(orgId, { ...keep, neu: "liste" })} className="inline-flex min-h-12 items-center rounded-control border border-line bg-surface px-5 text-body font-semibold text-ink hover:bg-page">{t("addMany")}</Link>
            <Link href={calendarHref(orgId, { ansicht: "formate" })} className="inline-flex min-h-12 items-center rounded-control px-4 text-body font-semibold text-action-ink hover:bg-violet-50">{t("formats", { count: formats.length })}</Link>
          </div>
        ) : null}
      </div>

      {events.length === 0 ? (
        isOwner ? (
          <div className="rounded-card border border-line bg-surface p-5 sm:p-6">
            <h3 className="text-lead font-bold text-ink">{t("emptyTitle")}</h3>
            <p className="mb-3 mt-1 text-body leading-6 text-ink-soft">{tp("bulk.text")}</p>
            <PlanEventList orgId={orgId} today={today} formats={formats} />
          </div>
        ) : (
          <p className="rounded-card border border-dashed border-line px-4 py-6 text-body text-ink-soft">{tp("planEmpty")}</p>
        )
      ) : null}

      {upcoming.length > 0 ? <ol className="grid gap-2.5">{upcoming.map(row)}</ol> : events.length > 0 ? <p className="text-body text-ink-soft">{t("nothingAhead")}</p> : null}
      {past.length > 0 ? (
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-body font-semibold text-ink-soft">{tp("planPast")} ({past.length})</summary>
          <ol className="mt-2 grid gap-2.5 opacity-80">{past.map(row)}</ol>
        </details>
      ) : null}
      {archived.length > 0 ? (
        <details className="rounded-card border border-line bg-surface p-4 sm:p-5">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-body font-bold text-ink">{t("archiveHeading", { count: archived.length })}</summary>
          <p className="mt-1 max-w-2xl text-small leading-6 text-ink-soft">{t("archiveNote")}</p>
          <ul className="mt-3 grid gap-2">
            {archived.map((event) => (
              <li key={event.eventId} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control border border-line bg-page px-3.5 py-2.5">
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block text-body font-semibold text-ink">{event.title}</span>
                  <span className="text-small text-ink-soft">{date.format(new Date(`${berlinDayOf(event.startsAt)}T00:00:00Z`))} · {clock.format(new Date(event.startsAt))}</span>
                </span>
                {isOwner ? (
                  <form action={restoreProgramEventAction}>
                    <input type="hidden" name="orgId" value={orgId} />
                    <input type="hidden" name="eventId" value={event.eventId} />
                    <SubmitButton label={t("restore")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-small font-semibold text-ink hover:bg-page disabled:opacity-60" />
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
