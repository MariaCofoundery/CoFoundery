"use client";

import { useState } from "react";
import { saveProgramFlowAction } from "@/features/advisor/programFlowActions";
import { BETA_VIEWS, OPTIONAL_ONLY_VIEWS, PERSON_VIEWS, PROGRAM_VIEWS, type ProgramView } from "@/features/advisor/programViews";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * Programmablauf einstellen (02.12.2026): Schritte in Reihenfolge, je Schritt Pflicht oder optional, freiwillige Frist nur bei Pflicht.
 * Pfeile statt Ziehen: auch mit Tastatur und auf dem Handy zuverlaessig. Gespeichert wird die ganze Liste auf einmal; die Regeln
 * (Teamvergleich braucht Arbeitsweise, Frist nur bei Pflicht) prueft zusaetzlich die Datenbank.
 */
type Step = { view: ProgramView; required: boolean; dueOn: string };
export type ProgramFlowLabels = Record<
  "requiredTitle" | "optionalTitle" | "offTitle" | "none" | "required" | "optional" | "up" | "down" | "remove" | "add" | "due" | "dueHint" | "person" | "team" | "needsWork" | "save" | "beta" | "onlyOptional",
  string
>;

const PERSON = new Set<ProgramView>(PERSON_VIEWS);

export function ProgramFlowEditor({ orgId, initial, titles, labels, flowId = null, flowName = null, nameLabel = "" }: {
  orgId: string;
  /** Benannter Ablauf (seit 02.12.2026): welcher gespeichert wird und sein Name (aenderbar). Ohne: der Standard. */
  flowId?: string | null;
  flowName?: string | null;
  nameLabel?: string;
  initial: { view: ProgramView; required: boolean; dueOn: string | null }[];
  titles: Record<ProgramView, string>;
  labels: ProgramFlowLabels;
}) {
  const [steps, setSteps] = useState<Step[]>(() => initial.map((s) => ({ view: s.view, required: s.required, dueOn: s.dueOn ?? "" })));
  const ordered = [...steps.filter((s) => s.required), ...steps.filter((s) => !s.required)];
  const off = PROGRAM_VIEWS.filter((view) => !steps.some((s) => s.view === view));

  function move(view: ProgramView, dir: -1 | 1) {
    setSteps((current) => {
      const list = [...current.filter((s) => s.required), ...current.filter((s) => !s.required)];
      const i = list.findIndex((s) => s.view === view);
      const j = i + dir;
      if (j < 0 || j >= list.length || list[j].required !== list[i].required) return list;
      [list[i], list[j]] = [list[j], list[i]];
      return list;
    });
  }
  // Emotionale Kompetenzen bleiben immer optional (die Datenbank prueft das zusaetzlich).
  const update = (view: ProgramView, patch: Partial<Step>) =>
    setSteps((current) => current.map((s) => {
      if (s.view !== view) return s;
      const required = OPTIONAL_ONLY_VIEWS.includes(view) ? false : (patch.required ?? s.required);
      return { ...s, ...patch, required, dueOn: required ? (patch.dueOn ?? s.dueOn) : "" };
    }));
  const remove = (view: ProgramView) =>
    // Ohne Arbeitsweise kein Teamvergleich: beide gehen zusammen.
    setSteps((current) => current.filter((s) => s.view !== view && !(view === "work" && s.view === "team_compare")));
  const add = (view: ProgramView) =>
    setSteps((current) => {
      const next = [...current];
      if (view === "team_compare" && !next.some((s) => s.view === "work")) next.push({ view: "work", required: true, dueOn: "" });
      next.push({ view, required: !OPTIONAL_ONLY_VIEWS.includes(view), dueOn: "" });
      return next;
    });

  const row = (step: Step, index: number, group: Step[]) => (
    <li key={step.view} className="grid gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center" data-flow-step={step.view}>
      <span className="flex items-center gap-1">
        <span className="w-6 text-center text-sm font-bold text-violet-800">{step.required ? index + 1 : "·"}</span>
        <button type="button" onClick={() => move(step.view, -1)} disabled={index === 0} aria-label={`${labels.up}: ${titles[step.view]}`} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-30">↑</button>
        <button type="button" onClick={() => move(step.view, 1)} disabled={index === group.length - 1} aria-label={`${labels.down}: ${titles[step.view]}`} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-30">↓</button>
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-slate-900">{titles[step.view]}</span>
        <span className="block text-xs text-slate-500">
          {PERSON.has(step.view) ? labels.person : labels.team}{step.view === "team_compare" ? ` · ${labels.needsWork}` : ""}{OPTIONAL_ONLY_VIEWS.includes(step.view) ? ` · ${labels.onlyOptional}` : ""}
          {BETA_VIEWS.includes(step.view) ? <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-[1px] text-[11px] font-semibold uppercase text-amber-900">{labels.beta}</span> : null}
        </span>
        {step.required ? (
          <label className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            {labels.due}
            <input type="date" value={step.dueOn} onChange={(e) => update(step.view, { dueOn: e.target.value })} className="min-h-9 rounded-lg border border-slate-300 px-2 text-sm text-slate-900" />
          </label>
        ) : null}
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <span role="group" aria-label={titles[step.view]} className="inline-flex overflow-hidden rounded-full border border-slate-300 text-sm">
          <button type="button" aria-pressed={step.required} disabled={OPTIONAL_ONLY_VIEWS.includes(step.view)} onClick={() => update(step.view, { required: true })} className={`min-h-9 px-3 disabled:cursor-not-allowed disabled:opacity-40 ${step.required ? "bg-violet-700 font-semibold text-white" : "bg-white text-slate-700"}`}>{labels.required}</button>
          <button type="button" aria-pressed={!step.required} onClick={() => update(step.view, { required: false })} className={`min-h-9 px-3 ${!step.required ? "bg-sky-100 font-semibold text-sky-900" : "bg-white text-slate-700"}`}>{labels.optional}</button>
        </span>
        <button type="button" onClick={() => remove(step.view)} className="min-h-9 px-2 text-sm text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline">{labels.remove}</button>
      </span>
    </li>
  );
  const required = ordered.filter((s) => s.required);
  const optional = ordered.filter((s) => !s.required);

  return (
    <form action={saveProgramFlowAction} className="grid gap-4" data-program-flow-editor>
      <input type="hidden" name="orgId" value={orgId} />
      {flowId ? <input type="hidden" name="flowId" value={flowId} /> : null}
      {flowId ? (
        <label className="block max-w-md">
          <span className="block text-sm font-semibold text-slate-900">{nameLabel}</span>
          <input name="name" defaultValue={flowName ?? ""} maxLength={80} required className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm" />
        </label>
      ) : null}
      <input type="hidden" name="steps" value={JSON.stringify(ordered.map((s) => ({ view: s.view, required: s.required, dueOn: s.required && s.dueOn ? s.dueOn : null })))} />
      <div>
        <p className="text-sm font-semibold text-slate-900">{labels.requiredTitle}</p>
        {required.length > 0 ? <ol className="mt-2 grid gap-2">{required.map((s, i) => row(s, i, required))}</ol> : <p className="mt-1 text-sm text-slate-500">{labels.none}</p>}
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900">{labels.optionalTitle}</p>
        {optional.length > 0 ? <ul className="mt-2 grid gap-2">{optional.map((s, i) => row(s, i, optional))}</ul> : <p className="mt-1 text-sm text-slate-500">{labels.none}</p>}
      </div>
      {off.length > 0 ? (
        <div>
          <p className="text-sm font-semibold text-slate-900">{labels.offTitle}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {off.map((view) => (
              <li key={view}>
                <button type="button" onClick={() => add(view)} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white px-3 text-sm text-slate-700 hover:border-violet-400">
                  <span aria-hidden="true">＋</span> {titles[view]} <span className="sr-only">{labels.add}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-xs leading-5 text-slate-500">{labels.dueHint}</p>
      <SubmitButton label={labels.save} pendingLabel="…" className="brand-cta inline-flex min-h-11 w-fit items-center rounded-xl px-5 text-sm font-semibold" />
    </form>
  );
}
