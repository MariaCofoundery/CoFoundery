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
    <section aria-labelledby="team-news-title" className="rounded-3xl border border-violet-200 bg-violet-50/50 p-5 sm:p-6" data-team-news>
      <h2 id="team-news-title" className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-800">{t("title")}</h2>
      <ul className="mt-3 grid gap-2">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 py-3" data-team-news-kind={item.kind}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-950">{(item.programId ? teamNameOf(item.programId) : null) ?? "—"}</span>
              <span className="block text-sm leading-5 text-slate-700">{t(`kinds.${item.kind}`)}</span>
              <span className="block text-xs text-slate-500">{t("since", { date: date.format(new Date(item.createdAt)) })}</span>
            </span>
            <form action={openInAppNoticeAction}>
              <input type="hidden" name="noticeId" value={item.id} />
              <SubmitButton label={t("open")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800" />
            </form>
            <form action={dismissInAppNoticeAction}>
              <input type="hidden" name="noticeId" value={item.id} />
              <SubmitButton label={t("dismiss")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:border-slate-500" />
            </form>
          </li>
        ))}
      </ul>
      {more > 0 ? <p className="mt-2 text-xs text-slate-500">{t("more", { count: more })}</p> : null}
    </section>
  );
}
