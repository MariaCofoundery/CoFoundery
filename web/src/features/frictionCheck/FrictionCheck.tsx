"use client";

import Image from "next/image";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { CARD_ECHO, COPY, GOALS, NEEDS, SAFETY_BANNER, SKIP_OPTION, STAGES, UNKNOWN_OPTION, WORLDS, type AnswerState, type WorldKey } from "@/features/frictionCheck/content";
import { FOUNDER_QUOTE, PLAN_RESEARCH } from "@/features/frictionCheck/insights";
import { Constellation, type Star } from "@/features/frictionCheck/Constellation";
import { CheckProgress } from "@/features/frictionCheck/CheckProgress";
import { WorldMotif } from "@/components/site/WorldMotif";
import { countFrictionEventAction, keepInTouchAction, submitFrictionStatsAction, type KeepResult } from "@/features/frictionCheck/actions";
import {
  answerState, canContinue, composeResult, effectiveAnswers, EMPTY_STATE, focusCandidates, isNeutral, nextLinks, planSentence, stageWorlds, stepsFor, withFocus, worldByKey,
  type CheckEvent, type CheckResources, type CheckState, type Step,
} from "@/features/frictionCheck/model";
import s from "@/components/site/site.module.css";
import f from "./friction.module.css";

/**
 * Founder Friction Check im Browser. Der ganze Zustand lebt NUR hier im Speicher: kein localStorage, kein sessionStorage,
 * keine Cookies, keine Antworten in der Adresse. Neu laden oder Fenster schliessen loescht alles.
 * Nach draussen gehen nur: anonyme Zaehler (ein fester Name), die Antworten nach ausdruecklichem Ja, und das Ergebnis,
 * wenn die Person es sich selbst per Mail schickt.
 */

const count = (event: CheckEvent) => { void countFrictionEventAction(event).catch(() => undefined); };

type Choice = { id: string; label: string; hint?: string };

function Choices({ name, legend, choices, quiet = [], value, onChange, shortcuts = false, columns = 1 }: {
  name: string; legend: React.ReactNode; choices: Choice[]; quiet?: Choice[]; value: string | null; onChange: (id: string) => void; shortcuts?: boolean; columns?: 1 | 2;
}) {
  // Tasten 1-n waehlen die n-te Antwort (nur Laptop sinnvoll; in Textfeldern nie).
  useEffect(() => {
    if (!shortcuts) return;
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const el = event.target as HTMLElement | null;
      if (el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["radio", "checkbox"].includes((el as HTMLInputElement).type)))) return;
      const n = Number(event.key);
      if (Number.isInteger(n) && n >= 1 && n <= choices.length) {
        event.preventDefault();
        onChange(choices[n - 1].id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcuts, choices, onChange]);

  return (
    <fieldset className={f.fieldset}>
      <legend className={f.legend}>{legend}</legend>
      <div className={f.options} data-cols={columns}>
        {choices.map((c, i) => (
          <label key={c.id} className={f.option} data-checked={value === c.id ? "" : undefined}>
            <input type="radio" name={name} value={c.id} checked={value === c.id} onChange={() => onChange(c.id)} className={f.radio} />
            <span className={f.mark} aria-hidden="true">{value === c.id ? "✓" : shortcuts ? <span className={f.key}>{i + 1}</span> : null}</span>
            <span className={f.optionText}>
              {c.label}
              {c.hint ? <small className={f.optionHint}>{c.hint}</small> : null}
            </span>
          </label>
        ))}
      </div>
      {quiet.length ? (
        <div className={f.quietRow}>
          {quiet.map((c) => (
            <label key={c.id} className={f.quiet} data-checked={value === c.id ? "" : undefined}>
              <input type="radio" name={name} value={c.id} checked={value === c.id} onChange={() => onChange(c.id)} className={f.radio} />
              {value === c.id ? <span aria-hidden="true">✓ </span> : null}{c.label}
            </label>
          ))}
        </div>
      ) : null}
    </fieldset>
  );
}

const KEEP_INITIAL: KeepResult = { status: "idle", result: false, newsletter: false };

export function FrictionCheck({ resources, preview }: { resources: CheckResources; preview: boolean }) {
  const [started, setStarted] = useState(false);
  const [state, setState] = useState<CheckState>(EMPTY_STATE);
  const [step, setStep] = useState<Step>("stage");
  const [extraPick, setExtraPick] = useState<WorldKey[]>([]);
  const [plan, setPlan] = useState<{ key: string; wenn: string; dann: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [stats, setStats] = useState<"open" | "yes" | "no">("open");
  // Beides startet leer: Nichts wird verschickt, was nicht ausdruecklich angehakt ist (29.12.2026).
  const [wantResult, setWantResult] = useState(false);
  const [wantNewsletter, setWantNewsletter] = useState(false);
  const [keep, keepAction, keepPending] = useActionState(keepInTouchAction, KEEP_INITIAL);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<string>());

  useEffect(() => { count("view"); }, []);
  // Ergebnis schon verschickt, nur der Newsletter hakte: beim zweiten Versuch nicht noch einmal schicken.
  useEffect(() => { if (keep.resultSent) setWantResult(false); }, [keep]);
  // Kopfzeile neu einfaerben, wenn der helle Fragenteil den dunklen Start ersetzt (ohne Scrollen).
  useEffect(() => { window.dispatchEvent(new Event("site:sections")); }, [started, step]);

  const steps = stepsFor(state);
  const index = Math.max(0, steps.indexOf(step));
  const result = useMemo(() => composeResult(state), [state]);
  const links = useMemo(() => nextLinks(state, resources), [state, resources]);
  const planKey = `${state.focus}:${state.q1}:${state.q2}`;
  const currentPlan = result?.plan ? (plan?.key === planKey ? plan : { key: planKey, wenn: result.plan.wenn, dann: result.plan.dann }) : null;

  function once(event: CheckEvent) {
    if (seen.current.has(event)) return;
    seen.current.add(event);
    count(event);
  }

  function go(next: Step) {
    setStep(next);
    if (next === "goal") once("goal");
    if (next.startsWith("card:")) once("cards");
    if (next === "focus") once("focus");
    if (next === "need") once("need");
    if (next === "q1") once("deep");
    if (next === "result") once(isNeutral(state) ? "result_neutral" : "result");
    requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      headingRef.current?.focus({ preventScroll: true });
    });
  }

  function next() {
    if (!canContinue(state, step)) return;
    const list = stepsFor(state);
    const at = list.indexOf(step);
    if (at >= 0 && at < list.length - 1) go(list[at + 1]);
  }

  function back() {
    const list = stepsFor(state);
    const at = list.indexOf(step);
    if (at > 0) go(list[at - 1]);
  }

  function restart() {
    count("restart");
    setState(EMPTY_STATE);
    setExtraPick([]);
    setPlan(null);
    setStats("open");
    setConfirmReset(false);
    seen.current.clear();
    setStep("stage");
  }

  function chooseFocus(focus: WorldKey | "neutral") {
    setState((current) => withFocus(current, focus));
  }

  function addExtras() {
    const { optional } = stageWorlds(state.stage);
    const picked = extraPick.filter((k) => optional.includes(k));
    const updated = { ...state, extra: picked };
    setState(updated);
    if (picked.length > 0) count("extra_added");
    const list = stepsFor(updated);
    go(list[list.indexOf("extra") + 1]);
  }

  function answerStats(yes: boolean) {
    setStats(yes ? "yes" : "no");
    count(yes ? "stats_yes" : "stats_no");
    if (yes) void submitFrictionStatsAction(JSON.stringify(state)).catch(() => undefined);
  }

  // ---------------------------------------------------------------------------
  // Einstieg
  // ---------------------------------------------------------------------------
  if (!started) {
    return (
      <>
        <section className={`${s.hero} ${s.heroSub}`} data-stage aria-labelledby="ffc-title">
          <div className={s.wrap}>
            <p className={s.crumb}><i />{COPY.landing.kicker}{preview ? <span className={f.previewTag}>{COPY.landing.preview}</span> : null}</p>
            <h1 id="ffc-title" className={s.h1}>
              <span className={s.line}><span>{COPY.landing.headline[0]}</span></span>
              <span className={s.line}><span><em className={`${s.serif} ${s.glowText}`}>{COPY.landing.headline[1]}</em></span></span>
            </h1>
            <div className={s.heroRow}>
              <div className={f.heroLead}>
                {COPY.landing.lead.map((text) => <p key={text}>{text}</p>)}
              </div>
              <div className={s.cta}>
                <div className={s.ctaBtns}>
                  <button type="button" className={`${s.btn} ${s.btnLight}`} onClick={() => { setStarted(true); count("start"); requestAnimationFrame(() => headingRef.current?.focus()); }}>
                    {COPY.landing.start} <span className={s.arr}>→</span>
                  </button>
                </div>
                <span className={s.trust}>{COPY.landing.meta}</span>
              </div>
            </div>
            <div className={f.heroFine}>
              <p>{COPY.landing.disclaimer}</p>
              <p>{COPY.landing.privacy}</p>
            </div>
          </div>
        </section>
      </>
    );
  }

  // ---------------------------------------------------------------------------
  // Fragen
  // ---------------------------------------------------------------------------
  const continueOk = canContinue(state, step);
  let body: React.ReactNode = null;
  let heading = "";
  let echo: string | null = null;

  if (step === "stage") {
    heading = COPY.stage.question;
    body = <Choices name="stage" legend={<span className={f.srOnly}>{heading}</span>} value={state.stage} onChange={(id) => setState((c) => ({ ...c, stage: id as CheckState["stage"] }))} choices={STAGES.map((x) => ({ id: x.id, label: x.label }))} />;
  } else if (step === "goal") {
    heading = COPY.goal.question;
    body = <Choices name="goal" legend={<span className={f.legendHint}>{COPY.goal.hint}</span>} value={state.goal} onChange={(id) => setState((c) => ({ ...c, goal: id as CheckState["goal"] }))} choices={GOALS.map((x) => ({ id: x.id, label: x.label }))} />;
  } else if (step.startsWith("card:")) {
    const world = worldByKey(step.slice(5) as WorldKey);
    heading = world.question;
    const picked = answerState(world.key, state.answers[world.key]);
    const cardIndex = steps.filter((x) => x.startsWith("card:")).indexOf(step);
    echo = picked ? CARD_ECHO[picked][Math.max(cardIndex, 0) % 2] : null;
    body = (
      <>
        <p className={f.situation}>{world.intro}</p>
        <Choices
          name={`card-${world.key}`}
          legend={<span className={f.srOnly}>{world.question}</span>}
          value={state.answers[world.key] ?? null}
          onChange={(id) => setState((c) => ({ ...c, answers: { ...c.answers, [world.key]: id } }))}
          choices={world.options.map((o) => ({ id: o.id, label: o.label }))}
          quiet={[{ id: SKIP_OPTION.id, label: SKIP_OPTION.label }, { id: UNKNOWN_OPTION.id, label: UNKNOWN_OPTION.label }]}
          shortcuts
          columns={2}
        />
      </>
    );
  } else if (step === "extra") {
    heading = COPY.extra.question;
    const { optional } = stageWorlds(state.stage);
    body = (
      <fieldset className={f.fieldset}>
        <legend className={f.legendHint}>{COPY.extra.hint}</legend>
        <div className={f.options}>
          {optional.map((key) => {
            const checked = extraPick.includes(key);
            return (
              <label key={key} className={f.option} data-checked={checked ? "" : undefined}>
                <input type="checkbox" checked={checked} onChange={() => setExtraPick((c) => (checked ? c.filter((k) => k !== key) : [...c, key]))} className={f.radio} />
                <span className={f.box} aria-hidden="true" />
                <span className={f.optionText}>{worldByKey(key).title}<small className={f.optionHint}>{worldByKey(key).intro}</small></span>
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  } else if (step === "focus") {
    heading = COPY.focus.heading;
    const candidates = focusCandidates(state);
    const others = WORLDS.filter((w) => !candidates.some((c) => c.world === w.key));
    const value = state.focus;
    body = (
      <>
        <p className={f.intro}>{candidates.length ? COPY.focus.withCandidates : COPY.focus.withoutCandidates}</p>
        {candidates.length ? (
          <Choices name="focus" legend={<span className={f.srOnly}>{heading}</span>} value={value} onChange={(id) => chooseFocus(id as WorldKey)} choices={candidates.map((c) => ({ id: c.world, label: worldByKey(c.world).title, hint: c.reason }))} />
        ) : null}
        <details className={f.others} open={!candidates.length || (value !== null && value !== "neutral" && !candidates.some((c) => c.world === value))}>
          <summary>{COPY.focus.others}</summary>
          <Choices name="focus-other" legend={<span className={f.srOnly}>{COPY.focus.others}</span>} value={value} onChange={(id) => chooseFocus(id as WorldKey)} choices={others.map((w) => ({ id: w.key, label: w.title }))} />
        </details>
        <Choices name="focus-neutral" legend={<span className={f.srOnly}>{COPY.focus.neutral}</span>} value={value} onChange={() => chooseFocus("neutral")} choices={[{ id: "neutral", label: COPY.focus.neutral }]} />
        {candidates.length > 1 ? <p className={f.note}>{COPY.focus.later}</p> : null}
      </>
    );
  } else if (step === "need") {
    heading = COPY.need.heading;
    body = <Choices name="need" legend={<span className={f.srOnly}>{heading}</span>} value={state.need} onChange={(id) => setState((c) => ({ ...c, need: id as CheckState["need"] }))} choices={NEEDS.map((n) => ({ id: n.id, label: n.label }))} />;
  } else if (step === "q1" && state.focus && state.focus !== "neutral") {
    const world = worldByKey(state.focus);
    heading = world.q1.question;
    body = <Choices name="q1" legend={<span className={f.legendHint}>{world.title}</span>} value={state.q1} onChange={(id) => setState((c) => ({ ...c, q1: id }))} choices={world.q1.options.map((o) => ({ id: o.id, label: o.label }))} />;
  } else if (step === "q2" && state.focus && state.focus !== "neutral") {
    const world = worldByKey(state.focus);
    heading = world.q2.question;
    body = (
      <>
        <Choices name="q2" legend={<span className={f.legendHint}>{world.title}</span>} value={state.q2} onChange={(id) => setState((c) => ({ ...c, q2: id }))} choices={world.q2.options.map((o) => ({ id: o.id, label: o.label }))} />
        {world.q2.note ? <p className={f.note}>{world.q2.note}</p> : null}
      </>
    );
  }

  if (step !== "result") {
    const cardWorld = step.startsWith("card:") ? (step.slice(5) as WorldKey) : null;
    return (
      <section className={`${s.lt} ${f.panel}`} data-light aria-labelledby="ffc-step">
        <div className={f.inner} ref={panelRef}>
          <p className={f.brandLine}>{COPY.title}</p>
          <CheckProgress state={state} steps={steps} step={step} />
          <div className={cardWorld ? `${s.world} ${f.card}` : f.card} data-world={cardWorld ?? undefined}>
            {cardWorld ? (
              <div className={f.cardHead}>
                <div className={f.cardMotif}><WorldMotif area={cardWorld} /></div>
                <p className={f.cardKick}><i />{worldByKey(cardWorld).title}</p>
                <h2 id="ffc-step" ref={headingRef} tabIndex={-1} className={f.question}>{heading}</h2>
              </div>
            ) : null}
            <div className={f.cardBody}>
              {cardWorld ? null : <h2 id="ffc-step" ref={headingRef} tabIndex={-1} className={f.question}>{heading}</h2>}
              <form onSubmit={(event) => { event.preventDefault(); if (step === "extra") addExtras(); else next(); }}>
                {body}
                <div className={f.navDock}>
                  {echo ? <p className={f.echo} role="status">{echo}</p> : null}
                  <div className={f.navRow}>
                    {index > 0 ? <button type="button" className={f.back} onClick={back}>← {COPY.nav.back}</button> : <span />}
                    <span className={f.navEnd}>
                      {cardWorld ? <span className={f.keysHint}>{COPY.nav.keys}</span> : null}
                      {step === "extra" ? (
                        <button type="submit" className={`${s.btn} ${s.btnDark}`}>{extraPick.length ? COPY.extra.add : COPY.extra.none} <span className={s.arr}>→</span></button>
                      ) : (
                        <button type="submit" className={`${s.btn} ${s.btnDark}`} disabled={!continueOk} aria-disabled={!continueOk}>{COPY.nav.next} <span className={s.arr}>→</span></button>
                      )}
                    </span>
                  </div>
                </div>
              </form>
            </div>
          </div>
          <p className={f.fine}>{COPY.landing.privacy}</p>
        </div>
      </section>
    );
  }

  // ---------------------------------------------------------------------------
  // Ergebnis
  // ---------------------------------------------------------------------------
  const neutral = isNeutral(state) || !result;
  const date = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const keepMessage = keep.status === "done"
    ? keep.resultFailed ? `${COPY.keep.results.newsletterSent} ${COPY.keep.results.resultFailed}`
      : keep.result && keep.newsletter ? `${COPY.keep.results.resultSent} ${COPY.keep.results.newsletterSent}` : keep.newsletter ? COPY.keep.results.newsletterSent : COPY.keep.results.resultSent
    : keep.status === "pick" ? COPY.keep.pickOne
    : keep.status === "invalid" || keep.status === "rate" || keep.status === "error"
      ? `${keep.resultSent ? `${COPY.keep.results.resultSent} ` : ""}${COPY.keep.results[keep.status]}` : null;

  const nothingPicked = !wantNewsletter && !wantResult;
  const submitLabel = wantNewsletter && wantResult ? COPY.keep.submitBoth : wantNewsletter ? COPY.keep.submitNewsletter : wantResult ? COPY.keep.submitResult : COPY.keep.submit;

  const keepBox = (
    <section className={`${f.keep} ${f.noPrint}`} aria-labelledby="ffc-keep" id="newsletter">
      <h2 id="ffc-keep" className={f.keepTitle}>{COPY.keep.heading}</h2>
      <p className={f.keepText}>{COPY.keep.body}</p>
      {keep.status === "done" ? (
        <p role="status" className={f.keepOk}>{keepMessage}</p>
      ) : (
        <form action={keepAction} className={f.keepForm}>
          <label className={f.keepField}>
            <span>{COPY.keep.email}</span>
            <input type="email" name="email" required autoComplete="email" maxLength={254} />
          </label>
          <label className={f.keepCheck}>
            <input type="checkbox" name="want_newsletter" checked={wantNewsletter} onChange={(e) => setWantNewsletter(e.target.checked)} />
            <span>{COPY.keep.wantNewsletter}</span>
          </label>
          <label className={f.keepCheck}>
            <input type="checkbox" name="want_result" checked={wantResult} onChange={(e) => setWantResult(e.target.checked)} />
            <span>{COPY.keep.wantResult}</span>
          </label>
          {wantResult ? <input type="hidden" name="state" value={JSON.stringify(state)} /> : null}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className={f.trap} aria-hidden="true" />
          <button type="submit" className={`${s.btn} ${s.btnLight}`} disabled={keepPending || nothingPicked} aria-disabled={keepPending || nothingPicked}>{submitLabel} <span className={s.arr}>→</span></button>
          {keepMessage ? <p role="alert" className={f.keepError}>{keepMessage}</p> : null}
          <p className={f.keepLegal}>{COPY.keep.legal}</p>
        </form>
      )}
    </section>
  );

  const moreLinks = (links.platform || links.article || links.workshop) && !neutral ? (
    <section className={`${f.more} ${f.noPrint}`} aria-labelledby="ffc-more">
      <h2 id="ffc-more" className={f.sectionKick}>{COPY.more.heading}</h2>
      <ul>
        {links.platform ? <li><a href={links.platform} onClick={() => count("platform_click")} className={`${s.btn} ${s.btnDark}`}>{COPY.more.platform} <span className={s.arr}>→</span></a><small>{COPY.more.platformNote}</small></li> : null}
        {links.article ? <li><a href={links.article} onClick={() => count("article_click")} className={f.moreLink}>{COPY.more.article} →</a></li> : null}
        {links.workshop ? <li><a href={links.workshop.href} onClick={() => count("workshop_click")} className={f.moreLink}>{COPY.more.workshop(links.workshop.title)} →</a></li> : null}
      </ul>
    </section>
  ) : null;

  const stars: Star[] = effectiveAnswers(state).map((a) => ({ world: a.world, title: worldByKey(a.world).title, state: a.state }));
  const detailWord: Record<AnswerState, string> = { klar: "Läuft rund", reibung: "Hakt im Ablauf", rahmen: "Rahmen bremst", unklar: "Noch offen", uebersprungen: "Übersprungen", weiss_nicht: "Weiß ich nicht" };
  const detailLine = (world: WorldKey, optionId: string, st: AnswerState) =>
    st === "uebersprungen" ? COPY.result.skippedCard : st === "weiss_nicht" ? COPY.result.unknownCard : worldByKey(world).options.find((o) => o.id === optionId)?.mapLine ?? "";

  return (
    <div className={f.printArea} ref={panelRef}>
      <section className={f.resultHero} aria-labelledby="ffc-step">
        <div className={f.resultWrap}>
          <p className={f.printHead}>MADE2FOUND · {COPY.result.printedOn(date)}</p>
          <p className={`${s.crumb} ${f.noPrint}`}><i />{COPY.title} · {date}</p>
          <div className={f.heroGrid}>
            <div className={f.heroText}>
              {neutral ? (
                <>
                  <h2 id="ffc-step" ref={headingRef} tabIndex={-1} className={f.kernHead}>{COPY.neutral.heading}</h2>
                  <p className={f.kernBody}>{COPY.neutral.body}</p>
                </>
              ) : (
                <>
                  <p className={f.heroKick}>{COPY.result.focusKicker} · {result.title}</p>
                  <h2 id="ffc-step" ref={headingRef} tabIndex={-1} className={f.kernHead}>{result.kern?.head ?? result.headline}</h2>
                  {result.kern ? <p className={f.kernBody}>{result.kern.body}</p> : null}
                  {result.goalLead ? <p className={f.heroGoal}>{result.goalLead}</p> : null}
                </>
              )}
            </div>
            <Constellation stars={stars} focus={neutral ? null : result.world} />
          </div>
        </div>
      </section>

      <section className={`${s.lt} ${f.resultBody}`} data-light>
        <div className={f.resultWrap}>
          {stars.length ? (
            <>
              <p className={f.sectionKick}>{COPY.result.detailKicker}</p>
              <h3 className={f.detailTitle}>{COPY.result.detailTitle}</h3>
              <ul className={f.details}>
                {effectiveAnswers(state).map((a) => (
                  <li key={a.world} data-state={a.state} data-focus={!neutral && a.world === result.world ? "" : undefined}>
                    <span className={f.detailWord}>{!neutral && a.world === result.world ? COPY.result.focusTag : detailWord[a.state]}</span>
                    <strong>{worldByKey(a.world).title}</strong>
                    <span>{detailLine(a.world, a.optionId, a.state)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {neutral ? (
            <div className={f.neutralCard}>
              <ul className={f.questions}>{COPY.neutral.questions.map((q) => <li key={q}>{q}</li>)}</ul>
            </div>
          ) : (
            <>
              {result.safety ? <p className={f.safety} role="note">{SAFETY_BANNER}</p> : null}
              <div className={f.stepGrid}>
                <article className={f.stepCard}>
                  <p className={f.sectionKick}>{COPY.result.stepHeading}</p>
                  <p className={f.stepText}>{result.main.text}</p>
                  {result.explain ? <p className={f.explain}>{result.explain}</p> : null}
                  {result.optionalExercise ? (
                    <details className={f.optional}>
                      <summary>{COPY.result.optionalToggle}</summary>
                      <p>{result.optionalExercise}</p>
                    </details>
                  ) : null}
                  {currentPlan && result.plan ? (
                    <div className={f.planCard}>
                      <p className={f.sectionKick}>{COPY.result.planHeading}</p>
                      <p className={f.planSentence}>{planSentence(currentPlan.wenn || "…", currentPlan.dann || "…")}</p>
                      <div className={`${f.planEdit} ${f.noPrint}`}>
                        <label><span>{COPY.result.wenn}</span><textarea rows={3} value={currentPlan.wenn} maxLength={300} onChange={(e) => setPlan({ ...currentPlan, wenn: e.target.value })} /></label>
                        <label><span>{COPY.result.dann}</span><textarea rows={3} value={currentPlan.dann} maxLength={300} onChange={(e) => setPlan({ ...currentPlan, dann: e.target.value })} /></label>
                        <p className={f.note}>{COPY.result.planEdit}</p>
                      </div>
                      <p className={f.planCheck}><strong>{COPY.result.planCheck}</strong> {result.plan.check}</p>
                    </div>
                  ) : null}
                </article>
                <aside className={f.aside}>
                  <div className={f.research}>
                    <p className={f.researchKick}>{COPY.result.researchHeading}</p>
                    <p>{result.research.text}</p>
                    <p className={f.researchSrc}>{result.research.source}</p>
                    {result.plan ? (
                      <>
                        <hr className={f.researchRule} />
                        <p>{PLAN_RESEARCH.text}</p>
                        <p className={f.researchSrc}>{PLAN_RESEARCH.source}</p>
                      </>
                    ) : null}
                  </div>
                  <figure className={f.quote}>
                    <Image src="/brand/maria.jpg" alt={FOUNDER_QUOTE.name} width={72} height={72} loading="eager" className={f.quoteImg} />
                    <div>
                      <blockquote className={f.quoteText}>„{FOUNDER_QUOTE.text}“</blockquote>
                      <figcaption className={f.quoteName}>{FOUNDER_QUOTE.name}, {FOUNDER_QUOTE.role}</figcaption>
                    </div>
                  </figure>
                </aside>
              </div>
              {result.pattern ? (
                <aside className={f.pattern}>
                  <p className={f.sectionKick}>{result.pattern.label}</p>
                  <p>{result.pattern.text}</p>
                </aside>
              ) : null}
            </>
          )}

          <p className={f.footer}>{COPY.result.footer}</p>

          {resources.loggedIn ? moreLinks : null}
          {keepBox}
          {!resources.loggedIn ? moreLinks : null}

          {stats === "open" ? (
            <section className={`${f.stats} ${f.noPrint}`} aria-labelledby="ffc-stats">
              <h2 id="ffc-stats" className={f.statsTitle}>{COPY.stats.heading}</h2>
              <p>{COPY.stats.body}</p>
              <div className={f.statsBtns}>
                <button type="button" className={`${s.btn} ${s.btnDark}`} onClick={() => answerStats(true)}>{COPY.stats.yes}</button>
                <button type="button" className={f.back} onClick={() => answerStats(false)}>{COPY.stats.no}</button>
              </div>
            </section>
          ) : (
            <p role="status" className={`${f.statsDone} ${f.noPrint}`}>{stats === "yes" ? COPY.stats.thanks : COPY.stats.declined}</p>
          )}

          <div className={`${f.actions} ${f.noPrint}`}>
            <button type="button" className={f.action} onClick={() => { count("print"); window.print(); }}>{COPY.result.print}</button>
            <button type="button" className={f.action} onClick={() => { count("change_topic"); go("focus"); }}>{COPY.result.changeTopic}</button>
            {confirmReset ? (
              <span className={f.confirm}>
                <span>{COPY.result.resetWarning}</span>
                <button type="button" className={f.action} onClick={restart}>{COPY.result.reset}</button>
              </span>
            ) : (
              <button type="button" className={f.action} onClick={() => setConfirmReset(true)}>{COPY.result.reset}</button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
