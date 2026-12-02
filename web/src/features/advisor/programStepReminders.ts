import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getNetworkNotificationEmailCopy } from "@/features/email/emailMessages";
import { deliverPushToUser } from "@/features/notifications/pushDelivery";
import { getNotificationRecipient } from "@/lib/email/notificationRecipient";
import { sendNetworkNotificationEmail } from "@/lib/email/sendNetworkNotificationEmail";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

/**
 * Programmablauf (02.12.2026): Erinnerungen an offene Pflichtschritte.
 *
 *   Fristen    - taeglich im bestehenden Lauf (`/api/cron/connect-suggestions`): 7 Tage vorher und am Tag. Wer erinnert wird, entscheidet
 *                die Datenbank (`prepare_program_step_reminders`), sie stempelt VOR dem Senden.
 *   Erinnern   - der Knopf der Programmleitung (`nudge_program_team`, hoechstens einmal in sieben Tagen je Team).
 *
 * Hinweis in der App legt immer die Datenbank an. Mitteilung aufs Geraet, solange die Art nicht abbestellt ist; Mail nur mit
 * ausdruecklichem Opt-in fuer Programm-Erinnerungen. Die Nachricht nennt weder Team, Organisation noch Schritt.
 */
type Row = { recipient_user_id: string; wants_email: boolean; program_id?: string };

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) : null;
}

/** Mitteilung und (mit Opt-in) Mail an die Personen, die die Datenbank genannt hat. Ein Fehlschlag bei einem Menschen beendet nichts. */
export async function deliverProgramStepMessages(rows: Row[], tag: string): Promise<{ pushed: number; mailed: number }> {
  let pushed = 0;
  let mailed = 0;
  for (const row of rows) {
    try {
      const recipient = await getNotificationRecipient(row.recipient_user_id);
      if (!recipient) continue;
      const copy = getNetworkNotificationEmailCopy(recipient.locale, { kind: "program_step", senderName: null });
      const [push, mail] = await Promise.all([
        deliverPushToUser(row.recipient_user_id, { title: copy.headline, body: copy.intro, url: "/programm", tag: `${tag}:${row.program_id ?? ""}` }),
        row.wants_email
          ? sendNetworkNotificationEmail({ recipientEmail: recipient.email, kind: "program_step", senderName: null, url: `${getPublicAppOrigin()}/programm`, locale: recipient.locale })
          : Promise.resolve(null),
      ]);
      pushed += push.sent;
      mailed += mail?.ok ? 1 : 0;
    } catch {
      // Der Stempel steht schon; diese Erinnerung entfaellt - die gewollte Richtung.
    }
  }
  return { pushed, mailed };
}

export type ProgramStepReminderResult =
  | { ok: true; prepared: number; pushed: number; mailed: number }
  | { ok: false; reason: "missing_service_role" | "prepare_failed" };

export async function runProgramStepReminders(limit = 200): Promise<ProgramStepReminderResult> {
  const client = serviceClient();
  if (!client) return { ok: false, reason: "missing_service_role" };
  const { data, error } = await client.rpc("prepare_program_step_reminders", { p_limit: limit });
  if (error) return { ok: false, reason: "prepare_failed" };
  const rows = (data ?? []) as Row[];
  return { ok: true, prepared: rows.length, ...(await deliverProgramStepMessages(rows, "program_step")) };
}
