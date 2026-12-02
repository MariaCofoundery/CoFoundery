import { getTranslations } from "next-intl/server";
import { nudgeProgramTeamAction } from "@/features/advisor/programFlowActions";
import type { FlowStatus } from "@/features/advisor/programFlowData";
import { programViewTitles } from "@/features/advisor/ProgramFlowSection";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * Pflichtschritte eines Teams fuer die Programmleitung (Programmablauf, 02.12.2026): je Schritt erledigt, offen oder "Frist vorbei" in
 * Worten. Keine Ampel, keine Zahl je Person, keine Rangfolge. "Team erinnern" hoechstens einmal pro Woche (die Datenbank prueft das).
 */
export async function ProgramFlowStatus({ programId, status, locale, back }: { programId: string; status: FlowStatus; locale: string; back: string }) {
  const t = await getTranslations("advisor.programFlow.status");
  const titles = await programViewTitles();
  const required = status.steps.filter((step) => step.required);
  if (!status.active || required.length === 0) return null;
  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
  const anyOpen = required.some((step) => step.open > 0);
  return (
    <div className="grid gap-2 border-t border-slate-100 pt-3 sm:col-span-3" data-program-flow-status>
      <p className="text-xs font-semibold text-slate-500">{t("title")}</p>
      <ul className="flex flex-wrap gap-1.5">
        {required.map((step) => {
          const done = step.open === 0;
          const text = done ? `✓ ${t("done", { step: titles[step.view] })}`
            : step.due === "past" ? t("past", { step: titles[step.view] })
            : step.dueOn ? t("openDue", { step: titles[step.view], date: fmt(step.dueOn) })
            : t("open", { step: titles[step.view] });
          return (
            <li key={step.view} data-state={done ? "done" : step.due === "past" ? "past" : "open"} className={`rounded-full px-2.5 py-1 text-[13px] font-medium ${done ? "bg-[#e3f3ef] text-[#0b5f57]" : step.due === "past" ? "bg-[#fdf0e1] text-[#8a4300]" : "bg-[#f1f0f7] text-[#4a4d68]"}`}>
              {text}
            </li>
          );
        })}
      </ul>
      {anyOpen ? (
        <form action={nudgeProgramTeamAction} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="programId" value={programId} />
          <input type="hidden" name="back" value={back} />
          {status.nudgeAllowed ? (
            <SubmitButton label={t("nudge")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50" />
          ) : null}
          <span className="text-xs text-slate-500">{status.lastNudge ? t("lastNudge", { date: fmt(status.lastNudge) }) : t("nudgeHint")}</span>
        </form>
      ) : null}
    </div>
  );
}
