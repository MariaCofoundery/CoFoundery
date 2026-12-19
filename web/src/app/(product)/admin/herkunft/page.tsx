import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { adminSetInviteLinkDisabledAction } from "@/features/personalInvite/adminActions";
import { button, CARD, notice } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type SourceRow = { source: string; signups: number; active: number };
type InviterRow = { link_id: string; name: string; clicks: number; signups: number; active: number; disabled: boolean };
type Overview = { by_source: SourceRow[]; by_inviter: InviterRow[] };

const PERIODS = ["30", "90", "all"] as const;
type Period = (typeof PERIODS)[number];

const TH = "px-3 py-2.5 text-left text-small font-semibold text-muted";
const TD = "px-3 py-3 text-body text-ink";
const NUM = "text-right tabular-nums";

/**
 * Herkunft und Wachstum (Etappe 1): Ueber welche Wege kommen Menschen, und wer bringt sie?
 *
 * Nur fuer Plattform-Admins (fuer alle anderen gibt es die Seite nicht). Es gibt hier KEINE Liste der eingeladenen
 * Personen - die Herkunft einer einzelnen Person erscheint spaeter nur auf ihrer Personenseite (Etappe 2).
 * Die einladenden Personen stehen nach Namen sortiert, nicht nach Zahlen: keine Rangliste.
 * "Aktiv geworden" sehen NUR Admins - Einladende sehen es nie.
 */
export default async function AdminOriginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const client = await requirePlatformAdmin();
  const params = await searchParams;
  const period: Period = (PERIODS as readonly string[]).includes(String(params.zeitraum)) ? (params.zeitraum as Period) : "30";
  const result = typeof params.ergebnis === "string" ? params.ergebnis : null;
  const from = period === "all" ? null : new Date(Date.now() - Number(period) * 86_400_000).toISOString();

  const [t, { data, error }] = await Promise.all([
    getTranslations("admin.origin"),
    client.rpc("admin_signup_sources", { p_from: from, p_to: null }),
  ]);
  const overview: Overview = error || !data ? { by_source: [], by_inviter: [] } : (data as Overview);
  const sources = overview.by_source ?? [];
  const inviters = overview.by_inviter ?? [];
  const totalSignups = sources.reduce((sum, row) => sum + row.signups, 0);
  const totalActive = sources.reduce((sum, row) => sum + row.active, 0);
  const known = new Set(["invite", "program", "podcast", "newsletter_blog", "event", "search", "social", "other", "skipped"]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/admin" className="text-small font-semibold text-action-ink underline-offset-4 hover:underline">
        {"← "}
        {t("back")}
      </Link>
      <h1 className="mt-4 text-display font-bold text-ink">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro")}</p>

      {error ? (
        <p role="alert" className={`mt-5 ${notice("alert")}`}>
          {t("loadFailed")}
        </p>
      ) : null}
      {result === "saved" ? (
        <p role="status" className={`mt-5 ${notice("ok")}`}>
          {t("saved")}
        </p>
      ) : null}
      {result === "error" ? (
        <p role="alert" className={`mt-5 ${notice("alert")}`}>
          {t("saveFailed")}
        </p>
      ) : null}

      <nav aria-label={t("period.label")} className="mt-6 inline-flex gap-1 rounded-control border border-line-strong bg-surface p-1">
        {PERIODS.map((key) => (
          <Link
            key={key}
            href={`/admin/herkunft?zeitraum=${key}`}
            aria-current={period === key ? "true" : undefined}
            className={`inline-flex min-h-10 items-center rounded-[8px] px-4 text-small font-semibold ${period === key ? "bg-action text-white" : "text-ink-soft hover:bg-action-soft"}`}
          >
            {t(`period.${key}`)}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="origin-sources" className={`mt-6 ${CARD}`}>
        <h2 id="origin-sources" className="text-heading font-semibold text-ink">
          {t("bySource.title")}
        </h2>
        <p className="mt-1 text-small text-muted">{t("bySource.activeNote")}</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className={TH}>{t("bySource.source")}</th>
                <th scope="col" className={`${TH} ${NUM}`}>{t("bySource.signups")}</th>
                <th scope="col" className={`${TH} ${NUM}`}>{t("bySource.active")}</th>
              </tr>
            </thead>
            <tbody>
              {sources.length === 0 ? (
                <tr>
                  <td colSpan={3} className={`${TD} text-muted`}>{t("empty")}</td>
                </tr>
              ) : (
                sources.map((row) => (
                  <tr key={row.source} className="border-b border-line">
                    <td className={TD}>{known.has(row.source) ? t(`sources.${row.source}`) : row.source}</td>
                    <td className={`${TD} ${NUM}`}>{row.signups}</td>
                    <td className={`${TD} ${NUM}`}>{row.active}</td>
                  </tr>
                ))
              )}
            </tbody>
            {sources.length > 0 ? (
              <tfoot>
                <tr>
                  <th scope="row" className={`${TD} font-bold`}>{t("bySource.total")}</th>
                  <td className={`${TD} ${NUM} font-bold`}>{totalSignups}</td>
                  <td className={`${TD} ${NUM} font-bold`}>{totalActive}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </section>

      <section aria-labelledby="origin-inviters" className={`mt-6 ${CARD}`}>
        <h2 id="origin-inviters" className="text-heading font-semibold text-ink">
          {t("byInviter.title")}
        </h2>
        <p className="mt-1 text-small text-muted">{t("byInviter.note")}</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className={TH}>{t("byInviter.name")}</th>
                <th scope="col" className={`${TH} ${NUM}`}>{t("byInviter.clicks")}</th>
                <th scope="col" className={`${TH} ${NUM}`}>{t("byInviter.signups")}</th>
                <th scope="col" className={`${TH} ${NUM}`}>{t("byInviter.active")}</th>
                <th scope="col" className={TH}>{t("byInviter.link")}</th>
                <th scope="col" className={TH}><span className="sr-only">{t("byInviter.action")}</span></th>
              </tr>
            </thead>
            <tbody>
              {inviters.length === 0 ? (
                <tr>
                  <td colSpan={6} className={`${TD} text-muted`}>{t("empty")}</td>
                </tr>
              ) : (
                inviters.map((row) => (
                  <tr key={row.link_id} className="border-b border-line">
                    <td className={TD}>{row.name || t("byInviter.noName")}</td>
                    <td className={`${TD} ${NUM}`}>{row.clicks}</td>
                    <td className={`${TD} ${NUM}`}>{row.signups}</td>
                    <td className={`${TD} ${NUM}`}>{row.active}</td>
                    <td className={TD}>
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-micro font-semibold ${row.disabled ? "bg-alert-soft text-alert" : "bg-ok-soft text-ok"}`}>
                        {row.disabled ? t("byInviter.blocked") : t("byInviter.open")}
                      </span>
                    </td>
                    <td className={`${TD} text-right`}>
                      <form action={adminSetInviteLinkDisabledAction}>
                        <input type="hidden" name="linkId" value={row.link_id} />
                        <input type="hidden" name="disabled" value={row.disabled ? "0" : "1"} />
                        <input type="hidden" name="period" value={period} />
                        <button type="submit" className={button("quiet", "sm")}>
                          {row.disabled ? t("byInviter.unblock") : t("byInviter.block")}
                        </button>
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-6 max-w-3xl text-small text-muted">{t("footnote")}</p>
    </main>
  );
}
