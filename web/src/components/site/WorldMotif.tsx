import s from "@/components/site/site.module.css";
import type { OfferArea } from "@/features/offers/offerModel";

/**
 * Ein Sternbild je Workshop-Welt (28.12.2026), damit die 40 Workshop-Seiten nicht alle gleich aussehen.
 * Reine Zier (aria-hidden). Die Farben kommen von .world[data-world=...] (--w, --w2) aus site.module.css.
 *
 *   cofounder   zwei Gruppen und eine Bruecke dazwischen
 *   team        ein Kreis um eine Mitte
 *   identity    ein Stern mit seiner Umlaufbahn
 *   visibility  eine Linie, die nach oben steigt
 *   decision    ein Weg, der sich gabelt
 */
type Pt = readonly [number, number];
type Motif = { stars: readonly Pt[]; big: readonly Pt[]; lines: ReadonlyArray<readonly [Pt, Pt]>; dashed?: ReadonlyArray<readonly [Pt, Pt]>; orbit?: boolean };

const P = {
  cofounder: { a1: [70, 130], a2: [112, 82], a3: [136, 158], b1: [268, 154], b2: [312, 92], b3: [344, 176] },
  team: { c: [200, 150], n: [200, 52], e: [300, 150], s: [200, 248], w: [100, 150] },
  visibility: { p1: [52, 252], p2: [124, 214], p3: [184, 196], p4: [246, 132], p5: [326, 66] },
  decision: { a: [48, 150], b: [168, 150], u1: [268, 92], u2: [352, 62], d1: [268, 210], d2: [352, 240] },
} as const;

const MOTIFS: Record<OfferArea, Motif> = {
  cofounder: {
    stars: [P.cofounder.a1, P.cofounder.a3, P.cofounder.b1, P.cofounder.b3],
    big: [P.cofounder.a2, P.cofounder.b2],
    lines: [[P.cofounder.a1, P.cofounder.a2], [P.cofounder.a2, P.cofounder.a3], [P.cofounder.a3, P.cofounder.a1], [P.cofounder.b1, P.cofounder.b2], [P.cofounder.b2, P.cofounder.b3], [P.cofounder.b3, P.cofounder.b1]],
    dashed: [[P.cofounder.a3, P.cofounder.b1]],
  },
  team: {
    stars: [P.team.n, P.team.e, P.team.s, P.team.w],
    big: [P.team.c],
    lines: [[P.team.n, P.team.e], [P.team.e, P.team.s], [P.team.s, P.team.w], [P.team.w, P.team.n]],
    dashed: [[P.team.c, P.team.n], [P.team.c, P.team.e], [P.team.c, P.team.s], [P.team.c, P.team.w]],
  },
  identity: {
    stars: [[78, 182], [318, 104], [262, 214], [136, 92]],
    big: [[200, 150]],
    lines: [],
    orbit: true,
  },
  visibility: {
    stars: [P.visibility.p1, P.visibility.p2, P.visibility.p3, P.visibility.p4],
    big: [P.visibility.p5],
    lines: [[P.visibility.p1, P.visibility.p2], [P.visibility.p2, P.visibility.p3], [P.visibility.p3, P.visibility.p4], [P.visibility.p4, P.visibility.p5]],
    dashed: [[P.visibility.p5, [366, 40]], [P.visibility.p5, [356, 96]], [P.visibility.p5, [298, 30]]],
  },
  decision: {
    stars: [P.decision.a, P.decision.u1, P.decision.u2, P.decision.d1, P.decision.d2],
    big: [P.decision.b],
    lines: [[P.decision.a, P.decision.b], [P.decision.b, P.decision.u1], [P.decision.u1, P.decision.u2]],
    dashed: [[P.decision.b, P.decision.d1], [P.decision.d1, P.decision.d2]],
  },
};

export function WorldMotif({ area, className }: { area: OfferArea; className?: string }) {
  const m = MOTIFS[area];
  return (
    <svg viewBox="0 0 400 300" className={`${s.motif} ${className ?? ""}`} aria-hidden="true" focusable="false">
      {m.orbit ? (
        <>
          <ellipse cx="200" cy="150" rx="134" ry="62" transform="rotate(-14 200 150)" className={s.motifLine} />
          <ellipse cx="200" cy="150" rx="176" ry="96" transform="rotate(-14 200 150)" className={`${s.motifLine} ${s.motifDash}`} />
        </>
      ) : null}
      {m.lines.map(([a, b], i) => <line key={`l${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className={s.motifLine} />)}
      {(m.dashed ?? []).map(([a, b], i) => <line key={`d${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className={`${s.motifLine} ${s.motifDash}`} />)}
      {m.stars.map(([x, y], i) => (
        <g key={`s${i}`} className={s.motifStar} style={{ "--d": `${(i * 0.7).toFixed(1)}s` } as React.CSSProperties}>
          <circle cx={x} cy={y} r="11" className={s.motifHalo} />
          <circle cx={x} cy={y} r="3" className={s.motifCore} />
        </g>
      ))}
      {m.big.map(([x, y], i) => (
        <g key={`b${i}`} className={s.motifStar} style={{ "--d": `${(1.2 + i).toFixed(1)}s` } as React.CSSProperties}>
          <circle cx={x} cy={y} r="30" className={s.motifHalo} />
          <circle cx={x} cy={y} r="14" className={s.motifHalo2} />
          <circle cx={x} cy={y} r="5" className={s.motifCore} />
        </g>
      ))}
    </svg>
  );
}
