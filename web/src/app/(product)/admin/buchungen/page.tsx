import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { formatEuro } from "@/features/experts/packageFormat";
import { adminCommissionAction } from "@/features/experts/requestActions";
import { formatDay } from "@/features/experts/requestModel";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { button, CARD, chip, notice } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Person = { userId: string; name: string } | null;
type BookingRow = {
  id: string;
  expert: Person;
  requester: Person;
  packageTitle: string;
  netCents: number;
  sessionDate: string;
  status: "booked" | "paid" | "cancelled" | "refunded";
  teamConfirmation: "ok" | "disputed" | null;
  changeReason: string | null;
  commissionPercent: number;
  commissionCents: number;
  commissionState: "none" | "invoiced" | "paid";
};
type Activity = {
  bookings: BookingRow[];
  overdue: { id: string; createdAt: string; expert: Person; reminded: boolean }[];
  autoPaused: { userId: string; name: string; pausedAt: string }[];
};

const obj = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const str = (value: unknown) => (typeof value === "string" ? value : "");
const person = (value: unknown): Person => {
  const raw = obj(value);
  return typeof raw.user_id === "string" ? { userId: raw.user_id, name: str(raw.name) } : null;
};

function parseActivity(value: unknown): Activity {
  const raw = obj(value);
  const list = (key: string) => (Array.isArray(raw[key]) ? (raw[key] as unknown[]) : []).map(obj);
  return {
    bookings: list("bookings").flatMap((row) =>
      typeof row.id === "string"
        ? [{
            id: row.id,
            expert: person(row.expert),
            requester: person(row.requester),
            packageTitle: str(row.package_title),
            netCents: Number(row.net_cents) || 0,
            sessionDate: str(row.session_date),
            status: (["booked", "paid", "cancelled", "refunded"].includes(str(row.status)) ? row.status : "booked") as BookingRow["status"],
            teamConfirmation: row.team_confirmation === "ok" || row.team_confirmation === "disputed" ? row.team_confirmation : null,
            changeReason: typeof row.change_reason === "string" ? row.change_reason : null,
            commissionPercent: Number(row.commission_percent) || 0,
            commissionCents: Number(row.commission_cents) || 0,
            commissionState: (["none", "invoiced", "paid"].includes(str(row.commission_state)) ? row.commission_state : "none") as BookingRow["commissionState"],
          }]
        : [],
    ),
    overdue: list("overdue_requests").flatMap((row) =>
      typeof row.id === "string" ? [{ id: row.id, createdAt: str(row.created_at), expert: person(row.expert), reminded: row.reminded === true }] : [],
    ),
    autoPaused: list("auto_paused").flatMap((row) =>
      typeof row.user_id === "string" ? [{ userId: row.user_id, name: str(row.name), pausedAt: str(row.paused_at) }] : [],
    ),
  };
}

/**
 * Buchungen und Provision (Etappe 2, Schritt 4). Es fliesst kein Geld durchs Tool: Maria sieht je bezahlter,
 * nicht erstatteter Buchung die faellige Provision und haelt "gestellt" und "bezahlt" fest. Dazu, was ueber der Frist
 * liegt (drei Werktage) und wer automatisch pausiert wurde - keine Antwortzeiten als Wert, kein Vergleich.
 */
export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const client = await requirePlatformAdmin();
  const [{ data, error }, t, locale, query] = await Promise.all([
    client.rpc("admin_expert_activity"),
    getTranslations("admin.bookings"),
    getLocale(),
    searchParams,
  ]);
  const activity = parseActivity(error ? null : data);
  const result = query.ergebnis === "commissionSaved" || query.ergebnis === "error" ? query.ergebnis : null;
  const due = activity.bookings.filter((row) => row.status === "paid" && row.commissionState === "none").reduce((sum, row) => sum + row.commissionCents, 0);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/admin" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        {"← "}
        {t("back")}
      </Link>
      <h1 className="mt-2 text-display font-bold text-ink">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro")}</p>

      {result ? (
        <p role={result === "error" ? "alert" : "status"} className={`mt-5 ${notice(result === "error" ? "alert" : "ok")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}
      {error ? <p className={`mt-5 ${notice("alert")}`}>{t("loadError")}</p> : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="overdue-title" className={CARD}>
          <h2 id="overdue-title" className="text-heading font-semibold text-ink">
            {t("overdueTitle")}
          </h2>
          {activity.overdue.length === 0 ? (
            <p className="mt-2 text-body text-muted">{t("overdueNone")}</p>
          ) : (
            <ul className="mt-3 grid gap-2 text-body text-ink-soft">
              {activity.overdue.map((row) => (
                <li key={row.id}>
                  {row.expert ? <Link href={`/fachleute/${row.expert.userId}`} className="font-semibold text-ink underline-offset-4 hover:underline">{row.expert.name}</Link> : t("former")}
                  {" · "}
                  {t("since", { date: formatDay(row.createdAt, locale) })}
                  {row.reminded ? ` · ${t("reminded")}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="paused-title" className={CARD}>
          <h2 id="paused-title" className="text-heading font-semibold text-ink">
            {t("pausedTitle")}
          </h2>
          {activity.autoPaused.length === 0 ? (
            <p className="mt-2 text-body text-muted">{t("pausedNone")}</p>
          ) : (
            <ul className="mt-3 grid gap-2 text-body text-ink-soft">
              {activity.autoPaused.map((row) => (
                <li key={row.userId}>
                  <span className="font-semibold text-ink">{row.name}</span> · {t("since", { date: formatDay(row.pausedAt, locale) })}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="bookings-title" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="bookings-title" className="text-heading font-semibold text-ink">
            {t("bookingsTitle")}
          </h2>
          <p className="text-body text-ink-soft">{t("due", { amount: formatEuro(due, locale) })}</p>
        </div>
        {activity.bookings.length === 0 ? (
          <p className="mt-2 text-body text-muted">{t("bookingsNone")}</p>
        ) : (
          <div className="mt-3 grid gap-3">
            {activity.bookings.map((row) => (
              <article key={row.id} className={CARD}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-body font-semibold text-ink">{row.packageTitle}</p>
                  <span className={chip(row.status === "paid" ? "ok" : row.status === "booked" ? "action" : "neutral")}>{t(`status.${row.status}`)}</span>
                  {row.teamConfirmation === "disputed" ? <span className={chip("alert")}>{t("disputed")}</span> : null}
                  {row.teamConfirmation === "ok" ? <span className={chip("neutral")}>{t("confirmed")}</span> : null}
                </div>
                <p className="mt-2 text-small text-ink-soft">
                  {t("line", {
                    expert: row.expert?.name || t("former"),
                    team: row.requester?.name || t("former"),
                    amount: formatEuro(row.netCents, locale),
                    date: formatDay(row.sessionDate, locale),
                  })}
                </p>
                {row.changeReason ? <p className="mt-1 text-small text-muted">{t("reason", { reason: row.changeReason })}</p> : null}
                {row.status === "paid" ? (
                  <form action={adminCommissionAction} className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                    <input type="hidden" name="bookingId" value={row.id} />
                    <span className="text-small text-ink-soft">
                      {t("commission", { percent: row.commissionPercent, amount: formatEuro(row.commissionCents, locale) })}
                    </span>
                    <fieldset className="flex flex-wrap gap-3">
                      <legend className="sr-only">{t("commissionLegend")}</legend>
                      {(["none", "invoiced", "paid"] as const).map((state) => (
                        <label key={state} className="flex min-h-10 cursor-pointer items-center gap-2 text-small text-ink">
                          <input type="radio" name="state" value={state} defaultChecked={row.commissionState === state} className="h-4 w-4 accent-[#6D49E0]" />
                          {t(`commissionState.${state}`)}
                        </label>
                      ))}
                    </fieldset>
                    <button type="submit" className={button("secondary", "sm")}>
                      {t("save")}
                    </button>
                  </form>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
