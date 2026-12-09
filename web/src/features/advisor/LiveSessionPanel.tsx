"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { NoteVisibilityPicker, type PickedVisibility } from "@/features/advisor/NoteVisibilityPicker";
import { appendLiveNoteAction, sendLiveSetupHintAction, type LiveResult } from "@/features/advisor/liveSessionActions";

export type LiveCopy = {
  open: string; close: string; title: string;
  tabNote: string; tabHint: string;
  noteTopic: string; noteTopicNone: string; noteLabel: string; notePlaceholder: string; noteSave: string; notePrivate: string; noteSaved: string;
  hintItem: string; hintLabel: string; hintPlaceholder: string; hintSend: string; hintInfo: string; hintSent: string; hintUnavailable: string;
  saving: string;
  visLabel: string; visMe: string; visOrg: string; visTeam: string; visTeamInfo: string;
  errors: Record<"invalid" | "not_authenticated" | "forbidden" | "too_long" | "failed", string>;
};

/**
 * Notizen und Hinweise live, waehrend die Begleitung den Bericht mit dem Team durchgeht (09.12.2026). Ein Knopf unten rechts, ein kleines Feld,
 * das die Seite nicht verlaesst: Die Auswertung bleibt stehen, wo sie ist. Die Notiz ist privat (eigene Handakte zum Programm). Der Hinweis
 * geht sofort als Nachricht ans Team und aendert im Founder Setup nichts - das sagt das Feld dazu.
 */
export function LiveSessionPanel({ programId, topics, hintItems, copy }: { programId: string; topics: { value: string; label: string }[]; hintItems: { key: string; label: string }[] | null; copy: LiveCopy }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"note" | "hint">("note");
  const [topic, setTopic] = useState("");
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState<PickedVisibility>("me");
  const [item, setItem] = useState(hintItems?.[0]?.key ?? "");
  const [hint, setHint] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  // Nach dem Speichern die Seite neu lesen: offene Notizfelder zeigen sonst den alten Stand und koennten ihn zurueckschreiben.
  const router = useRouter();

  const finish = (result: LiveResult, done: string, reset: () => void) => {
    if (result.ok) {
      reset();
      router.refresh();
      setStatus({ kind: "ok", text: done });
    } else {
      setStatus({ kind: "error", text: copy.errors[result.reason] });
    }
  };
  const saveNote = () => {
    setStatus(null);
    startTransition(async () => finish(await appendLiveNoteAction(programId, topic, note, visibility), copy.noteSaved, () => { setNote(""); setVisibility("me"); }));
  };
  const sendHint = () => {
    setStatus(null);
    startTransition(async () => finish(await sendLiveSetupHintAction(programId, item, hint), copy.hintSent, () => setHint("")));
  };
  const tabClass = (on: boolean) => `inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold ${on ? "bg-[#0b1f3a] text-white" : "text-slate-700 hover:bg-slate-100"}`;
  const field = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[15px] text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500";

  return (
    <div className="ws-no-print no-print fixed bottom-4 right-4 z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 sm:bottom-6 sm:right-6" data-live-session>
      {open ? (
        <section role="group" aria-label={copy.title} className="w-[min(26rem,calc(100vw-2rem))] max-h-[80vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_18px_50px_rgba(15,23,42,0.22)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#0b1f3a]">{copy.title}</h2>
            <button type="button" onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">{copy.close}</button>
          </div>
          <div role="tablist" className="mt-2 inline-flex gap-1 rounded-xl border border-slate-200 p-1">
            <button type="button" role="tab" aria-selected={tab === "note"} onClick={() => { setTab("note"); setStatus(null); }} className={tabClass(tab === "note")}>{copy.tabNote}</button>
            <button type="button" role="tab" aria-selected={tab === "hint"} onClick={() => { setTab("hint"); setStatus(null); }} className={tabClass(tab === "hint")}>{copy.tabHint}</button>
          </div>

          {tab === "note" ? (
            <div className="mt-3">
              <p className="text-[13px] leading-5 text-slate-600">{copy.notePrivate}</p>
              <label className="mt-3 block text-sm font-semibold text-slate-800">
                {copy.noteTopic}
                <select value={topic} onChange={(event) => setTopic(event.target.value)} className={field}>
                  <option value="">{copy.noteTopicNone}</option>
                  {topics.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
                </select>
              </label>
              <label className="mt-3 block text-sm font-semibold text-slate-800">
                {copy.noteLabel}
                <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={4} placeholder={copy.notePlaceholder} className={field} />
              </label>
              <NoteVisibilityPicker value={visibility} onChange={setVisibility} copy={copy} name="live-note-visibility" />
              <button type="button" disabled={pending || !note.trim()} onClick={saveNote} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-sm font-semibold text-white disabled:opacity-50">{pending ? copy.saving : copy.noteSave}</button>
            </div>
          ) : hintItems ? (
            <div className="mt-3">
              <p className="rounded-xl bg-[#f3f1fb] px-3 py-2 text-[13px] leading-5 text-slate-700">{copy.hintInfo}</p>
              <label className="mt-3 block text-sm font-semibold text-slate-800">
                {copy.hintItem}
                <select value={item} onChange={(event) => setItem(event.target.value)} className={field}>
                  {hintItems.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
                </select>
              </label>
              <label className="mt-3 block text-sm font-semibold text-slate-800">
                {copy.hintLabel}
                <textarea value={hint} onChange={(event) => setHint(event.target.value)} maxLength={2000} rows={4} placeholder={copy.hintPlaceholder} className={field} />
              </label>
              <button type="button" disabled={pending || !hint.trim() || !item} onClick={sendHint} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-sm font-semibold text-white disabled:opacity-50">{pending ? copy.saving : copy.hintSend}</button>
            </div>
          ) : (
            <p className="mt-3 text-sm leading-6 text-slate-600">{copy.hintUnavailable}</p>
          )}

          <p role="status" aria-live="polite" className={`mt-3 min-h-5 text-sm font-semibold ${status?.kind === "error" ? "text-rose-700" : "text-emerald-800"}`}>{status?.text ?? ""}</p>
        </section>
      ) : null}
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="inline-flex min-h-12 items-center rounded-full bg-[#0b1f3a] px-5 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(15,23,42,0.3)] hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2">
        {copy.open}
      </button>
    </div>
  );
}
