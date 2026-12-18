import { getTranslations } from "next-intl/server";
import { addProgramSetupHintAction } from "@/features/teams/programSetupHintsActions";
import type { getProgramSetupBoard, SetupTopicStatus } from "@/features/teams/programSetupHintsData";
import { SetupHintThread } from "@/features/teams/SetupHintThread";
import { FOUNDER_SETUP_ITEM_KEYS } from "@/features/teams/founderSetupCatalog";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { UserText } from "@/features/ui/UserText";

const STATUS_TONE: Record<SetupTopicStatus, string> = {
  open: "bg-[#f1f0f7] text-[#4a4d68]",
  discussing: "bg-sky-50 text-sky-800",
  pending: "bg-violet-50 text-violet-800",
  confirmed: "bg-[#e3f3ef] text-[#0b5f57]",
};

/**
 * Das Founder Setup aus Sicht der Begleitung: je Thema der Stand (nur mit Zustimmung aller, nie Entwuerfe), das Vereinbarte und die Hinweise.
 * Seit 09.12.2026 ein Bauteil, damit es auch im Durchgang als eigener Schritt steht (`back`: wohin die Formulare zurueckfuehren).
 */
export async function ProgramSetupBoard({
  programId,
  board,
  locale,
  back,
}: {
  programId: string;
  board: NonNullable<Awaited<ReturnType<typeof getProgramSetupBoard>>>;
  locale: string;
  /** Pfad ohne Anker, z. B. /advisor/teams/<id>/setup oder /advisor/teams/<id>/durchgang?schritt=setup. */
  back: string;
}) {
  const [t, tSetup] = await Promise.all([getTranslations("advisor.programSetup"), getTranslations("teams.setup")]);
  const byKey = new Map(board.items.map((item) => [item.itemKey, item]));
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(iso));
  const base = back;
  return (
    <>
      {!board.statusAllowed ? <p className="mt-4 max-w-3xl rounded-control bg-amber-50 px-4 py-3 text-body text-amber-950" data-setup-status-locked>{t("statusLocked")}</p> : null}
      {/* Je Thema eine Zeile (Durchsicht 04.12.2026): zugeklappt Thema + Stand + "Hinweis geben"; offen, wenn es schon etwas Vereinbartes oder Hinweise gibt. */}
      <ul className="mt-5 grid gap-3 lg:grid-cols-2 lg:items-start" data-program-setup-board>
        {FOUNDER_SETUP_ITEM_KEYS.map((key) => {
          const item = byKey.get(key);
          const hints = board.hints.filter((h) => h.itemKey === key);
          return (
            <li key={key} id={`thema-${key}`} className="scroll-mt-24 rounded-card border border-line bg-surface" data-setup-topic={key} data-status={item?.status ?? "hidden"}>
              <details className="group" open={Boolean(item?.confirmed) || hints.length > 0}>
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-700 [&::-webkit-details-marker]:hidden">
                  <h3 className="min-w-0 flex-1 text-body font-semibold leading-snug text-ink">{tSetup(`items.${key}.title`)}</h3>
                  {item?.status ? <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[item.status]}`}>{t(`status.${item.status}`)}</span> : null}
                  <span className="hidden shrink-0 text-small font-semibold text-action-ink sm:inline" data-give-hint>{t("giveHint")}</span>
                  <span className="sr-only sm:hidden">{t("giveHint")}</span>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted transition-transform group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
                </summary>
                <div className="px-4 pb-4">
                  {item?.confirmed ? (
                    <div className="rounded-control bg-[#f3faf7] px-3 py-2 text-small text-ink-soft">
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
                    <textarea name="body" required maxLength={2000} rows={3} placeholder={t("hintPlaceholder")} aria-label={t("giveHint")} className="w-full rounded-control border border-line px-3 py-2 text-small" />
                    <p className="text-xs text-muted">{t("hintNote")}</p>
                    <SubmitButton label={t("send")} pendingLabel="…" className="brand-cta inline-flex min-h-10 w-fit items-center rounded-control px-4 text-small font-semibold" />
                  </form>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
