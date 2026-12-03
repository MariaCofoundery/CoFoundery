import { EC_FAMILY_COLOR } from "@/features/reporting/emotional/families";
import type { EcTop } from "@/features/reporting/emotional/model";

/**
 * Die erklaerende Grafik des Berichts: der Bogen. Reine SVG ohne Zahlen und ohne Achsenwerte; nur die Spannungskurve mit vier Stationen,
 * die Texte stehen als HTML darunter (keine Ueberschneidung moeglich). Die Landkarte mit zwei Achsen ist seit dem 03.12.2026 ersetzt
 * durch "Deine sieben Wege" (EcWays.tsx).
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
