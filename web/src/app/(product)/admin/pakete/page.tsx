import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { adminReviewPackageAction, adminSetExpertsVisibleAction } from "@/features/experts/adminActions";
import { PackageDetails } from "@/features/experts/PackageDetails";
import { parsePackageVersion, type PackageVersion } from "@/features/experts/profileData";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PROBLEMS = new Set(["note", "own", "stale", "confirm", "error"]);
const RESULTS = new Set(["approved", "returned", "gate", ...PROBLEMS]);

type Row = { packageId: string; userId: string; offline: boolean; name: string; tier: number; version: PackageVersion; live: PackageVersion | null };

function parseRows(value: unknown): Row[] {
  return (Array.isArray(value) ? value : []).flatMap((item) => {
    const raw = item && typeof item === "object" ? (item as Record<string, unknown>) : null;
    const version = raw ? parsePackageVersion(raw.version) : null;
    if (!raw || !version || typeof raw.package_id !== "string" || typeof raw.user_id !== "string") return [];
    return [{
      packageId: raw.package_id,
      userId: raw.user_id,
      offline: raw.offline === true,
      name: typeof raw.name === "string" ? raw.name : "",
      tier: typeof raw.tier === "number" ? raw.tier : 1,
      version,
      live: parsePackageVersion(raw.live),
    }];
  });
}

function berlinDay(value: string | null, locale: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(value));
}

/**
 * Pakete pruefen (Etappe 2, Schritt 3): Fassungen in Pruefung, aelteste zuerst, mit der bisher freigegebenen Fassung zum
 * Vergleich; freigeben oder mit Hinweis zurueckgeben. Oben das Tor: erst damit sehen Mitglieder Profile und Pakete.
 */
export default async function AdminPackagesPage({ searchParams }: { searchParams: Promise<{ ansicht?: string; ergebnis?: string }> }) {
  const client = await requirePlatformAdmin();
  const query = await searchParams;
  const view = query.ansicht === "live" ? "live" : "review";
  const [t, locale, list, switches] = await Promise.all([
    getTranslations("admin.packages"),
    getLocale(),
    client.rpc("admin_expert_packages", { p_view: view }),
    client.rpc("admin_platform_switches"),
  ]);
  const rows = list.error ? null : parseRows(list.data);
  const gate = ((switches.data ?? {}) as Record<string, { enabled?: boolean; changed_at?: string }>).experts_visible ?? {};
  const gateOn = gate.enabled === true;
  const result = query.ergebnis && RESULTS.has(query.ergebnis) ? query.ergebnis : null;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/admin" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        {"← "}
        {t("back")}
      </Link>
      <h1 className="mt-2 text-display font-bold text-ink">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro")}</p>

      {result ? (
        <p role={PROBLEMS.has(result) ? "alert" : "status"} className={`mt-5 ${notice(PROBLEMS.has(result) ? "alert" : "ok")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}

      <section aria-labelledby="gate-title" className={`mt-6 ${CARD}`}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="gate-title" className="text-heading font-semibold text-ink">
            {t("gate.title")}
          </h2>
          <span className={chip(gateOn ? "ok" : "neutral")}>{gateOn ? t("gate.on") : t("gate.off")}</span>
          {gate.changed_at ? <span className="text-small text-muted">{t("gate.changed", { date: berlinDay(gate.changed_at, locale) })}</span> : null}
        </div>
        <p className="mt-2 max-w-2xl text-body text-ink-soft">{gateOn ? t("gate.textOn") : t("gate.textOff")}</p>
        {gateOn ? (
          <form action={adminSetExpertsVisibleAction.bind(null, false)} className="mt-4">
            <button type="submit" className={button("secondary", "sm")}>
              {t("gate.switchOff")}
            </button>
          </form>
        ) : (
          <form action={adminSetExpertsVisibleAction.bind(null, true)} className="mt-4 grid gap-3">
            <label className="flex items-start gap-2 text-small text-ink-soft">
              <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
              {t("gate.confirm")}
            </label>
            <button type="submit" className={button("secondary", "sm", "w-fit")}>
              {t("gate.switchOn")}
            </button>
          </form>
        )}
      </section>

      <nav aria-label={t("title")} className="mt-8 flex flex-wrap gap-2 border-b border-line">
        {(["review", "live"] as const).map((item) => (
          <Link
            key={item}
            href={item === "review" ? "/admin/pakete" : "/admin/pakete?ansicht=live"}
            aria-current={item === view ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-small font-semibold ${item === view ? "border-action text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t(`views.${item}`)}
          </Link>
        ))}
      </nav>
      {view === "review" ? <p className="mt-4 text-small text-muted">{t("checklist")}</p> : null}

      <div className="mt-5 grid gap-5">
        {rows === null ? <p role="alert" className={notice("alert")}>{t("loadError")}</p> : null}
        {rows?.length === 0 ? <p className="py-4 text-body text-muted">{view === "review" ? t("emptyReview") : t("emptyLive")}</p> : null}
        {rows?.map((row) => (
          <article key={row.version.id} className={`${CARD} min-w-0 [overflow-wrap:anywhere]`}>
            <header className="flex flex-wrap items-center gap-2">
              <h2 className="text-heading font-semibold text-ink">{row.version.title}</h2>
              <span className={chip("neutral")}>{t("version", { n: row.version.versionNo })}</span>
              {row.offline ? <span className={chip("neutral")}>{t("offline")}</span> : null}
            </header>
            <p className="mt-1 text-small text-muted">
              {t("by", { name: row.name || "?" })} · {t("tier", { tier: row.tier })}
              {row.tier < 3 ? ` · ${t("tierHint")}` : ""} ·{" "}
              {view === "review" ? t("submittedOn", { date: berlinDay(row.version.submittedAt, locale) }) : t("approvedOn", { date: berlinDay(row.version.reviewedAt, locale) })}
              {" · "}
              <Link href={`/fachleute/${row.userId}`} className="font-semibold text-action-ink underline-offset-4 hover:underline">
                {t("profile")}
              </Link>
            </p>
            <div className="mt-4">
              <PackageDetails version={row.version} locale={locale} />
            </div>
            {row.live ? (
              <details className="mt-4 border-t border-line pt-4">
                <summary className="cursor-pointer text-small font-semibold text-action-ink">{t("current")}</summary>
                <div className="mt-3">
                  <PackageDetails version={row.live} locale={locale} />
                </div>
              </details>
            ) : null}
            {view === "review" ? (
              <form action={adminReviewPackageAction} className="mt-5 grid gap-4 border-t border-line pt-4">
                <input type="hidden" name="versionId" value={row.version.id} />
                <fieldset className="flex flex-wrap gap-4">
                  <legend className={`${FIELD_LABEL} mb-2`}>{t("decision")}</legend>
                  {(["approve", "return"] as const).map((decision) => (
                    <label key={decision} className="flex items-center gap-2 text-body text-ink">
                      <input type="radio" name="decision" value={decision} required />
                      {decision === "approve" ? t("approve") : t("returnIt")}
                    </label>
                  ))}
                </fieldset>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("noteLabel")}</span>
                  <textarea name="note" rows={3} maxLength={1000} className={FIELD} />
                  <span className={FIELD_HINT}>{t("noteHint")}</span>
                </label>
                <button type="submit" className={button("primary", "sm", "w-fit")}>
                  {t("decide")}
                </button>
              </form>
            ) : null}
          </article>
        ))}
      </div>
    </main>
  );
}
