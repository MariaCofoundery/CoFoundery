import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HINT_FILTERS, hintCounts, hintFeed, type HintFilter } from "@/features/advisor/hintFeedModel";
import type { SetupHint } from "@/features/teams/programSetupHintsData";
import { UserText } from "@/features/ui/UserText";

const STATE_TONE = { open: "bg-amber-50 text-amber-900", answered: "bg-violet-50 text-violet-800", done: "bg-[#e3f3ef] text-[#0b5f57]" } as const;

/**
 * Ansicht „Hinweise“ im Bereich Teams der Begleitung (09.12.2026): alle Hinweise ans Founder Setup und die Antworten der Teams an einer Stelle,
 * mit Filter nach Stand und Team. Gelesen wird je Programm ueber `get_program_setup_board` (dieselbe Pruefung wie im Team-Arbeitsplatz).
 */
export async function HintFeed({ groups, filter, programId, locale }: { groups: { programId: string; teamName: string; hints: SetupHint[] }[]; filter: HintFilter; programId: string | null; locale: string }) {
  const [t, tSetup] = await Promise.all([getTranslations("advisor.programTeams.hintsFeed"), getTranslations("teams.setup")]);
  const entries = hintFeed(groups, filter, programId);
  const counts = hintCounts(groups.filter((group) => !programId || group.programId === programId));
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" }).format(new Date(iso));
  const href = (f: HintFilter, team: string | null) => {
    const params = new URLSearchParams({ ansicht: "hinweise" });
    if (f !== "open") params.set("stand", f);
    if (team) params.set("team", team);
    return `/advisor/teams?${params.toString()}`;
  };
  const chip = (on: boolean) => `inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`;
  return (
    <section className="mt-5 grid gap-4" aria-labelledby="hint-feed-title" data-hint-feed>
      <div>
        <h2 id="hint-feed-title" className="text-xl font-semibold text-[#0b1f3a]">{t("title")}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{t("text")}</p>
      </div>
      <nav aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
        {HINT_FILTERS.map((f) => (
          <Link key={f} href={href(f, programId)} aria-current={f === filter ? "page" : undefined} className={chip(f === filter)}>
            {t(`filters.${f}`)}{f !== "all" ? ` (${counts[f]})` : ""}
          </Link>
        ))}
      </nav>
      {groups.length > 1 ? (
        <nav aria-label={t("teamLabel")} className="flex flex-wrap gap-2">
          <Link href={href(filter, null)} aria-current={!programId ? "page" : undefined} className={chip(!programId)}>{t("allTeams")}</Link>
          {groups.map((group) => (
            <Link key={group.programId} href={href(filter, group.programId)} aria-current={programId === group.programId ? "page" : undefined} className={chip(programId === group.programId)}>
              {group.teamName}
            </Link>
          ))}
        </nav>
      ) : null}
      {entries.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-5 text-sm leading-6 text-slate-600">{t(`empty.${filter}`)}</p>
      ) : (
        <ul className="grid gap-3">
          {entries.map((entry) => (
            <li key={entry.hintId} className="grid gap-2 rounded-2xl border border-[#e4e2f0] bg-white p-4" data-hint-state={entry.state}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-[15px] font-semibold text-[#0b1f3a]">{entry.teamName} · {tSetup(`items.${entry.itemKey}.title`)}</p>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATE_TONE[entry.state]}`}>{t(`states.${entry.state}`)}</span>
              </div>
              <p className="text-[13px] text-slate-500">
                {t("hintBy", { author: entry.author || t("someone"), date: fmt(entry.createdAt) })}
                {entry.lastReply ? ` · ${t("lastReply", { author: entry.lastReply.author || t("someone"), date: fmt(entry.lastReply.createdAt) })}` : ` · ${t("noReply")}`}
              </p>
              <p className="whitespace-pre-wrap text-[15px] leading-6 text-slate-900"><UserText text={entry.body} /></p>
              {entry.lastReply ? (
                <blockquote className="whitespace-pre-wrap rounded-xl bg-[#f7f6fb] px-3 py-2 text-[14px] leading-6 text-slate-800">
                  <UserText text={entry.lastReply.body} />
                </blockquote>
              ) : null}
              <Link href={`/advisor/teams/${encodeURIComponent(entry.programId)}/setup#thema-${entry.itemKey}`} className="justify-self-start text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
                {t("toTopic")} →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
