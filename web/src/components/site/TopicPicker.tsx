"use client";

import { useState } from "react";
import s from "./site.module.css";

type Props = { topics: Array<{ t: string; q: string }>; label: string; note: string; children: React.ReactNode };

/** Founder-Setup-Themen zum Antippen: links die Themen, rechts die Beispielfrage dazu. */
export function TopicPicker({ topics, label, note, children }: Props) {
  const [active, setActive] = useState(0);
  const topic = topics[active];
  return (
    <div className={`${s.wrap} ${s.split}`}>
      <div>
        {children}
        <div className={s.chips} role="group" aria-label={label} style={{ marginTop: 34 }}>
          {topics.map((item, i) => (
            <button key={item.t} type="button" className={s.chip} aria-pressed={i === active} onClick={() => setActive(i)}>{item.t}</button>
          ))}
        </div>
      </div>
      <div className={s.topicSide}>
        <div className={s.win}>
          <div className={s.winIn}>
            <div className={`${s.winBody} ${s.topicBody}`} aria-live="polite">
              <span className={`${s.tag} ${s.tagC}`}>{topic.t}</span>
              <p className={s.bigq}>{topic.q}</p>
            </div>
          </div>
        </div>
        <p className={s.ex}>{note}</p>
      </div>
    </div>
  );
}
