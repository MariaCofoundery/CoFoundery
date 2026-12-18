import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { consentProgramViewsAction } from "@/features/advisor/programFlowActions";
import { programViewTitles } from "@/features/advisor/ProgramFlowSection";
import { nextFlowStep, type FlowStep, type ProgramFlow } from "@/features/advisor/programFlowModel";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * "Euer Weg im Programm" (Programmablauf, 02.12.2026): nummerierte Pflichtschritte in der Reihenfolge des Programms, "Als Naechstes" am
 * ersten offenen, Frist als ruhiger Hinweis, darunter die optionalen Schritte. Haekchen statt Zahl: kein Prozent, kein "x von y".
 * Spaeter hinzugenommene Bereiche stehen getrennt und werden erst nach eigener Zustimmung (und der aller) sichtbar.
 */
export async function ProgramFlowCard({ flow, locale }: { flow: ProgramFlow; locale: string }) {
  const t = await getTranslations("advisor.programFlow.founder");
  const tNotice = await getTranslations("advisor.teamProgram.viewsNotice");
  const titles = await programViewTitles();
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const next = nextFlowStep(flow);
  const required = flow.steps.filter((step) => step.required);
  const optional = flow.steps.filter((step) => !step.required);
  const pendingOpen = flow.pending.filter((p) => !p.mine);
  const pendingMine = flow.pending.filter((p) => p.mine);

  const dueText = (step: FlowStep) =>
    !step.dueOn || step.done ? null
      : step.due === "past" ? t("duePast", { date: fmt(step.dueOn) })
      : step.due === "today" ? t("dueToday")
      : t("dueOn", { date: fmt(step.dueOn) });

  return (
    <section aria-labelledby={`flow-${flow.programId}`} className="rounded-card border border-line bg-surface p-4 sm:p-5" data-program-flow-card>
      <h3 id={`flow-${flow.programId}`} className="text-heading font-semibold text-ink">{t("title")}</h3>
      {/* "Alles erledigt" nur, wenn auch nichts mehr auf Zustimmung wartet. */}
      <p className="mt-1 text-body text-muted">{next || flow.pending.length > 0 ? t("intro", { org: flow.orgName }) : t("allDone")}</p>

      {required.length > 0 ? (
        <ol className="relative mt-4 grid gap-2.5 pl-10 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-[3px] before:rounded before:bg-[#e4e2f0]">
          {required.map((step, index) => {
            const isNext = next?.view === step.view;
            const due = dueText(step);
            return (
              <li key={step.view} className={`relative rounded-card border px-3.5 py-3 ${isNext ? "border-2 border-violet-600 bg-violet-50/70" : "border-line bg-surface"}`} data-flow-step={step.view} data-state={step.done ? "done" : isNext ? "next" : "open"}>
                <span aria-hidden="true" className={`absolute -left-10 top-2.5 grid h-8 w-8 place-items-center rounded-full border-2 text-small font-bold ${step.done ? "border-emerald-600 bg-emerald-600 text-white" : isNext ? "border-violet-600 bg-action text-white" : "border-violet-300 bg-surface text-action-ink"}`}>
                  {step.done ? "✓" : index + 1}
                </span>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-body font-semibold ${step.done ? "text-muted" : "text-ink"}`}>{titles[step.view]}</span>
                  <span className="flex flex-wrap gap-1.5">
                    {step.done ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">{t("done")}</span> : null}
                    {isNext ? <span className="rounded-full bg-action px-2 py-0.5 text-xs font-semibold text-white">{t("next")}</span> : null}
                    {step.kind === "team" && !step.done ? <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">{t("forTeam")}</span> : null}
                    {due ? <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${step.due === "past" || step.due === "today" || step.due === "soon" ? "bg-amber-50 text-amber-800" : "bg-page text-ink-soft"}`}>{due}</span> : null}
                  </span>
                </div>
                {!step.done && step.kind === "team" ? <p className="mt-1 text-body text-muted">{t("teamHint")}</p> : null}
                {!step.done ? (
                  <Link href={step.href} className={`mt-2 inline-flex min-h-10 items-center rounded-control px-4 text-small font-semibold ${isNext ? "bg-action text-white hover:bg-action-strong" : "border border-line bg-surface text-ink-soft hover:bg-page"}`}>
                    {step.kind === "person" ? t("ctaPerson") : t("ctaTeam")}
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}

      {optional.length > 0 ? (
        <div className="mt-5">
          <p className="text-small font-semibold text-ink">{t("optionalTitle")}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {optional.map((step) => (
              <li key={step.view} data-flow-step={step.view} data-state={step.done ? "done" : "optional"}>
                <Link href={step.href} className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-small ${step.done ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-dashed border-line bg-surface text-ink-soft hover:border-violet-400"}`}>
                  {step.done ? "✓ " : ""}{titles[step.view]}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {pendingOpen.length > 0 ? (
        <form action={consentProgramViewsAction} className="mt-5 grid gap-2 rounded-card border border-violet-200 bg-violet-50/60 p-4" data-flow-pending>
          <input type="hidden" name="programId" value={flow.programId} />
          {pendingOpen.map((p) => <input key={p.view} type="hidden" name="views" value={p.view} />)}
          <p className="text-small font-semibold text-ink">{t("pendingTitle", { org: flow.orgName })}</p>
          <ul className="flex flex-wrap gap-1.5">{pendingOpen.map((p) => <li key={p.view} className="rounded-full bg-surface px-2.5 py-1 text-small text-ink-soft ring-1 ring-violet-200">{titles[p.view]}</li>)}</ul>
          <p className="text-xs leading-5 text-muted">{t("pendingText")}</p>
          {pendingOpen.some((p) => p.view === "emotional") ? <p className="rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950" data-flow-pending-emotional>{tNotice("emotionalBeta", { org: flow.orgName })}</p> : null}
          <SubmitButton label={t("pendingButton")} pendingLabel="…" className="brand-cta inline-flex min-h-10 w-fit items-center rounded-control px-4 text-small font-semibold" />
        </form>
      ) : null}
      {pendingMine.length > 0 ? (
        <p className="mt-3 text-xs leading-5 text-muted" data-flow-pending-mine>{pendingMine.map((p) => titles[p.view]).join(", ")}: {t("pendingMine")}</p>
      ) : null}
    </section>
  );
}
