"use server";

import { FOUNDER_SETUP_ITEM_KEYS } from "@/features/teams/founderSetupCatalog";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Live im Team-Arbeitsplatz (09.12.2026): Notiz und Hinweis ans Founder Setup, ohne die Seite zu verlassen.
 *
 * KEIN NEUER WEG, NUR EIN KUERZERER: Die Notiz wird ein Zettel im Notizblock (`save_program_note`, dieselbe Pruefung `can_keep_program_notes`),
 * der Hinweis geht ueber dieselbe Datenbankfunktion wie auf der Setup-Seite (`add_program_setup_hint`: nur
 * die Begleitung des Programms, nur mit Founder Setup auf der Liste). Der Hinweis aendert im Setup NICHTS: Vereinbarungen entstehen nur durch
 * das Team und gelten erst, wenn alle bestaetigen. Beide Aktionen antworten, statt weiterzuleiten - die Seite und der Platz im Gespraech bleiben.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_LINE = 2000;

export type LiveResult = { ok: true } | { ok: false; reason: "invalid" | "not_authenticated" | "forbidden" | "too_long" | "failed" };

/**
 * Ein Zettel im Notizblock (seit 09.12.2026, Migration 20270622120000): Thema = Schritt oder gewaehltes Thema, Sichtbarkeit „nur ich“ (Standard),
 * „Begleitung“ oder „Team“. Die Datenbank prueft, ob man das Team begleitet, und benachrichtigt bei „Team“ das Team.
 */
export async function appendLiveNoteAction(programId: string, topic: string, text: string, visibility: "me" | "org" | "team" = "me"): Promise<LiveResult> {
  const body = String(text ?? "").trim().slice(0, MAX_LINE);
  if (!UUID.test(programId) || !body || !["me", "org", "team"].includes(visibility)) return { ok: false, reason: "invalid" };
  const label = String(topic ?? "").replace(/\s+/g, " ").trim().slice(0, 80);

  const {
    data: { user },
  } = await getRequestUser();
  if (!user) return { ok: false, reason: "not_authenticated" };
  const client = await createClient();
  const { error } = await client.rpc("save_program_note", { p_note_id: null, p_program_id: programId, p_body: body, p_topic: label, p_visibility: visibility });
  if (error) return { ok: false, reason: error.code === "42501" ? "forbidden" : "failed" };
  return { ok: true };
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
