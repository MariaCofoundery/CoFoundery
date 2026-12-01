import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { deleteEmotionalCompetenceAction, withdrawEmotionalCompetenceStrainAction } from "@/features/instruments/emotional/actions";
import { EC_FLOW_HREF } from "@/features/instruments/emotional/current";
import type { EcState } from "@/features/instruments/emotional/data";
import type { EcLocale } from "@/features/instruments/emotional/registry";
import { buildEcReport, type EcAreaReport, type EcStatementLine } from "@/features/reporting/emotional/model";

/**
 * Ergebnis „Emotionale Kompetenzen“ fuer die Person selbst. Beschreibt, urteilt nicht: keine Zahl, keine Stufe, keine
 * Ampel. Block 8 steht nur hier und laesst sich hier loeschen; der ganze Durchgang ebenso.
 */
const card = "rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.05)] sm:p-8";
const button = "inline-flex min-h-12 items-center justify-center rounded-full bg-violet-800 px-6 py-3 font-semibold text-white transition hover:bg-violet-900";

export async function EcReportView({ state, locale }: { state: EcState; locale: EcLocale }) {
  const t = await getTranslations("emotional.report");
  const result = state.submitted;
  const header = <header>
    <p className="text-sm"><Link href="/me/profile" className="underline">{t("back")}</Link></p>
    <h1 className="mt-4 text-3xl font-semibold tracking-[-0.02em]">{t("title")}</h1>
    <p className="mt-3 max-w-2xl leading-7 text-slate-700">{t("lead")}</p>
  </header>;

  if (!result) {
    const started = Boolean(state.current && !state.current.submitted_at && state.current.answers.length > 0);
    return <main className="mx-auto max-w-3xl px-5 py-8 text-slate-900 sm:px-8 sm:py-12">
      {header}
      <div className={`mt-8 ${card}`} data-ec-report-empty>
        <p className="leading-7 text-slate-700">{started ? t("inProgress") : t("empty")}</p>
        <Link href={EC_FLOW_HREF} className={`${button} mt-5`}>{started ? t("inProgressCta") : t("emptyCta")}</Link>
      </div>
    </main>;
  }

  const report = buildEcReport(result.answers, result.strain_decision === "consented" ? result.strain_answers : null, locale);
  const retakeRunning = Boolean(state.current && state.current.run_id !== result.run_id && !state.current.submitted_at);
  return <main className="mx-auto max-w-3xl px-5 py-8 text-slate-900 sm:px-8 sm:py-12" data-ec-report>
    {header}
    <p className="mt-5 rounded-2xl bg-violet-50/70 p-4 text-sm leading-6 text-slate-800" data-ec-report-notice>{t("notice")}</p>
    {retakeRunning && <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">{t("retakeRunning")} <Link href={EC_FLOW_HREF} className="underline">{t("inProgressCta")}</Link></p>}

    <div className="mt-8 grid gap-5">
      {report.areas.map(area => <AreaCard key={area.area} area={area} t={t} />)}
    </div>

    {report.strain
      ? <section className={`mt-5 ${card}`} data-ec-strain>
          <h2 className="text-xl font-semibold">{t("strainTitle")}</h2>
          <p className="mt-1 text-sm text-slate-600">{t("strainNote")}</p>
          <Statements lines={report.strain} />
          <form action={withdrawEmotionalCompetenceStrainAction} className="mt-5">
            <input type="hidden" name="runId" value={result.run_id} />
            <button className="min-h-11 text-sm font-medium text-slate-700 underline">{t("strainWithdraw")}</button>
          </form>
        </section>
      : result.strain_decision === "declined" && <p className="mt-5 text-sm text-slate-600">{t("strainDeclined")}</p>}

    <p className="mt-8 text-sm leading-6 text-slate-600">{t("private")}</p>
    <div className="mt-6 flex flex-wrap items-start gap-x-6 gap-y-3 text-sm">
      {!retakeRunning && <Link href={EC_FLOW_HREF} className="min-h-11 font-medium text-slate-800 underline">{t("retake")}</Link>}
      <details className="min-w-0">
        <summary className="min-h-11 cursor-pointer font-medium text-slate-700 underline">{t("delete")}</summary>
        <form action={deleteEmotionalCompetenceAction} className="mt-3 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="leading-6 text-slate-700">{t("deleteConfirm")}</p>
          <input type="hidden" name="runId" value={result.run_id} />
          <button className="mt-3 min-h-11 rounded-full border border-slate-300 px-5 font-semibold text-slate-900">{t("deleteYes")}</button>
        </form>
      </details>
    </div>
  </main>;
}

type T = Awaited<ReturnType<typeof getTranslations<"emotional.report">>>;

function AreaCard({ area, t }: { area: EcAreaReport; t: T }) {
  const reappraisal = area.statements.filter(line => line.facet === "reappraisal");
  const suppression = area.statements.filter(line => line.facet === "suppression");
  return <section className={card} data-ec-area={area.area}>
    <h2 className="text-xl font-semibold">{area.title}</h2>
    {!area.enough ? <p className="mt-3 leading-7 text-slate-600">{t("notEnough")}</p> : <>
      {(area.most.length > 0 || area.least.length > 0) && <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {area.most.length > 0 && <TagList title={t("most")} tags={area.most} />}
        {area.least.length > 0 && <TagList title={t("least")} tags={area.least} />}
      </div>}
      {area.area === "REG" ? <>
        {reappraisal.length > 0 && <><h3 className="mt-5 text-sm font-semibold text-slate-900">{t("regReappraisal")}</h3><Statements lines={reappraisal} /></>}
        {suppression.length > 0 && <><h3 className="mt-5 text-sm font-semibold text-slate-900">{t("regSuppression")}</h3><Statements lines={suppression} />
          <p className="mt-3 text-sm leading-6 text-slate-600">{t("regNote")}</p></>}
      </> : area.statements.length > 0 && <><h3 className="mt-5 text-sm font-semibold text-slate-900">{t("yourAnswers")}</h3><Statements lines={area.statements} /></>}
      {area.area === "VER" && <p className="mt-3 text-sm leading-6 text-slate-600">{t("verNote")}</p>}
    </>}
  </section>;
}

function TagList({ title, tags }: { title: string; tags: string[] }) {
  return <div className="rounded-2xl bg-slate-50 p-4">
    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{title}</p>
    <ul className="mt-2 space-y-1">{tags.map(tag => <li key={tag} className="leading-7 text-slate-900">{tag}</li>)}</ul>
  </div>;
}

function Statements({ lines }: { lines: EcStatementLine[] }) {
  return <ul className="mt-2 divide-y divide-slate-100">
    {lines.map(line => <li key={line.key} className="py-3">
      <p className="leading-7 text-slate-800">{line.text}</p>
      <p className="text-sm font-medium text-violet-800">{line.answer}</p>
    </li>)}
  </ul>;
}
