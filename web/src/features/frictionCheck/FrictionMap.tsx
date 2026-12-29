import type { MapState } from "@/features/frictionCheck/content";
import { MAP_COLORS, MAP_SHAPES } from "@/features/frictionCheck/palette";
import f from "./friction.module.css";

/** Form je Gruppe: Farbe ist nie das einzige Merkmal (Druck in Schwarzweiss, Farbfehlsichtigkeit). */
export function GroupShape({ state, size = 22 }: { state: MapState; size?: number }) {
  const color = MAP_COLORS[state];
  const shape = MAP_SHAPES[state];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={f.shape}>
      {shape === "circle" ? <circle cx="12" cy="12" r="8" fill={color} /> : null}
      {shape === "wave" ? <path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" /> : null}
      {shape === "square" ? <rect x="5" y="5" width="14" height="14" rx="3" fill="none" stroke={color} strokeWidth="2.6" /> : null}
      {shape === "ring" ? <circle cx="12" cy="12" r="7.5" fill="none" stroke={color} strokeWidth="2.4" strokeDasharray="3.2 3" /> : null}
    </svg>
  );
}
