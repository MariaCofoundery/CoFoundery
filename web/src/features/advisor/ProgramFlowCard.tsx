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
    <section aria-labelledby={`flow-${flow.programId}`} className="rounded-2xl border border-[#e4e2f0] bg-white p-4 sm:p-5" data-program-flow-card>
      <h3 id={`flow-${flow.programId}`} className="text-lg font-semibold text-[#0b1f3a]">{t("title")}</h3>
      {/* "Alles erledigt" nur, wenn auch nichts mehr auf Zustimmung wartet. */}
      <p className="mt-1 text-sm leading-6 text-slate-600">{next || flow.pending.length > 0 ? t("intro", { org: flow.orgName }) : t("allDone")}</p>

      {required.length > 0 ? (
        <ol className="relative mt-4 grid gap-2.5 pl-10 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-[3px] before:rounded before:bg-[#e4e2f0]">
          {required.map((step, index) => {
            const isNext = next?.view === step.view;
            const due = dueText(step);
            return (
              <li key={step.view} className={`relative rounded-2xl border px-3.5 py-3 ${isNext ? "border-2 border-violet-600 bg-violet-50/70" : "border-[#e4e2f0] bg-white"}`} data-flow-step={step.view} data-state={step.done ? "done" : isNext ? "next" : "open"}>
                <span aria-hidden="true" className={`absolute -left-10 top-2.5 grid h-8 w-8 place-items-center rounded-full border-2 text-[13px] font-bold ${step.done ? "border-emerald-600 bg-emerald-600 text-white" : isNext ? "border-violet-600 bg-violet-600 text-white" : "border-violet-300 bg-white text-violet-800"}`}>
                  {step.done ? "✓" : index + 1}
                </span>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-[15px] font-semibold ${step.done ? "text-slate-500" : "text-[#0b1f3a]"}`}>{titles[step.view]}</span>
                  <span className="flex flex-wrap gap-1.5">
                    {step.done ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">{t("done")}</span> : null}
                    {isNext ? <span className="rounded-full bg-violet-600 px-2 py-0.5 text-xs font-semibold text-white">{t("next")}</span> : null}
                    {step.kind === "team" && !step.done ? <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">{t("forTeam")}</span> : null}
                    {due ? <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${step.due === "past" || step.due === "today" || step.due === "soon" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-700"}`}>{due}</span> : null}
                  </span>
                </div>
                {!step.done && step.kind === "team" ? <p className="mt-1 text-sm leading-5 text-slate-600">{t("teamHint")}</p> : null}
                {!step.done ? (
                  <Link href={step.href} className={`mt-2 inline-flex min-h-10 items-center rounded-xl px-4 text-sm font-semibold ${isNext ? "bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] text-white hover:opacity-90" : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"}`}>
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
          <p className="text-sm font-semibold text-[#0b1f3a]">{t("optionalTitle")}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {optional.map((step) => (
              <li key={step.view} data-flow-step={step.view} data-state={step.done ? "done" : "optional"}>
                <Link href={step.href} className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-sm ${step.done ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-dashed border-slate-300 bg-white text-slate-700 hover:border-violet-400"}`}>
                  {step.done ? "✓ " : ""}{titles[step.view]}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {pendingOpen.length > 0 ? (
        <form action={consentProgramViewsAction} className="mt-5 grid gap-2 rounded-2xl border border-violet-200 bg-violet-50/60 p-4" data-flow-pending>
          <input type="hidden" name="programId" value={flow.programId} />
          {pendingOpen.map((p) => <input key={p.view} type="hidden" name="views" value={p.view} />)}
          <p className="text-sm font-semibold text-[#0b1f3a]">{t("pendingTitle", { org: flow.orgName })}</p>
          <ul className="flex flex-wrap gap-1.5">{pendingOpen.map((p) => <li key={p.view} className="rounded-full bg-white px-2.5 py-1 text-sm text-slate-800 ring-1 ring-violet-200">{titles[p.view]}</li>)}</ul>
          <p className="text-xs leading-5 text-slate-600">{t("pendingText")}</p>
          {pendingOpen.some((p) => p.view === "emotional") ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950" data-flow-pending-emotional>{tNotice("emotionalBeta", { org: flow.orgName })}</p> : null}
          <SubmitButton label={t("pendingButton")} pendingLabel="…" className="brand-cta inline-flex min-h-10 w-fit items-center rounded-xl px-4 text-sm font-semibold" />
        </form>
      ) : null}
      {pendingMine.length > 0 ? (
        <p className="mt-3 text-xs leading-5 text-slate-600" data-flow-pending-mine>{pendingMine.map((p) => titles[p.view]).join(", ")}: {t("pendingMine")}</p>
      ) : null}
    </section>
  );
}
