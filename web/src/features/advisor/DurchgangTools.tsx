"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { NoteVisibilityPicker, type PickedVisibility } from "@/features/advisor/NoteVisibilityPicker";
import { appendLiveNoteAction, sendLiveSetupHintAction, type LiveResult } from "@/features/advisor/liveSessionActions";
import type { LiveCopy } from "@/features/advisor/LiveSessionPanel";

/**
 * Notiz und Hinweis ans Founder Setup direkt unter dem Schritt des Durchgangs (09.12.2026): dieselben Aktionen wie der Knopf auf jeder Seite, das
 * Thema der Notiz ist der Schritt, das Setup-Thema des Hinweises ist vorgeschlagen und aenderbar. Die Seite bleibt stehen.
 */
export function DurchgangTools({ programId, stepTitle, defaultItem, hintItems, copy, showHint = true }: { programId: string; stepTitle: string; defaultItem: string | null; hintItems: { key: string; label: string }[] | null; copy: LiveCopy; /** Im Schritt „Founder Setup“ stehen die Hinweise schon am Thema - dann nur die Notiz. */ showHint?: boolean }) {
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState<PickedVisibility>("me");
  const [item, setItem] = useState(defaultItem ?? hintItems?.[0]?.key ?? "");
  const [hint, setHint] = useState("");
  const [status, setStatus] = useState<{ area: "note" | "hint"; kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  // Nach dem Speichern die Seite neu lesen: offene Notizfelder zeigen sonst den alten Stand und koennten ihn zurueckschreiben.
  const router = useRouter();

  const finish = (area: "note" | "hint", result: LiveResult, done: string, reset: () => void) => {
    if (result.ok) {
      reset();
      router.refresh();
      setStatus({ area, kind: "ok", text: done });
    } else {
      setStatus({ area, kind: "error", text: copy.errors[result.reason] });
    }
  };
  const field = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[15px] text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500";
  const button = "mt-3 inline-flex min-h-11 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-sm font-semibold text-white disabled:opacity-50";
  const message = (area: "note" | "hint") => (
    <p role="status" aria-live="polite" className={`mt-2 min-h-5 text-sm font-semibold ${status?.kind === "error" ? "text-rose-700" : "text-emerald-800"}`}>{status?.area === area ? status.text : ""}</p>
  );

  return (
    <div className={`grid gap-4 ${showHint ? "md:grid-cols-2" : ""}`} data-durchgang-tools>
      <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-label={copy.tabNote}>
        <h3 className="text-base font-semibold text-[#0b1f3a]">{copy.tabNote}</h3>
        <p className="mt-1 text-[13px] leading-5 text-slate-600">{copy.notePrivate}</p>
        <label className="mt-3 block text-sm font-semibold text-slate-800">
          {copy.noteLabel}
          <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={4} placeholder={copy.notePlaceholder} className={field} />
        </label>
        <NoteVisibilityPicker value={visibility} onChange={setVisibility} copy={copy} name="durchgang-note-visibility" />
        <button type="button" disabled={pending || !note.trim()} className={button} onClick={() => { setStatus(null); startTransition(async () => finish("note", await appendLiveNoteAction(programId, stepTitle, note, visibility), copy.noteSaved, () => { setNote(""); setVisibility("me"); })); }}>
          {pending ? copy.saving : copy.noteSave}
        </button>
        {message("note")}
      </section>

      {showHint ? (
      <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-label={copy.tabHint}>
        <h3 className="text-base font-semibold text-[#0b1f3a]">{copy.tabHint}</h3>
        {hintItems ? (
          <>
            <p className="mt-1 rounded-xl bg-[#f3f1fb] px-3 py-2 text-[13px] leading-5 text-slate-700">{copy.hintInfo}</p>
            <label className="mt-3 block text-sm font-semibold text-slate-800">
              {copy.hintItem}
              <select value={item} onChange={(event) => setItem(event.target.value)} className={field}>
                {hintItems.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
              </select>
            </label>
            <label className="mt-3 block text-sm font-semibold text-slate-800">
              {copy.hintLabel}
              <textarea value={hint} onChange={(event) => setHint(event.target.value)} maxLength={2000} rows={3} placeholder={copy.hintPlaceholder} className={field} />
            </label>
            <button type="button" disabled={pending || !hint.trim() || !item} className={button} onClick={() => { setStatus(null); startTransition(async () => finish("hint", await sendLiveSetupHintAction(programId, item, hint), copy.hintSent, () => setHint(""))); }}>
              {pending ? copy.saving : copy.hintSend}
            </button>
            {message("hint")}
          </>
        ) : (
          <p className="mt-2 text-sm leading-6 text-slate-600">{copy.hintUnavailable}</p>
        )}
      </section>
      ) : null}
    </div>
  );
}
