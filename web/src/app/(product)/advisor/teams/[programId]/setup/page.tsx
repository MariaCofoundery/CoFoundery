import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { addProgramSetupHintAction } from "@/features/teams/programSetupHintsActions";
import { getProgramSetupBoard, type SetupTopicStatus } from "@/features/teams/programSetupHintsData";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { SetupHintThread } from "@/features/teams/SetupHintThread";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { FOUNDER_SETUP_ITEM_KEYS } from "@/features/teams/founderSetupCatalog";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { UserText } from "@/features/ui/UserText";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

const STATUS_TONE: Record<SetupTopicStatus, string> = {
  open: "bg-[#f1f0f7] text-[#4a4d68]",
  discussing: "bg-sky-50 text-sky-800",
  pending: "bg-violet-50 text-violet-800",
  confirmed: "bg-[#e3f3ef] text-[#0b5f57]",
};

/**
 * Founder Setup im Team-Arbeitsplatz (02.12.2026, Etappe 2): je Thema der Stand (nur mit aktueller Zustimmung aller, nie Entwuerfe),
 * das Vereinbarte und die Hinweise der Begleitung. Hinweise sieht das Team am Thema; es kann antworten und sie erledigen.
 */
export default async function ProgramTeamSetupPage({ params, searchParams }: { params: Promise<{ programId: string }>; searchParams?: Promise<{ hinweis?: string }> }) {
  const { programId } = await params;
  const { hinweis } = (await searchParams) ?? {};
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/setup`));
  const client = await createClient();
  const [meta, checklist, locale, t, tSetup, tTeams] = await Promise.all([
    getProgramMeta(client, programId),
    getProgramChecklist(client, programId),
    getRequestLocale(),
    getTranslations("advisor.programSetup"),
    getTranslations("teams.setup"),
    getTranslations("advisor.programTeams"),
  ]);
  if (!meta || !checklist || !meta.views.includes("setup")) notFound();
  const board = checklist.active ? await getProgramSetupBoard(client, programId) : null;
  const byKey = new Map(board?.items.map((item) => [item.itemKey, item]) ?? []);
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(iso));
  const base = `/advisor/teams/${programId}/setup`;
  const message = hinweis === "gesendet" ? t("sent") : hinweis === "geantwortet" ? t("replied") : hinweis === "erledigt" ? t("saved") : hinweis === "leer" ? t("empty") : hinweis === "fehler" ? t("failed") : null;

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProgramTeamHeader meta={meta} active="setup" names={checklist.members.map((m) => m.name)} locale={locale} />
        <h2 className="mt-6 text-xl font-semibold text-[#0b1f3a]">{t("title")}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{t("text")}</p>
        {message ? <p role={hinweis === "fehler" || hinweis === "leer" ? "alert" : "status"} className="mt-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800">{message}</p> : null}
        {!checklist.active ? (
          <p className="mt-4 rounded-2xl border border-[#e4e2f0] bg-white p-5 text-sm text-slate-600">{tTeams(`reasons.${checklist.reason ?? "waiting_consent"}.text`)}</p>
        ) : !board ? null : (
          <>
            {!board.statusAllowed ? <p className="mt-4 max-w-3xl rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950" data-setup-status-locked>{t("statusLocked")}</p> : null}
            {/* Je Thema eine Zeile (Durchsicht 04.12.2026): zugeklappt Thema + Stand + "Hinweis geben"; offen, wenn es schon etwas Vereinbartes oder Hinweise gibt. */}
            <ul className="mt-5 grid gap-3 lg:grid-cols-2 lg:items-start" data-program-setup-board>
              {FOUNDER_SETUP_ITEM_KEYS.map((key) => {
                const item = byKey.get(key);
                const hints = board.hints.filter((h) => h.itemKey === key);
                return (
                  <li key={key} id={`thema-${key}`} className="scroll-mt-24 rounded-2xl border border-[#e4e2f0] bg-white" data-setup-topic={key} data-status={item?.status ?? "hidden"}>
                    <details className="group" open={Boolean(item?.confirmed) || hints.length > 0}>
                      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-700 [&::-webkit-details-marker]:hidden">
                        <h3 className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-[#0b1f3a]">{tSetup(`items.${key}.title`)}</h3>
                        {item?.status ? <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[item.status]}`}>{t(`status.${item.status}`)}</span> : null}
                        <span className="hidden shrink-0 text-sm font-semibold text-violet-800 sm:inline" data-give-hint>{t("giveHint")}</span>
                        <span className="sr-only sm:hidden">{t("giveHint")}</span>
                        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-slate-500 transition-transform group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
                      </summary>
                      <div className="px-4 pb-4">
                        {item?.confirmed ? (
                          <div className="rounded-xl bg-[#f3faf7] px-3 py-2 text-sm text-slate-800">
                            <p className="font-semibold text-[#0b5f57]">{tSetup(`outcomes.${item.confirmed.resolutionStatus}`)} · {t("agreed", { date: fmt(item.confirmed.confirmedAt) })}</p>
                            {item.confirmed.note ? <p className="mt-1 whitespace-pre-wrap leading-6"><UserText text={item.confirmed.note} /></p> : null}
                          </div>
                        ) : null}
                        {hints.length > 0 ? (
                          <div className="mt-3 grid gap-2">
                            {hints.map((hint) => <SetupHintThread key={hint.hintId} hint={hint} back={`${base}#thema-${key}`} locale={locale} />)}
                          </div>
                        ) : null}
                        <form action={addProgramSetupHintAction} className="mt-3 grid gap-2">
                          <input type="hidden" name="programId" value={programId} />
                          <input type="hidden" name="itemKey" value={key} />
                          <input type="hidden" name="back" value={`${base}#thema-${key}`} />
                          <textarea name="body" required maxLength={2000} rows={3} placeholder={t("hintPlaceholder")} aria-label={t("giveHint")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                          <p className="text-xs text-slate-500">{t("hintNote")}</p>
                          <SubmitButton label={t("send")} pendingLabel="…" className="brand-cta inline-flex min-h-10 w-fit items-center rounded-xl px-4 text-sm font-semibold" />
                        </form>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </>
  );
}
