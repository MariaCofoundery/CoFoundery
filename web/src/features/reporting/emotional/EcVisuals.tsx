import { EC_FAMILIES, EC_FAMILY_COLOR, type EcFamily } from "@/features/reporting/emotional/families";
import { EC_MAP, EC_MAP_COMPACT, mapLabel, mapPoint } from "@/features/reporting/emotional/mapLayout";
import type { EcFamilyState, EcTop } from "@/features/reporting/emotional/model";

/**
 * Die zwei erklaerenden Grafiken des Berichts. Reine SVG ohne Zahlen und ohne Achsenwerte.
 * Bogen: nur die Spannungskurve mit vier Stationen; die Texte stehen als HTML darunter (keine Ueberschneidung moeglich).
 * Landkarte: feste Plaetze und feste Beschriftungsrichtungen (mapLayout.ts); schmal: Nummern statt Beschriftungen.
 */
const MIXED = "#94a3b8";
export const familyColor = (top: EcTop) => (top === "mixed" ? MIXED : EC_FAMILY_COLOR[top]);

/** Die Punkte sitzen als HTML ueber dem Bogen (arcDotTop), damit sie rund bleiben, egal wie breit er gezogen wird. */
export function EcArc({ tops }: { tops: EcTop[] }) {
  const W = 1000, H = 150, xs = tops.map((_, i) => (W * (i + 0.5)) / tops.length);
  const lift = [0.2, 0.88, 0.6, 0.24], ys = lift.map(v => H - 14 - v * (H - 44));
  let d = `M0 ${H - 8} C ${xs[0] * 0.6} ${H - 8}, ${xs[0] - 60} ${ys[0]}, ${xs[0]} ${ys[0]}`;
  for (let i = 1; i < xs.length; i++) { const cx = (xs[i - 1] + xs[i]) / 2; d += ` C ${cx} ${ys[i - 1]}, ${cx} ${ys[i]}, ${xs[i]} ${ys[i]}`; }
  d += ` C ${xs[3] + 60} ${ys[3]}, ${W - xs[0] * 0.6} ${H - 8}, ${W} ${H - 8}`;
  return <svg className="ec-arc" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="ec-arc-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7c3aed" stopOpacity="0.2" /><stop offset="1" stopColor="#7c3aed" stopOpacity="0" /></linearGradient></defs>
    <path d={`${d} L${W} ${H} L0 ${H}z`} fill="url(#ec-arc-fill)" />
    <path d={d} fill="none" stroke="#7c3aed" strokeWidth="3" vectorEffect="non-scaling-stroke" />
    {xs.map((x, i) => <line key={`l${i}`} x1={x} y1={ys[i] + 12} x2={x} y2={H} stroke={familyColor(tops[i])} strokeWidth="1.5" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />)}
  </svg>;
}

/** Punkte auf dem Bogen als HTML, damit sie rund bleiben, egal wie breit der Bogen gezogen wird. */
export function arcDotTop(index: number) {
  const lift = [0.2, 0.88, 0.6, 0.24][index];
  return `${((150 - 14 - lift * (150 - 44)) / 150) * 100}%`;
}

export function EcMap({ states, names, labels, compact = false }: {
  states: Record<EcFamily, EcFamilyState>;
  names: Record<EcFamily, string>;
  labels: { own: string; others: string; title: string };
  /** Handy: kompakte Geometrie, Nummern statt Beschriftungen (die Namen stehen in der Liste darunter). */
  compact?: boolean;
}) {
  const g = compact ? EC_MAP_COMPACT : EC_MAP;
  const { x0, y0, x1, y1 } = g;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const marker = compact ? "ec-ah-c" : "ec-ah";
  return <svg className={compact ? "ec-map ec-map-compact" : "ec-map ec-map-wide"} viewBox={`0 0 ${g.width} ${g.height}`} role="img" aria-label={labels.title}>
    <defs><marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#3b4d66" /></marker></defs>
    <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx="18" fill="#f7f6fb" />
    <line x1={mx} y1={y0 + 10} x2={mx} y2={y1 - 10} stroke="#e3e8f2" strokeDasharray="3 6" />
    <line x1={x0 + 10} y1={my} x2={x1 - 10} y2={my} stroke="#e3e8f2" strokeDasharray="3 6" />
    <path d={`M${x0} ${y1 + 16} H${x1 - 4}`} stroke="#3b4d66" strokeWidth="1.5" markerEnd={`url(#${marker})`} />
    <path d={`M${x0 - 16} ${y1} V${y0 + 4}`} stroke="#3b4d66" strokeWidth="1.5" markerEnd={`url(#${marker})`} />
    <text className="ec-map-axis" x={x1} y={y1 + 38} textAnchor="end">{labels.others}</text>
    <text className="ec-map-axis" transform={`translate(${x0 - 24} ${y0}) rotate(-90)`} textAnchor="end">{labels.own}</text>
    {EC_FAMILIES.map((f, i) => {
      const { x, y } = mapPoint(f, g), c = EC_FAMILY_COLOR[f], s = states[f];
      const r = s === "oft" ? g.dot : s === "manchmal" ? g.dot - 2 : g.dot - (compact ? 3 : 7);
      return <g key={f} data-ec-map-family={f} data-state={s}>
        {s === "oft" && <circle cx={x} cy={y} r={r} fill={c} />}
        {s === "manchmal" && <circle cx={x} cy={y} r={r} fill="#fff" stroke={c} strokeWidth="3.5" />}
        {s === "selten" && <circle cx={x} cy={y} r={r} fill="#fff" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 3" />}
        {compact
          ? <text className="ec-map-num" x={x} y={y + 5} textAnchor="middle" fill={s === "oft" ? "#fff" : s === "manchmal" ? c : "#64748b"}>{i + 1}</text>
          : (() => { const label = mapLabel(f, names[f]); return <text className="ec-map-label" x={label.x} y={label.y} textAnchor={label.anchor}>{names[f]}</text>; })()}
      </g>;
    })}
  </svg>;
}
