import { getTranslations } from "next-intl/server";
import { ProgramFlowEditor, type ProgramFlowLabels } from "@/features/advisor/ProgramFlowEditor";
import type { FlowStepSetting } from "@/features/advisor/programFlowModel";
import { PROGRAM_VIEWS, type ProgramView } from "@/features/advisor/programViews";

/** Titel aller Bereiche (dieselben wie in der Ankreuzliste und in der Zustimmung). */
export async function programViewTitles(): Promise<Record<ProgramView, string>> {
  const t = await getTranslations("advisor.teamProgram.views");
  return Object.fromEntries(PROGRAM_VIEWS.map((view) => [view, t(`items.${view}.title`)])) as Record<ProgramView, string>;
}

/**
 * Programmablauf einstellen (02.12.2026), oben im Reiter "Teams aufnehmen". Gilt fuer alle Teams der Organisation; die Zustimmungsregel
 * steht im Klartext daneben.
 */
export async function ProgramFlowSection({ orgId, flow, saved, error }: { orgId: string; flow: FlowStepSetting[]; saved: boolean; error: string | null }) {
  const t = await getTranslations("advisor.programFlow");
  const titles = await programViewTitles();
  const keys = ["requiredTitle", "optionalTitle", "offTitle", "none", "required", "optional", "up", "down", "remove", "add", "due", "dueHint", "person", "team", "needsWork", "save", "beta", "onlyOptional"] as const;
  const labels = Object.fromEntries(keys.map((key) => [key, t(key)])) as ProgramFlowLabels;
  return (
    <section id="programmablauf" aria-labelledby="program-flow-title" className="scroll-mt-24 rounded-3xl border border-[#e4e2f0] bg-[#f7f6fc] p-5 sm:p-6" data-program-flow>
      <h2 id="program-flow-title" className="text-lg font-semibold text-slate-950">{t("title")}</h2>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{t("intro")}</p>
      <p className="mt-2 max-w-3xl rounded-xl bg-white px-3 py-2 text-xs leading-5 text-slate-600" data-program-flow-consent>{t("consentNote")}</p>
      {saved ? <p role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">{t("saved")}</p> : null}
      {error ? <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">{t(`errors.${["empty", "needsWork", "forbidden", "emotionalOptional"].includes(error) ? error : "invalid"}`)}</p> : null}
      <div className="mt-4">
        <ProgramFlowEditor orgId={orgId} initial={flow} titles={titles} labels={labels} />
      </div>
    </section>
  );
}

/** In den Karten fuer Code und Teamlink: statt der Ankreuzliste der Ablauf, dem neue Teams zustimmen. */
export async function ProgramFlowSummary({ flow }: { flow: FlowStepSetting[] }) {
  const t = await getTranslations("advisor.programFlow");
  const titles = await programViewTitles();
  return (
    <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" data-program-flow-summary>
      <p className="text-xs leading-5 text-slate-600">{t("inUse")}</p>
      <ul className="flex flex-wrap gap-1.5">
        {flow.map((step) => (
          <li key={step.view} className={`rounded-full px-2.5 py-1 text-xs font-medium ${step.required ? "bg-violet-100 text-violet-900" : "bg-sky-50 text-sky-900 ring-1 ring-sky-200"}`}>
            {titles[step.view]} · {step.required ? t("required") : t("optional")}
          </li>
        ))}
      </ul>
      <a href="#programmablauf" className="w-fit text-xs font-semibold text-violet-800 underline-offset-4 hover:underline">{t("edit")}</a>
    </div>
  );
}
