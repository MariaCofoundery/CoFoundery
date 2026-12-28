import "server-only";
import { createHmac } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PRODUCT_NAME } from "@/features/brand";
import { CONTENT_VERSION } from "@/features/frictionCheck/content";
import { statsRecord, type CheckEvent, type CheckState } from "@/features/frictionCheck/model";
import { buildFrictionResultMail } from "@/features/frictionCheck/resultMail";
import { getEmailLogoOnDarkUrl, getEmailPrivacyUrl } from "@/features/email/emailMessages";
import { toPublicAppUrl } from "@/lib/publicAppOrigin";

/**
 * Founder Friction Check auf dem Server. Alles ueber den Dienst-Schluessel; der Browser kommt nie an die Tabellen.
 * Hier wird nichts protokolliert: kein console.log mit Antworten, keine Fehlertexte mit Inhalt.
 */
function serviceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

/** Anonymer Zaehler: Name + Tag, sonst nichts. Fehler sind egal - zaehlen darf nie etwas kaputt machen. */
export async function countCheckEvent(event: CheckEvent): Promise<void> {
  const client = serviceClient();
  if (!client) return;
  await client.rpc("friction_check_count", { p_event: event }).then(() => undefined, () => undefined);
}

/** Nur nach "Ja, anonym mitzaehlen": IDs der Antworten und der Tag. Keine Person, keine Uhrzeit, keine Adresse. */
export async function storeConsentedAnswers(state: CheckState): Promise<boolean> {
  const client = serviceClient();
  if (!client) return false;
  const { data, error } = await client.rpc("friction_check_submit", { p_response: { ...statsRecord(state), content_version: CONTENT_VERSION } });
  return !error && data === true;
}

/** Pruefwert der Adresse fuer die Mailbremse: ohne Schluessel nicht umkehrbar, nach einem Tag geloescht. */
function addressCheck(email: string): string | null {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return null;
  return createHmac("sha256", `${secret}:friction-mail`).update(email).digest("hex");
}

export type ResultMailOutcome = "sent" | "rate" | "error";

export async function sendResultMail(email: string, state: CheckState): Promise<ResultMailOutcome> {
  const client = serviceClient();
  const check = addressCheck(email);
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  if (!client || !check || !apiKey || !fromEmail) return "error";
  const { data: allowed, error } = await client.rpc("friction_check_mail_allowed", { p_address_check: check });
  if (error) return "error";
  if (allowed !== true) return "rate";
  const date = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const mail = buildFrictionResultMail(state, {
    checkUrl: toPublicAppUrl("/founder-friction-check"), logoUrl: getEmailLogoOnDarkUrl(),
    privacyUrl: getEmailPrivacyUrl("de"), imprintUrl: toPublicAppUrl("/impressum"), date,
  });
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: `Maria | ${PRODUCT_NAME} <${fromEmail}>`,
      to: [email],
      reply_to: process.env.RESEND_REPLY_TO_EMAIL?.trim() || undefined,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
  }).catch(() => null);
  return response?.ok ? "sent" : "error";
}
