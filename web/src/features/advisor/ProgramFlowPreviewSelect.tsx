"use client";

import { useState } from "react";

export type FlowPreview = {
  flowId: string;
  label: string;
  steps: { view: string; title: string; required: boolean; due: string | null; beta: boolean }[];
};

/**
 * Auswahl des Ablaufs beim Erzeugen eines Codes oder Teamlinks mit Vorschau (02.12.2026): Wer einen Ablauf waehlt, sieht gleich darunter,
 * welche Schritte darin Pflicht und welche optional sind, mit Frist. Nur Anzeige - gespeichert wird allein `flowId`.
 */
export function ProgramFlowPreviewSelect({
  flows,
  initialId,
  idPrefix,
  editHref,
  labels,
}: {
  flows: FlowPreview[];
  initialId: string;
  idPrefix: string;
  /** Wo der Ablauf bearbeitet wird (Einstellungen, Reiter Programmablauf). */
  editHref: string;
  labels: { choose: string; hint: string; edit: string; title: string; required: string; optional: string; none: string; beta: string };
}) {
  const [selected, setSelected] = useState(initialId);
  const flow = flows.find((f) => f.flowId === selected) ?? flows[0];
  const required = flow?.steps.filter((s) => s.required) ?? [];
  const optional = flow?.steps.filter((s) => !s.required) ?? [];
  const list = (title: string, steps: FlowPreview["steps"]) =>
    steps.length === 0 ? null : (
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{title}</p>
        <ul className="mt-1 grid gap-1 text-sm text-slate-800">
          {steps.map((step) => (
            <li key={step.view} className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-emerald-700">✓</span>
              <span>{step.title}</span>
              {step.beta ? <span className="rounded-full bg-amber-100 px-1.5 py-[1px] text-[11px] font-semibold uppercase text-amber-900">{labels.beta}</span> : null}
              {step.due ? <span className="text-xs text-slate-500">{step.due}</span> : null}
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" data-program-flow-chooser>
      <label htmlFor={`${idPrefix}-flow`} className="grid gap-1">
        <span className="text-sm font-semibold text-slate-900">{labels.choose}</span>
        <select id={`${idPrefix}-flow`} name="flowId" value={selected} onChange={(event) => setSelected(event.target.value)} className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm">
          {flows.map((f) => <option key={f.flowId} value={f.flowId}>{f.label}</option>)}
        </select>
      </label>
      <div className="grid gap-2 rounded-lg bg-white px-3 py-2" data-program-flow-preview aria-live="polite">
        <p className="text-xs text-slate-500">{labels.title}</p>
        {flow && flow.steps.length > 0 ? (
          <>
            {list(labels.required, required)}
            {list(labels.optional, optional)}
          </>
        ) : (
          <p className="text-sm text-slate-600">{labels.none}</p>
        )}
      </div>
      <span className="text-xs leading-5 text-slate-500">{labels.hint} <a href={editHref} className="font-semibold text-violet-800 underline-offset-4 hover:underline">{labels.edit}</a></span>
    </div>
  );
}
