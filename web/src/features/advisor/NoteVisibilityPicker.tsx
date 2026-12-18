"use client";

import type { LiveCopy } from "@/features/advisor/LiveSessionPanel";

export type PickedVisibility = "me" | "org" | "team";
const TONE: Record<PickedVisibility, string> = {
  me: "bg-amber-100 text-amber-950 ring-amber-200",
  org: "bg-sky-100 text-sky-950 ring-sky-200",
  team: "bg-emerald-100 text-emerald-950 ring-emerald-200",
};

/** Wer sieht die Notiz (09.12.2026): nur ich (Standard), Begleitung, Team - in den Farben der Zettel im Notizblock. */
export function NoteVisibilityPicker({ value, onChange, copy, name }: { value: PickedVisibility; onChange: (value: PickedVisibility) => void; copy: LiveCopy; name: string }) {
  const label: Record<PickedVisibility, string> = { me: copy.visMe, org: copy.visOrg, team: copy.visTeam };
  return (
    <fieldset className="mt-3">
      <legend className="text-small font-semibold text-ink-soft">{copy.visLabel}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {(["me", "org", "team"] as const).map((vis) => (
          <label key={vis} className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-control px-3 text-small font-semibold ring-1 ${TONE[vis]} ${value === vis ? "ring-2 ring-slate-900" : ""}`}>
            <input type="radio" name={name} value={vis} checked={value === vis} onChange={() => onChange(vis)} className="accent-slate-900" />
            {label[vis]}
          </label>
        ))}
      </div>
      {value === "team" ? <p className="mt-1 text-xs leading-5 text-emerald-900">{copy.visTeamInfo}</p> : null}
    </fieldset>
  );
}
