import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { berlinDate, ModerationMessageList } from "@/features/moderation/ModerationMessageList";
import { getMyModeration, TRUST_CONTACT_EMAIL } from "@/features/moderation/myModeration";
import { CARD, chip, notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const RESULTS = new Set(["appeal", "statement", "error", "closed"]);

/**
 * Nachrichten der Moderation (Etappe 2, Schritt 2): Hinweise, ausgeblendete Nachrichten, Verwarnungen mit Anhoerung,
 * Sperren mit Einspruch - und was aus den eigenen Meldungen geworden ist, ohne Einzelheiten ueber andere.
 * Hierhin fuehren die Hinweise "moderation_message" und "report_handled". Ruhig: keine Markenflaeche, kein Moment.
 */
export default async function MyModerationPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/moderation"));

  const [t, tSafety, tResult, locale, view, query] = await Promise.all([
    getTranslations("moderation.safety.page"),
    getTranslations("moderation.safety"),
    getTranslations("moderation.safety.result"),
    getLocale(),
    getMyModeration(await createClient()),
    searchParams,
  ]);
  const result = query.ergebnis && RESULTS.has(query.ergebnis) ? query.ergebnis : null;
  const actions = view?.actions ?? [];
  const reports = view?.reports ?? [];

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-display font-bold text-ink">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro")}</p>

      {result ? (
        <p role={result === "error" || result === "closed" ? "alert" : "status"} className={`mt-5 ${notice(result === "error" || result === "closed" ? "alert" : "ok")}`}>
          {tResult(result)}
        </p>
      ) : null}

      <div className="mt-6">
        {actions.length > 0 ? (
          <ModerationMessageList actions={actions} locale={locale} back="/moderation" />
        ) : (
          <p className="text-body text-muted">{t("empty")}</p>
        )}
      </div>

      {reports.length > 0 ? (
        <section aria-labelledby="my-reports" className={`mt-8 ${CARD}`}>
          <h2 id="my-reports" className="text-heading font-semibold text-ink">
            {t("reportsTitle")}
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {reports.map((report) => (
              <li key={report.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-body text-ink">{t("reportedOn", { date: berlinDate(report.createdAt, locale) })}</p>
                  <p className="text-small text-muted">{report.status === "closed" ? t("reportClosed") : t("reportOpen")}</p>
                </div>
                <span className={chip(report.status === "closed" ? "ok" : "wait")}>{report.status === "closed" ? "✓" : "…"}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className={`mt-8 ${notice("neutral")}`}>{tSafety("trust", { email: TRUST_CONTACT_EMAIL })}</p>
    </main>
  );
}
