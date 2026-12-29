import { COPY, type WorldKey } from "@/features/frictionCheck/content";
import type { CheckState, Step } from "@/features/frictionCheck/model";
import f from "./friction.module.css";

/**
 * Fortschritt ohne Zahlen (29.12.2026): drei feste Abschnitte statt "Schritt x von y" - die Gesamtzahl haengt von Phase,
 * Zusatzthemen und Fokus ab und sprang deshalb. Im mittleren Abschnitt leuchtet je beantworteter Karte ein Stern; neue
 * Karten fuegen einen Stern hinzu, ohne dass etwas "mehr" oder "weniger" wird. Kein Prozent, keine Restzeit.
 */
export function sectionOf(step: Step): 0 | 1 | 2 {
  if (step === "stage" || step === "goal") return 0;
  if (step === "extra" || step.startsWith("card:")) return 1;
  return 2;
}

function Stars({ lit, now }: { lit: boolean[]; now: number }) {
  const gap = 34;
  if (lit.length === 0) {
    return <svg className={f.stars} viewBox="0 0 120 22" preserveAspectRatio="none" aria-hidden="true"><line x1="4" y1="11" x2="116" y2="11" className={f.starPath} /></svg>;
  }
  const pts = lit.map((_, i) => [8 + i * gap, i % 2 ? 6 : 16] as const);
  const width = 16 + (lit.length - 1) * gap;
  return (
    <svg className={f.stars} viewBox={`0 0 ${width} 22`} style={{ maxWidth: width }} aria-hidden="true">
      {pts.slice(1).map(([x, y], i) => (
        <line key={`l${i}`} x1={pts[i][0]} y1={pts[i][1]} x2={x} y2={y} className={lit[i] && lit[i + 1] ? f.starLink : f.starPath} />
      ))}
      {pts.map(([x, y], i) => (
        <g key={`s${i}`}>
          {lit[i] && i === now ? <circle cx={x} cy={y} r={10} className={f.starGlow} /> : null}
          <circle cx={x} cy={y} r={lit[i] ? 4.2 : 3.4} className={lit[i] ? f.starOn : f.starOff} />
        </g>
      ))}
    </svg>
  );
}

export function CheckProgress({ state, steps, step }: { state: CheckState; steps: Step[]; step: Step }) {
  const current = sectionOf(step);
  const cards = state.stage ? steps.filter((x) => x.startsWith("card:")) : [];
  const cardLit = cards.map((x) => Boolean(state.answers[x.slice(5) as WorldKey]));
  const sections = [
    { lit: [Boolean(state.stage), Boolean(state.goal)], now: step === "goal" ? 1 : 0 },
    { lit: cardLit, now: cards.indexOf(step) },
    { lit: [current === 2], now: 0 },
  ];
  return (
    <div className={f.journey}>
      <p className={f.srOnly}>{COPY.nav.section(current + 1, COPY.nav.sections[current])}</p>
      <ol className={f.journeyList} aria-hidden="true">
        {COPY.nav.sections.map((label, i) => (
          <li key={label} className={f.journeyPart} data-state={i < current ? "done" : i === current ? "now" : "later"}>
            <Stars lit={sections[i].lit} now={i === current ? sections[i].now : -1} />
            <span className={f.journeyBar} />
            <span className={f.journeyLabel}>{i < current ? "✓ " : ""}{label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
