import { COPY, type MapState } from "@/features/frictionCheck/content";
import type { MapModel } from "@/features/frictionCheck/model";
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

/**
 * Die Reibungslandkarte: vier gleichrangige Gruppen, keine Ampel, keine Rangfolge, kein Wert. Jede Gruppe zeigt die
 * Themen mit dem Satz, den die Person selbst gewaehlt hat. Leere Gruppen bleiben sichtbar, damit die Karte vollstaendig ist.
 */
export function FrictionMap({ map }: { map: MapModel }) {
  return (
    <section className={f.mapWrap} aria-labelledby="ffc-map">
      <h2 id="ffc-map" className={f.sectionKick}>{COPY.result.mapHeading}</h2>
      <div className={f.map}>
        {map.groups.map((g) => (
          <article key={g.id} className={f.group} style={{ "--g": MAP_COLORS[g.id] } as React.CSSProperties} data-group={g.id}>
            <header className={f.groupHead}>
              <GroupShape state={g.id} />
              <div>
                <h3 className={f.groupTitle}>{g.title}</h3>
                <p className={f.groupText}>{g.description}</p>
              </div>
            </header>
            {g.items.length > 0 ? (
              <ul className={f.groupItems}>
                {g.items.map((item) => (
                  <li key={item.world}>
                    <strong>{item.title}</strong>
                    <span>{item.line}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={f.groupEmpty}>{COPY.result.mapEmpty}</p>
            )}
          </article>
        ))}
      </div>
      {map.skipped > 0 ? <p className={f.skipped}>{COPY.result.skipped(map.skipped)}</p> : null}
    </section>
  );
}
