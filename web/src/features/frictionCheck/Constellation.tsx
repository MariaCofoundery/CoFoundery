import type { AnswerState, WorldKey } from "@/features/frictionCheck/content";
import f from "./friction.module.css";

/**
 * Das persoenliche Sternbild: jeder beantwortete Bereich ein Stern. Farbe UND Form zeigen den Zustand (auch ohne Farbsehen
 * lesbar), der Fokus leuchtet. Keine Groesse nach "Schwere", keine Rangfolge, keine Zahl - nur, was die Person beschrieben hat.
 * Farben fuer den Nachthimmel: hellere Stufen derselben Markentoene wie in palette.ts.
 */
export type Star = { world: WorldKey; title: string; state: AnswerState };

const POS: Record<WorldKey, [number, number]> = {
  identity: [90, 110], courage: [240, 56], action: [320, 214], cofounder: [462, 112],
  team: [460, 296], decision: [330, 388], resilience: [176, 360], leadership: [104, 262],
};

const INK = { klar: "#33c9cf", reibung: "#a78bfa", rahmen: "#f0b453", unklar: "#6ea8ff", muted: "#8b86c4" } as const;
const WORD: Record<AnswerState, string> = {
  klar: "läuft rund", reibung: "hakt im Ablauf", rahmen: "Rahmen bremst", unklar: "noch offen", uebersprungen: "übersprungen", weiss_nicht: "weiß ich nicht",
};
const WORD_INK: Record<AnswerState, string> = {
  klar: "#8fe3e7", reibung: "#c9b8ff", rahmen: "#f6cf8a", unklar: "#a9c8ff", uebersprungen: "#9b97c9", weiss_nicht: "#9b97c9",
};

const quiet = (s: AnswerState) => s === "uebersprungen" || s === "weiss_nicht";

function Glyph({ x, y, state, focus }: { x: number; y: number; state: AnswerState; focus: boolean }) {
  const r = focus ? 15 : 10;
  const ring = focus ? { stroke: "#ffffff", strokeWidth: 2.5 } : {};
  if (state === "klar") return <circle cx={x} cy={y} r={r} fill={INK.klar} {...ring} />;
  if (state === "reibung") {
    const w = r * 0.62;
    return (
      <g>
        <circle cx={x} cy={y} r={r} fill={INK.reibung} {...ring} />
        <path d={`M${x - w} ${y} q${w / 2} ${-r * 0.4} ${w} 0 t${w} 0`} stroke="#1b1450" strokeWidth={focus ? 2.4 : 2} fill="none" />
      </g>
    );
  }
  if (state === "rahmen") return <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx={3} fill={INK.rahmen} {...ring} />;
  if (state === "unklar") return <circle cx={x} cy={y} r={r - 1.5} fill="none" stroke={INK.unklar} strokeWidth={3} />;
  return <circle cx={x} cy={y} r={7} fill="none" stroke={INK.muted} strokeWidth={1.6} strokeDasharray="2 3" />;
}

export function Constellation({ stars, focus }: { stars: Star[]; focus: WorldKey | null }) {
  if (stars.length === 0) return null;
  const label = stars.map((s) => `${s.title}: ${WORD[s.state]}${s.world === focus ? " (dein Fokus)" : ""}`).join(". ");
  const lines = stars.slice(1).map((s, i) => ({ a: stars[i], b: s }));
  return (
    <figure className={f.sky}>
      <svg viewBox="0 0 560 470" width="100%" role="img" aria-label={`Dein Sternbild. ${label}.`}>
        <defs>
          <radialGradient id="ffcGlow">
            <stop offset="0" stopColor="#a78bfa" stopOpacity=".75" />
            <stop offset=".45" stopColor="#7c3aed" stopOpacity=".25" />
            <stop offset="1" stopColor="#7c3aed" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g fill="#ffffff" opacity=".45" aria-hidden="true">
          {[[30, 40], [520, 30], [410, 430], [40, 400], [540, 220], [300, 18], [250, 440], [150, 24], [420, 250]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.2} />)}
        </g>
        <g stroke="#8b86c4" strokeOpacity=".45" strokeWidth={1.2} fill="none" aria-hidden="true">
          {lines.map(({ a, b }) => {
            const [x1, y1] = POS[a.world];
            const [x2, y2] = POS[b.world];
            return <line key={`${a.world}-${b.world}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray={quiet(a.state) || quiet(b.state) ? "3 6" : undefined} />;
          })}
        </g>
        {focus && stars.some((s) => s.world === focus) ? (
          <circle className={f.halo} cx={POS[focus][0]} cy={POS[focus][1]} r={92} fill="url(#ffcGlow)" style={{ transformOrigin: `${POS[focus][0]}px ${POS[focus][1]}px` }} aria-hidden="true" />
        ) : null}
        {stars.map((s) => {
          const [x, y] = POS[s.world];
          const isFocus = s.world === focus;
          return (
            <g key={s.world} aria-hidden="true">
              <Glyph x={x} y={y} state={s.state} focus={isFocus} />
              <text className={f.starTitle} x={x} y={y + (isFocus ? 44 : 34)} textAnchor="middle" fontSize={isFocus ? 17 : 15} fontWeight={isFocus ? 700 : 600} fill={quiet(s.state) ? "#b9b4e0" : "#f3f1ff"}>{s.title}</text>
              <text className={f.starWord} x={x} y={y + (isFocus ? 66 : 55)} textAnchor="middle" fontSize={13} fill={WORD_INK[s.state]}>{isFocus ? `dein Fokus · ${WORD[s.state]}` : WORD[s.state]}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className={f.legend2} aria-hidden="true">
        <span><i style={{ background: INK.klar, borderRadius: "50%" }} />läuft rund</span>
        <span><i style={{ background: INK.reibung, borderRadius: "50%" }} />hakt im Ablauf</span>
        <span><i style={{ background: INK.rahmen, borderRadius: 2 }} />Rahmen bremst</span>
        <span><i style={{ border: `2px solid ${INK.unklar}`, borderRadius: "50%" }} />noch offen</span>
      </figcaption>
    </figure>
  );
}
