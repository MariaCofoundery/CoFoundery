"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { parseProgramNotes } from "@/features/advisor/programNotesData";

/**
 * Zettel anlegen, aendern, Sichtbarkeit setzen, erledigen, loeschen (09.12.2026). Alle Pruefungen macht die Datenbank (`save_program_note`,
 * `set_program_note_state`, `delete_program_note`): nur eigene Zettel, nur solange man das Team begleitet; „Team“ benachrichtigt das Team.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const VIS = new Set(["me", "org", "team"]);
// Zurueck nur in den Notizblock (alle Teams) oder in den Reiter „Notizen“ eines Programms.
const safeBack = (value: FormDataEntryValue | null) => {
  const v = String(value ?? "");
  return /^\/(advisor\/teams\?ansicht=notizen(&[a-z]+=[A-Za-z0-9-]+)*|advisor\/programm\/[0-9a-f-]{36}\?tab=notizen)$/.test(v) ? v : "/advisor/teams?ansicht=notizen";
};
const withStatus = (back: string, status: string) => `${back}&zettel=${status}`;

async function session(back: string) {
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  return createClient();
}

export async function saveProgramNoteFormAction(formData: FormData) {
  const back = safeBack(formData.get("back"));
  const noteId = String(formData.get("noteId") ?? "");
  const programId = String(formData.get("programId") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 2000);
  const topic = String(formData.get("topic") ?? "").trim().slice(0, 80);
  const visibility = String(formData.get("visibility") ?? "me");
  if (!body || !VIS.has(visibility) || (noteId ? !UUID.test(noteId) : !UUID.test(programId))) redirect(withStatus(back, "leer"));
  const client = await session(back);
  const { error } = await client.rpc("save_program_note", { p_note_id: noteId || null, p_program_id: noteId ? null : programId, p_body: body, p_topic: topic, p_visibility: visibility });
  revalidatePath(back.split("?")[0]!);
  redirect(withStatus(back, error ? "fehler" : "gespeichert"));
}

export async function setProgramNoteStateAction(formData: FormData) {
  const back = safeBack(formData.get("back"));
  const noteId = String(formData.get("noteId") ?? "");
  const visibility = formData.get("visibility") ? String(formData.get("visibility")) : null;
  const done = formData.get("done") === "1" ? true : formData.get("done") === "0" ? false : null;
  if (!UUID.test(noteId) || (visibility !== null && !VIS.has(visibility))) redirect(withStatus(back, "fehler"));
  const client = await session(back);
  const { error } = await client.rpc("set_program_note_state", { p_note_id: noteId, p_visibility: visibility, p_done: done });
  revalidatePath(back.split("?")[0]!);
  redirect(withStatus(back, error ? "fehler" : visibility === "team" ? "geteilt" : "gespeichert"));
}

export async function deleteProgramNoteAction(formData: FormData) {
  const back = safeBack(formData.get("back"));
  const noteId = String(formData.get("noteId") ?? "");
  if (!UUID.test(noteId)) redirect(withStatus(back, "fehler"));
  const client = await session(back);
  const { error } = await client.rpc("delete_program_note", { p_note_id: noteId });
  revalidatePath(back.split("?")[0]!);
  redirect(withStatus(back, error ? "fehler" : "geloescht"));
}

/**
 * „→ Aufgabe“ (09.12.2026): aus einem Zettel eine Aufgabe in „Ziele & Aufgaben“. Die Sichtbarkeit kommt aus dem Zettel selbst, gelesen von der
 * Datenbank - nie aus dem Formular: ein Team-Zettel wird eine Aufgabe fuers Team, jeder andere eine interne Aufgabe der Begleitung. So wird
 * kein privater oder interner Text ueber den Umweg einer Aufgabe sichtbar.
 */
export async function noteToTaskAction(formData: FormData) {
  const back = safeBack(formData.get("back"));
  const noteId = String(formData.get("noteId") ?? "");
  const programId = String(formData.get("programId") ?? "");
  if (!UUID.test(noteId) || !UUID.test(programId)) redirect(withStatus(back, "fehler"));
  const client = await session(back);
  const { data } = await client.rpc("list_program_notes", { p_program_id: programId });
  const note = parseProgramNotes(data).find((entry) => entry.id === noteId);
  if (!note) redirect(withStatus(back, "fehler"));
  const firstLine = note.body.split("\n")[0]!.trim();
  const title = (note.topic ? `${note.topic}: ${firstLine}` : firstLine).slice(0, 200);
  const { error } = await client.rpc("save_program_task", {
    p_task_id: null,
    p_program_id: programId,
    p_title: title,
    p_details: note.body.slice(0, 4000),
    p_status: "open",
    p_due_on: null,
    p_assignee_user_id: null,
    p_visibility: note.visibility === "team" ? "shared" : "private",
    p_checklist: [],
  });
  revalidatePath("/advisor/programm/[programId]", "page");
  revalidatePath("/programm");
  redirect(withStatus(back, error ? "fehler" : note.visibility === "team" ? "aufgabe-team" : "aufgabe-intern"));
}
