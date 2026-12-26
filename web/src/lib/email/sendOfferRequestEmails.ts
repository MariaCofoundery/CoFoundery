import "server-only";

import { PRODUCT_NAME } from "@/features/brand";
import { getEmailLogoUrl, getEmailPrivacyUrl } from "@/features/email/emailMessages";
import {
  offerRequestConfirmCopy,
  offerRequestTeamNotice,
  type OfferRequestChannel,
  type OfferRequestMailLanguage,
} from "@/features/offers/offerRequestMailCopy";
import { toPublicAppUrl } from "@/lib/publicAppOrigin";

/**
 * Mails rund um Workshop-Anfragen (26.12.2026, Marias Wunsch):
 *   - an das Team: sofort, wenn eine Anfrage reinkommt - nur DASS und zu welchem Workshop, nie Name, Adresse oder
 *     Nachricht (die stehen im Admin, nicht in Postfaechern);
 *   - an die anfragende Person: eine Eingangsbestaetigung. Sie enthaelt NICHTS, was im Formular eingegeben wurde -
 *     nur den Workshop-Titel aus der Datenbank. So taugt das oeffentliche Formular nicht dazu, fremden Menschen
 *     beliebigen Text zu schicken; die Datenbank begrenzt ausserdem auf 3 Anfragen je Adresse und Tag.
 * Beide sind eine Beigabe: Schlaegt der Versand fehl, ist die Anfrage trotzdem gespeichert (Fuenf-Sekunden-Grenze).
 */

type Result = { ok: true } | { ok: false; error: string };

function esc(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

async function deliver(body: Record<string, unknown>): Promise<Result> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey) return { ok: false, error: "missing_resend_api_key" };
  if (!fromEmail) return { ok: false, error: "missing_resend_from_email" };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ from: `Maria | ${PRODUCT_NAME} <${fromEmail}>`, reply_to: process.env.RESEND_REPLY_TO_EMAIL?.trim() || undefined, ...body }),
    });
    return response.ok ? { ok: true } : { ok: false, error: `resend_${response.status}` };
  } catch {
    return { ok: false, error: "resend_unavailable" };
  }
}

/** Wohin die Team-Mail geht: eigenes Postfach fuer Anfragen, sonst das Feedback-Postfach. Ohne beides: keine Mail. */
export function offerTeamRecipient(env: Record<string, string | undefined> = process.env): string | null {
  const value = env.OFFER_NOTIFICATION_EMAIL?.trim() || env.FEEDBACK_NOTIFICATION_EMAIL?.trim() || "";
  return value.includes("@") ? value : null;
}

export async function sendOfferRequestTeamNotice(params: { channel: OfferRequestChannel; offerTitle: string | null }): Promise<Result> {
  const to = offerTeamRecipient();
  if (!to) return { ok: false, error: "missing_offer_notification_email" };
  const notice = offerRequestTeamNotice({ ...params, adminUrl: toPublicAppUrl(params.channel === "public" ? "/admin/angebote/anfragen#ohne-konto" : "/admin/angebote/anfragen") });
  return deliver({ to: [to], subject: notice.subject, text: notice.text });
}

export function buildOfferRequestConfirmHtml(params: { channel: OfferRequestChannel; offerTitle: string | null; language: OfferRequestMailLanguage; canReply: boolean }) {
  const c = offerRequestConfirmCopy(params);
  const mineUrl = params.channel === "member" ? toPublicAppUrl("/unterstuetzung/anfragen") : null;
  const p = (text: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:26px;color:#334155;">${esc(text)}</p>`;
  return `<!DOCTYPE html>
<html lang="${params.language}">
  <body style="margin:0;padding:0;background:#f5f7fb;font-family:Arial,sans-serif;color:#0f172a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #e2e8f0;border-radius:24px;overflow:hidden;">
          <tr><td style="padding:28px 32px 0;"><img src="${esc(getEmailLogoUrl())}" alt="Made2Found" width="176" height="44" style="display:block;height:auto;width:176px;"></td></tr>
          <tr><td style="padding:24px 32px 32px;">
            <h1 style="margin:0 0 16px;font-size:26px;line-height:33px;color:#0f172a;">${esc(c.headline)}</h1>
            ${p(c.intro)}
            ${c.topic ? `<p style="margin:0 0 20px;padding:14px 18px;border-radius:14px;background:#f4f3fa;font-size:15px;line-height:22px;color:#17173a;"><span style="color:#64748b;">${esc(c.topicLabel)}</span><br><strong>${esc(c.topic)}</strong></p>` : ""}
            <h2 style="margin:8px 0 10px;font-size:17px;line-height:24px;color:#0f172a;">${esc(c.nextTitle)}</h2>
            <ol style="margin:0 0 20px;padding-left:20px;font-size:16px;line-height:26px;color:#334155;">${c.next.map((step) => `<li style="margin:0 0 6px;">${esc(step)}</li>`).join("")}</ol>
            ${mineUrl ? `<p style="margin:0 0 20px;"><a href="${esc(mineUrl)}" style="display:inline-block;padding:13px 22px;border-radius:999px;background:#17173a;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;">${esc(c.mineCta)}</a></p>` : ""}
            ${c.reply ? p(c.reply) : ""}
            <p style="margin:0 0 24px;font-size:16px;line-height:26px;color:#334155;white-space:pre-line;">${esc(c.signoff)}</p>
            <p style="margin:0 0 8px;font-size:13px;line-height:20px;color:#64748b;">${esc(c.notYou)}</p>
            <p style="margin:0;font-size:12px;line-height:20px;color:#94a3b8;"><a href="${esc(getEmailPrivacyUrl(params.language))}" style="color:#94a3b8;">${esc(c.privacy)}</a></p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

export async function sendOfferRequestConfirmEmail(params: { recipientEmail: string; channel: OfferRequestChannel; offerTitle: string | null; language: OfferRequestMailLanguage }): Promise<Result> {
  const canReply = Boolean(process.env.RESEND_REPLY_TO_EMAIL?.trim());
  const c = offerRequestConfirmCopy({ ...params, canReply });
  const mineUrl = params.channel === "member" ? toPublicAppUrl("/unterstuetzung/anfragen") : null;
  const text = [
    c.headline,
    "",
    c.intro,
    ...(c.topic ? ["", `${c.topicLabel}: ${c.topic}`] : []),
    "",
    c.nextTitle,
    ...c.next.map((step, i) => `${i + 1}. ${step}`),
    ...(mineUrl ? ["", `${c.mineCta}: ${mineUrl}`] : []),
    ...(c.reply ? ["", c.reply] : []),
    "",
    c.signoff,
    "",
    c.notYou,
  ].join("\n");
  return deliver({ to: [params.recipientEmail], subject: c.subject, html: buildOfferRequestConfirmHtml({ ...params, canReply }), text });
}
