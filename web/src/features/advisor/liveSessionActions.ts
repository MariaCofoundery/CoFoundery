"use server";

import { FOUNDER_SETUP_ITEM_KEYS } from "@/features/teams/founderSetupCatalog";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Live im Team-Arbeitsplatz (09.12.2026): Notiz und Hinweis ans Founder Setup, ohne die Seite zu verlassen.
 *
 * KEIN NEUER WEG, NUR EIN KUERZERER: Die Notiz landet in der privaten Notiz zum Programm (dieselbe Zeile wie im Reiter „Notizen“, dieselbe
 * Pruefung `can_keep_program_notes`), der Hinweis geht ueber dieselbe Datenbankfunktion wie auf der Setup-Seite (`add_program_setup_hint`: nur
 * die Begleitung des Programms, nur mit Founder Setup auf der Liste). Der Hinweis aendert im Setup NICHTS: Vereinbarungen entstehen nur durch
 * das Team und gelten erst, wenn alle bestaetigen. Beide Aktionen antworten, statt weiterzuleiten - die Seite und der Platz im Gespraech bleiben.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_NOTE = 20000;
const MAX_LINE = 2000;

export type LiveResult = { ok: true } | { ok: false; reason: "invalid" | "not_authenticated" | "forbidden" | "too_long" | "failed" };

/** Eine Zeile an die private Notiz zum Programm anhaengen: „09.12., 14:32 · Thema“ und darunter der Text. Nichts wird ueberschrieben. */
export async function appendLiveNoteAction(programId: string, topic: string, text: string): Promise<LiveResult> {
  const body = String(text ?? "").trim().slice(0, MAX_LINE);
  if (!UUID.test(programId) || !body) return { ok: false, reason: "invalid" };
  const label = String(topic ?? "").replace(/\s+/g, " ").trim().slice(0, 60);

  const {
    data: { user },
  } = await getRequestUser();
  if (!user) return { ok: false, reason: "not_authenticated" };
  const client = await createClient();
  const { data: may } = await client.rpc("can_keep_program_notes", { p_program_id: programId });
  if (may !== true) return { ok: false, reason: "forbidden" };

  const { data: existing, error: readError } = await client
    .from("advisor_private_notes")
    .select("body")
    .eq("program_id", programId)
    .eq("advisor_user_id", user.id)
    .maybeSingle();
  if (readError) return { ok: false, reason: "failed" };

  // Berlin, nicht die Zeit des Servers.
  const stamp = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date());
  const entry = `${stamp}${label ? ` · ${label}` : ""}\n${body}`;
  const previous = String((existing as { body?: string } | null)?.body ?? "");
  const next = previous.trim() ? `${previous.replace(/\s+$/, "")}\n\n${entry}` : entry;
  if (next.length > MAX_NOTE) return { ok: false, reason: "too_long" };

  // Aendern oder anlegen, ohne ON CONFLICT: Der eindeutige Index je Programm ist ein Teilindex.
  const { error } = existing
    ? await client.from("advisor_private_notes").update({ body: next }).eq("program_id", programId).eq("advisor_user_id", user.id)
    : await client.from("advisor_private_notes").insert({ program_id: programId, advisor_user_id: user.id, body: next });
  return error ? { ok: false, reason: "failed" } : { ok: true };
}

/** Ein Hinweis zu einem Thema im Founder Setup: das Team bekommt sofort eine Nachricht; im Setup selbst aendert sich nichts. */
export async function sendLiveSetupHintAction(programId: string, itemKey: string, text: string): Promise<LiveResult> {
  const body = String(text ?? "").trim().slice(0, MAX_LINE);
  if (!UUID.test(programId) || !body || !(FOUNDER_SETUP_ITEM_KEYS as readonly string[]).includes(itemKey)) return { ok: false, reason: "invalid" };

  const {
    data: { user },
  } = await getRequestUser();
  if (!user) return { ok: false, reason: "not_authenticated" };
  const client = await createClient();
  const { error } = await client.rpc("add_program_setup_hint", { p_program_id: programId, p_item_key: itemKey, p_body: body });
  if (error) return { ok: false, reason: error.code === "42501" ? "forbidden" : "failed" };
  return { ok: true };
}
