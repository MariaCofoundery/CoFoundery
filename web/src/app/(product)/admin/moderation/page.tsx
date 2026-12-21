import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { requireModerator } from "@/features/moderation/access";
import { setModeratorAction } from "@/features/moderation/deskActions";
import { loadDeskActions, loadDeskReports, loadModerators, type DeskAction } from "@/features/moderation/deskData";
import { deskUrl, deskView, isDeskResult, type DeskView } from "@/features/moderation/deskModel";
import { ActionCard, berlinDay, ReportCard } from "@/features/moderation/ModerationDesk";
import { button, CARD, FIELD, FIELD_LABEL, notice } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PROBLEM_RESULTS = new Set(["invalid", "error", "hearing_running", "second_person", "admin_only", "message_required", "reason_required", "ends_invalid", "demote_invalid", "target_missing", "appeal_involved", "not_found_email"]);

/**
 * Moderation (Etappe 2, Schritt 2): fuer Admins und Moderator:innen.
 *
 * Offen und Erledigt zeigen neue Meldungen (safety_reports) und alte Connect-Meldungen (network_reports) zusammen,
 * akute zuerst. Massnahmen zeigt Vorschlaege (Anhoerung, zweite Person), offene Einsprueche, Wirksames und die letzten
 * 90 Tage. "Moderation im Team" (Moderator:innen benennen und entziehen) sehen nur Admins.
 */
export default async function ModerationPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { client, isAdmin } = await requireModerator();
  const params = await searchParams;
  const view = deskView(params.ansicht, isAdmin);
  const result = isDeskResult(params.ergebnis) ? params.ergebnis : null;
  const [t, locale] = await Promise.all([getTranslations("moderation.desk"), getLocale()]);

  const views: DeskView[] = isAdmin ? ["offen", "erledigt", "massnahmen", "team"] : ["offen", "erledigt", "massnahmen"];

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      {isAdmin ? (
        <Link href="/admin" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
          {"← "}
          {t("back")}
        </Link>
      ) : null}
      <h1 className="mt-2 text-display font-bold text-ink">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro")}</p>

      <nav aria-label={t("title")} className="mt-6 flex flex-wrap gap-2 border-b border-line">
        {views.map((item) => (
          <Link
            key={item}
            href={deskUrl(item)}
            aria-current={item === view ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-small font-semibold ${item === view ? "border-action text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t(`views.${item}`)}
          </Link>
        ))}
      </nav>

      {result ? (
        <p role={PROBLEM_RESULTS.has(result) ? "alert" : "status"} className={`mt-5 ${notice(PROBLEM_RESULTS.has(result) ? "alert" : "ok")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}

      <div className="mt-6">
        {view === "offen" || view === "erledigt" ? (
          <ReportList view={view} isAdmin={isAdmin} locale={locale} client={client} />
        ) : view === "massnahmen" ? (
          <ActionList isAdmin={isAdmin} locale={locale} client={client} />
        ) : (
          <TeamList locale={locale} client={client} />
        )}
      </div>
    </main>
  );
}

type Client = Awaited<ReturnType<typeof requireModerator>>["client"];

async function ReportList({ view, isAdmin, locale, client }: { view: "offen" | "erledigt"; isAdmin: boolean; locale: string; client: Client }) {
  const t = await getTranslations("moderation.desk");
  const reports = await loadDeskReports(client, view === "offen" ? "open" : "closed");
  if (!reports) return <p role="alert" className={notice("alert")}>{t("loadError")}</p>;
  if (!reports.length) return <p className="py-6 text-body text-muted">{view === "offen" ? t("emptyOpen") : t("emptyClosed")}</p>;
  return (
    <div className="grid gap-5">
      {reports.map((report) => (
        <ReportCard key={`${report.source}-${report.id}`} report={report} view={view} isAdmin={isAdmin} locale={locale} />
      ))}
    </div>
  );
}

async function ActionList({ isAdmin, locale, client }: { isAdmin: boolean; locale: string; client: Client }) {
  const t = await getTranslations("moderation.desk");
  const actions = await loadDeskActions(client);
  if (!actions) return <p role="alert" className={notice("alert")}>{t("loadError")}</p>;
  if (!actions.length) return <p className="py-6 text-body text-muted">{t("emptyActions")}</p>;
  const openAppeal = (action: DeskAction) => action.appeal !== null && action.appeal.outcome === null;
  const sections: Array<[string, DeskAction[]]> = [
    ["proposed", actions.filter((action) => action.status === "proposed")],
    ["appeals", actions.filter(openAppeal)],
    ["active", actions.filter((action) => action.status === "active" && !openAppeal(action))],
    ["recent", actions.filter((action) => action.status === "rejected" || action.status === "lifted")],
  ];
  return (
    <div className="grid gap-8">
      {sections
        .filter(([, list]) => list.length > 0)
        .map(([key, list]) => (
          <section key={key} aria-labelledby={`desk-${key}`}>
            <h2 id={`desk-${key}`} className="text-heading font-semibold text-ink">
              {t(`sections.${key}`)}
            </h2>
            <div className="mt-3 grid gap-4">
              {list.map((action) => (
                <ActionCard key={action.id} action={action} isAdmin={isAdmin} locale={locale} />
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}

async function TeamList({ locale, client }: { locale: string; client: Client }) {
  const t = await getTranslations("moderation.desk");
  const moderators = await loadModerators(client);
  return (
    <div className="grid gap-6">
      <p className="max-w-2xl text-body text-ink-soft">{t("team.intro")}</p>
      {!moderators ? (
        <p role="alert" className={notice("alert")}>{t("loadError")}</p>
      ) : moderators.length === 0 ? (
        <p className="text-body text-muted">{t("team.empty")}</p>
      ) : (
        <ul className={`${CARD} divide-y divide-line`}>
          {moderators.map((moderator) => (
            <li key={moderator.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-body font-semibold text-ink">{moderator.name || moderator.email || t("noName")}</p>
                <p className="text-small text-muted">
                  {moderator.email ? `${moderator.email} · ` : ""}
                  {t("team.since", { date: berlinDay(moderator.since, locale) })}
                </p>
              </div>
              <form action={setModeratorAction}>
                <input type="hidden" name="on" value="0" />
                <input type="hidden" name="userId" value={moderator.userId} />
                <button type="submit" className={button("secondary", "sm")}>
                  {t("team.remove")}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={setModeratorAction} className={`${CARD} grid gap-4`}>
        <h2 className="text-heading font-semibold text-ink">{t("team.addTitle")}</h2>
        <input type="hidden" name="on" value="1" />
        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("team.email")}</span>
          <input type="email" name="email" required maxLength={320} autoComplete="off" className={FIELD} />
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" name="confidentiality" required className="mt-1" />
          <span className="text-small text-ink-soft">{t("team.confidentiality")}</span>
        </label>
        <button type="submit" className={button("primary", "md", "w-fit")}>
          {t("team.add")}
        </button>
      </form>
    </div>
  );
}
