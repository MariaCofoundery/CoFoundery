import Link from "next/link";
import { ConnectPersonLink } from "@/features/connect/ConnectPersonLink";
import { getTranslations } from "next-intl/server";
import { DOOR_GROUPS, DOOR_SECTORS, type DoorFilters, type DoorResult } from "@/features/connect/doors/doorCatalog";
import { doorMeta, doorTitle } from "@/features/connect/doors/doorLabels";
import { SubmitButton } from "@/features/ui/SubmitButton";

const FIELD = "mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm";
const LABEL = "text-xs font-semibold text-slate-500";

/**
 * "Zugang zu ..." auf der Seite "Menschen" (Entwurf 10.11.2026): ein eingeklappter Filter mit denselben Kacheln wie beim Anlegen
 * (hier als Auswahlfelder, ohne Skript). Ist er gesetzt, zeigt die Seite Tueren statt Personen. Sortiert nach Aktualitaet.
 */
export async function DoorSearch({ filters, results }: { filters: DoorFilters | null; results: DoorResult[] | null }) {
  const t = await getTranslations("connect.doors");
  const tt = (key: string, values?: Record<string, string | number>) => t(key, values);
  return (
    <section aria-labelledby="door-search-title" className="rounded-card border border-line bg-white/90 p-5 shadow-[0_16px_40px_rgba(15,23,42,.05)]">
      <details open={Boolean(filters)}>
        <summary id="door-search-title" className="inline-flex min-h-11 cursor-pointer items-center text-base font-semibold text-ink">{t("search.title")}</summary>
        <form method="get" className="mt-2 grid gap-3">
          <p className="max-w-2xl text-body text-ink-soft">{t("search.hint")}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className={LABEL}>{t("search.group")}
              <select name="tuer_gruppe" defaultValue={filters?.group ?? ""} className={FIELD}><option value="">–</option>{DOOR_GROUPS.map((group) => <option key={group.key} value={group.key}>{t(`groups.${group.key}`)}</option>)}</select>
            </label>
            <label className={LABEL}>{t("search.type")}
              <select name="tuer_art" defaultValue={filters?.types[0] ?? ""} className={FIELD}>
                <option value="">{t("search.allTypes")}</option>
                {DOOR_GROUPS.map((group) => <optgroup key={group.key} label={t(`groups.${group.key}`)}>{group.types.map((type) => <option key={type} value={type}>{t(`types.${type}`)}</option>)}</optgroup>)}
              </select>
            </label>
            <label className={LABEL}>{t("sector")}
              <select name="tuer_branche" defaultValue={filters?.sector ?? ""} className={FIELD}><option value="">{t("sectorNone")}</option>{DOOR_SECTORS.map((sector) => <option key={sector} value={sector}>{t(`sectors.${sector}`)}</option>)}</select>
            </label>
            <label className={LABEL}>{t("search.region")}<input name="tuer_region" maxLength={60} defaultValue={filters?.region ?? ""} className={FIELD} /></label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton label={t("search.show")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-full bg-action px-5 text-small font-semibold text-white" />
            {filters ? <Link href="/connect/people" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline underline-offset-2">{t("search.reset")}</Link> : null}
          </div>
        </form>
      </details>
      {results ? (
        <div className="mt-5">
          <p className="text-small font-semibold text-ink" role="status">{t("search.results", { count: results.length })}</p>
          {results.length === 0 ? <p className="mt-2 text-small text-ink-soft">{t("search.none")}</p> : null}
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {results.map((result) => (
              <li key={result.id} className="flex flex-col gap-1.5 rounded-card border border-line bg-surface p-4">
                <ConnectPersonLink userId={result.userId} name={result.displayName} headline={result.headline} avatar={false} nameClassName="text-[15px] font-semibold text-slate-950" headlineClassName="text-[13px] text-slate-600" />
                <b className="mt-1 text-[15.5px] text-ink">{doorTitle(tt, result)}</b>
                <span className="text-small text-ink-soft">{doorMeta(tt, result)}</span>
                <span className="text-small text-ink"><b>{t(`closeness.${result.closeness}.label`)}</b>{result.note ? <span className="text-ink-soft"> · „{result.note}“</span> : null}</span>
                {result.doorsOpen ? (
                  <Link href={`/connect/people/${result.userId}/contact?tuer=${result.id}`} className="mt-1 inline-flex min-h-11 items-center justify-center rounded-control bg-[#6D49E0] px-4 text-small font-semibold text-white hover:bg-[#5B36D6]">{t("card.ask")}</Link>
                ) : (
                  <span className="mt-1 inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-page px-4 text-small font-semibold text-muted">{t("card.paused")}</span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-5 text-muted">{t("search.footnote")}</p>
        </div>
      ) : null}
    </section>
  );
}
