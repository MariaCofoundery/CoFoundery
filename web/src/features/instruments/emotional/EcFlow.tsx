"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { decideEmotionalCompetenceStrain, saveEmotionalCompetence, startEmotionalCompetence } from "@/features/instruments/emotional/actions";
import { ecInputFromStored, type EcAnswerInput, type EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_REPORT_HREF } from "@/features/instruments/emotional/current";
import type { EcRun, EcState } from "@/features/instruments/emotional/data";
import { EC_ITEMS, EC_MANIFEST, EC_STRAIN_FIRST, isStrainItem, type EcItem, type EcLocale, type EcScenarioOption } from "@/features/instruments/emotional/registry";

/**
 * Ablauf „Emotionale Kompetenzen“ (seit 02.12.2026): 51 Fragen in fester Reihenfolge aus dem Manifest.
 *
 * Szenarien: zwei Wahlen, „am ehesten“ und „am wenigsten“, nie dieselbe. Vor Block 8 (Belastung und Erholung) steht ein
 * eigener Schritt mit ausdruecklicher Einwilligung; ohne Haken geht es mit „Überspringen“ weiter, und Block 8 kommt
 * nicht. Die Datenbank prueft Reihenfolge, Antwortformen und Einwilligung noch einmal. Kein Fortschritt in Prozent.
 */
const button = "inline-flex min-h-12 items-center justify-center rounded-full bg-violet-800 px-6 py-3 font-semibold text-white transition hover:bg-violet-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:opacity-50";
const secondary = "inline-flex min-h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:opacity-50";
const card = "rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.05)] sm:p-9";
const choice = "flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 has-[:checked]:border-violet-700 has-[:checked]:bg-violet-50 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-violet-100";

type Answers = Record<string, EcAnswerInput>;
function answersOf(run: EcRun | null): Answers {
  const all: EcStoredAnswer[] = [...(run?.answers ?? []), ...(run?.strain_answers ?? [])];
  return Object.fromEntries(all.flatMap(a => { const input = ecInputFromStored(a); return input ? [[a.item_key, input]] : []; }));
}
const skipped = (item: EcItem, run: EcRun | null) => isStrainItem(item) && run?.strain_decision === "declined";
function firstOpen(run: EcRun | null, answers: Answers) {
  const index = EC_ITEMS.findIndex(item => !skipped(item, run) && !answers[item.key]);
  return index === -1 ? EC_ITEMS.length - 1 : index;
}
function nextPosition(from: number, run: EcRun | null) {
  let index = from + 1;
  while (index < EC_ITEMS.length && skipped(EC_ITEMS[index], run)) index += 1;
  return Math.min(index, EC_ITEMS.length - 1);
}
function previousPosition(from: number, run: EcRun | null) {
  let index = from - 1;
  while (index > 0 && skipped(EC_ITEMS[index], run)) index -= 1;
  return Math.max(index, 0);
}

export function EcFlow({ initialState }: { initialState: EcState }) {
  const t = useTranslations("emotional.flow");
  const locale: EcLocale = useLocale() === "en" ? "en" : "de";
  const [run, setRun] = useState<EcRun | null>(initialState.current);
  const [answers, setAnswers] = useState<Answers>(() => answersOf(initialState.current));
  const [position, setPosition] = useState(() => firstOpen(initialState.current, answersOf(initialState.current)));
  const [started, setStarted] = useState(false);
  const [confirmRetake, setConfirmRetake] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const fail = () => setError(t("error"));
  function act(action: () => Promise<void>) {
    setError("");
    startTransition(async () => { try { await action(); } catch { fail(); } });
  }
  function adopt(state: EcState) {
    const next = answersOf(state.current);
    setRun(state.current); setAnswers(next); setPosition(firstOpen(state.current, next));
  }

  const done = Boolean(run?.submitted_at);
  const fresh = !run || (!started && !done && Object.keys(answers).length === 0);
  const errorBox = error ? <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-red-900">{error}</p> : null;

  if (fresh) return <section className="mt-8">
    {errorBox}
    <div className={`space-y-5 ${card}`}>
      <h2 className="text-2xl font-semibold tracking-[-0.01em]">{t("introTitle")}</h2>
      <p className="leading-7 text-slate-700">{t("introText")}</p>
      <p className="rounded-2xl bg-violet-50/60 p-4 font-medium leading-7 text-slate-900" data-ec-instruction>{t("introScenarios")}</p>
      <p className="leading-7 text-slate-700">{t("introPrivate")}</p>
      <p className="leading-7 text-slate-700">{t("introSaved")}</p>
      <p className="font-semibold text-slate-900">{t("introCount")}</p>
      <button className={button} disabled={pending} onClick={() => act(async () => {
        const result = await startEmotionalCompetence();
        if (!result.ok) return fail();
        adopt(result.state); setStarted(true);
      })}>{t("start")}</button>
    </div>
  </section>;

  const current = run!;
  if (done && !confirmRetake) return <section className="mt-8">
    {errorBox}
    <div className={card} data-ec-done>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">{t("doneEyebrow")}</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-[-0.02em]">{t("doneTitle")}</h2>
      <p className="mt-4 max-w-2xl leading-7 text-slate-700">{t("doneText")}</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href={EC_REPORT_HREF} className={button}>{t("viewReport")}</Link>
        <Link href="/me/profile" className={secondary}>{t("toProfile")}</Link>
      </div>
    </div>
    <button className="mt-8 min-h-11 text-sm text-slate-600 underline" onClick={() => setConfirmRetake(true)}>{t("retake")}</button>
  </section>;

  if (done && confirmRetake) return <section className="mt-8">
    {errorBox}
    <div className={card}>
      <p className="leading-7 text-slate-700">{t("retakeConfirm")}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button className={button} disabled={pending} onClick={() => act(async () => {
          const result = await startEmotionalCompetence(true);
          if (!result.ok) return fail();
          adopt(result.state); setConfirmRetake(false); setStarted(true);
        })}>{t("retakeStart")}</button>
        <button className={secondary} onClick={() => setConfirmRetake(false)}>{t("cancel")}</button>
      </div>
    </div>
  </section>;

  // Vor Block 8: die Einwilligung, bevor die erste Frage dazu erscheint.
  if (position === EC_STRAIN_FIRST && current.strain_decision === null) return <section className="mt-8">
    {errorBox}
    <StrainConsent pending={pending} onDecide={consent => act(async () => {
      const result = await decideEmotionalCompetenceStrain(current.run_id, consent);
      if (!result.ok) return fail();
      adopt(result.state);
    })} />
  </section>;

  const item = EC_ITEMS[position];
  const total = EC_ITEMS.filter(i => !skipped(i, current)).length;
  const shown = EC_ITEMS.slice(0, position + 1).filter(i => !skipped(i, current)).length;
  const isLast = EC_ITEMS.slice(position + 1).every(i => skipped(i, current));
  return <section className="mt-8">
    {errorBox}
    <p className="mb-3 text-sm font-medium text-slate-600" aria-label={t("progressLabel")}>{t("progress", { current: shown, total })}</p>
    <EcQuestion key={item.key} item={item} locale={locale} initial={answers[item.key] ?? null} pending={pending} last={isLast}
      canGoBack={position > 0} onBack={() => setPosition(previousPosition(position, current))}
      onSave={input => act(async () => {
        const result = await saveEmotionalCompetence(current.run_id, item.key, input);
        if (!result.ok) return fail();
        const next = { ...answers, [item.key]: input };
        setAnswers(next);
        if (result.submitted_at) { setRun({ ...current, submitted_at: result.submitted_at }); return; }
        setPosition(nextPosition(position, current));
      })} />
    <p className="mt-6 text-center text-sm text-slate-600">{t("later")} <Link href="/me/profile" className="font-medium text-slate-900 underline">{t("laterLink")}</Link></p>
  </section>;
}

function StrainConsent({ pending, onDecide }: { pending: boolean; onDecide: (consent: boolean) => void }) {
  const t = useTranslations("emotional.flow");
  const [checked, setChecked] = useState(false);
  return <div className={`space-y-4 ${card}`} data-ec-strain-consent>
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">{t("strainEyebrow")}</p>
    <h2 className="text-2xl font-semibold tracking-[-0.01em]">{t("strainTitle")}</h2>
    <p className="leading-7 text-slate-700">{t("strainText")}</p>
    <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950" data-ec-strain-test>{t("strainTest")}</p>
    <p className="leading-7 text-slate-700">{t("strainPrivate")}</p>
    <p className="leading-7 text-slate-700">{t("strainHelp")}</p>
    {/* Ausdrueckliche Einwilligung: eigener Haken, nichts vorbelegt. */}
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 leading-6 text-slate-900">
      <input type="checkbox" className="mt-1 h-4 w-4 flex-none" checked={checked} onChange={event => setChecked(event.target.checked)} />
      <span>{t("strainConsent")}</span>
    </label>
    <div className="flex flex-wrap gap-3">
      <button className={button} disabled={pending || !checked} onClick={() => onDecide(true)}>{t("strainYes")}</button>
      <button className={secondary} disabled={pending} onClick={() => onDecide(false)}>{t("strainNo")}</button>
    </div>
  </div>;
}

function EcQuestion({ item, locale, initial, pending, last, canGoBack, onBack, onSave }: {
  item: EcItem; locale: EcLocale; initial: EcAnswerInput | null; pending: boolean; last: boolean;
  canGoBack: boolean; onBack: () => void; onSave: (input: EcAnswerInput) => void;
}) {
  const t = useTranslations("emotional.flow");
  const [value, setValue] = useState<EcAnswerInput | null>(initial);
  const ml = value?.kind === "most_least" ? value : null;
  const [most, setMost] = useState<string | null>(ml?.most ?? null);
  const [least, setLeast] = useState<string | null>(ml?.least ?? null);
  const name = `ec-${item.key}`;

  let body: React.ReactNode;
  let answer: EcAnswerInput | null = value;
  if (item.format === "most_least") {
    const options = item.options as EcScenarioOption[];
    answer = most && least && most !== least ? { kind: "most_least", most: most as EcScenarioOption["id"], least: least as EcScenarioOption["id"] } : null;
    body = <div className="space-y-3">
      {options.map(option => <div key={option.id} className="rounded-2xl border border-slate-200 bg-white p-4" data-ec-option={option.id}>
        <p className="leading-7 text-slate-900">{option[locale]}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className={`${choice} py-2 text-sm`}>
            <input type="radio" name={`${name}-most`} value={option.id} checked={most === option.id} onChange={() => { setMost(option.id); if (least === option.id) setLeast(null); }} className="h-4 w-4" />
            {t("pickMost")}
          </label>
          <label className={`${choice} py-2 text-sm`}>
            <input type="radio" name={`${name}-least`} value={option.id} checked={least === option.id} onChange={() => { setLeast(option.id); if (most === option.id) setMost(null); }} className="h-4 w-4" />
            {t("pickLeast")}
          </label>
        </div>
      </div>)}
      <p className="text-sm leading-6 text-slate-600">{t("differentHint")}</p>
    </div>;
  } else if (item.format === "care4") {
    body = <div className="grid gap-2">
      {EC_MANIFEST.formats.care4.options.map(option => <label key={option.id} className={choice}>
        <input type="radio" name={name} checked={value?.kind === "choice" && value.option === option.id} onChange={() => setValue({ kind: "choice", option: option.id })} className="h-4 w-4" />
        {option[locale]}
      </label>)}
    </div>;
  } else {
    const scale = item.format === "agreement6" ? EC_MANIFEST.formats.agreement6 : item.format === "frequency5" ? EC_MANIFEST.formats.frequency5 : EC_MANIFEST.formats.recent5;
    body = <div className="grid gap-2">
      {scale.options.map(option => <label key={option.value} className={choice}>
        <input type="radio" name={name} checked={value?.kind === "scale" && value.value === option.value} onChange={() => setValue({ kind: "scale", value: option.value })} className="h-4 w-4" />
        {option[locale]}
      </label>)}
      {item.format === "frequency5" && item.did_not_occur && <label className={`${choice} border-dashed`}>
        <input type="radio" name={name} checked={value?.kind === "did_not_occur"} onChange={() => setValue({ kind: "did_not_occur" })} className="h-4 w-4" />
        {EC_MANIFEST.formats.frequency5.did_not_occur[locale]}
      </label>}
    </div>;
  }

  return <form className={card} data-ec-question={item.key} onSubmit={event => { event.preventDefault(); if (answer) onSave(answer); }}>
    <fieldset>
      <legend className="text-xl font-semibold leading-8 tracking-[-0.01em] text-slate-950">{item.prompt[locale]}</legend>
      {item.format === "most_least" && <p className="mt-2 text-sm text-slate-600">{EC_MANIFEST.formats.most_least.most[locale]} {EC_MANIFEST.formats.most_least.least[locale]}</p>}
      <div className="mt-6">{body}</div>
    </fieldset>
    <div className="mt-7 flex flex-wrap items-center gap-3">
      {canGoBack && <button type="button" className={secondary} onClick={onBack} disabled={pending}>{t("back")}</button>}
      <button className={button} disabled={pending || !answer}>{pending ? t("saving") : last ? t("finish") : t("next")}</button>
    </div>
  </form>;
}
