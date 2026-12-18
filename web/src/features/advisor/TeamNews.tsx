import { getTranslations } from "next-intl/server";
import { dismissInAppNoticeAction, openInAppNoticeAction } from "@/features/notifications/inAppNoticeActions";
import type { TeamNewsItem } from "@/features/advisor/teamNewsData";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * "Neu bei deinen Teams" auf der Startseite der Begleitung (02.12.2026): was bei den Teams im Programm passiert ist, ohne nachschauen zu muessen.
 * Jede Zeile fuehrt direkt an die richtige Stelle im Team-Arbeitsplatz ("Ansehen" liest sie), "Gelesen" nimmt sie nur weg. Nennt das Team und
 * die Art des Ereignisses, nie Inhalte. Ohne Neues steht hier nichts.
 */
export async function TeamNews({ items, more, teamNameOf, locale }: { items: TeamNewsItem[]; more: number; teamNameOf: (programId: string) => string | null; locale: string }) {
  if (items.length === 0) return null;
  const t = await getTranslations("advisor.teamNews");
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" });
  return (
    <section aria-labelledby="team-news-title" className="rounded-card border border-violet-200 bg-violet-50/50 p-5 sm:p-6" data-team-news>
      <h2 id="team-news-title" className="text-xs font-semibold text-action-ink">{t("title")}</h2>
      <ul className="mt-3 grid gap-2">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-card border border-violet-100 bg-surface px-4 py-3" data-team-news-kind={item.kind}>
            <span className="min-w-0 flex-1">
              <span className="block text-small font-semibold text-ink">{(item.programId ? teamNameOf(item.programId) : null) ?? "—"}</span>
              <span className="block text-body text-ink-soft">{t(`kinds.${item.kind}`)}</span>
              <span className="block text-xs text-muted">{t("since", { date: date.format(new Date(item.createdAt)) })}</span>
            </span>
            <form action={openInAppNoticeAction}>
              <input type="hidden" name="noticeId" value={item.id} />
              <SubmitButton label={t("open")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-control bg-action px-4 text-small font-semibold text-white hover:bg-action-strong" />
            </form>
            <form action={dismissInAppNoticeAction}>
              <input type="hidden" name="noticeId" value={item.id} />
              <SubmitButton label={t("dismiss")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-control border border-line px-3 text-small font-medium text-ink-soft hover:border-slate-500" />
            </form>
          </li>
        ))}
      </ul>
      {more > 0 ? <p className="mt-2 text-xs text-muted">{t("more", { count: more })}</p> : null}
    </section>
  );
}
