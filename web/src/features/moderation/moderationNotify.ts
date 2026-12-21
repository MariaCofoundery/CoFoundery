import "server-only";

import { PRODUCT_NAME } from "@/features/brand";
import { getEmailLogoUrl, getEmailPrivacyUrl } from "@/features/email/emailMessages";
import { deliverPushToUser } from "@/features/notifications/pushDelivery";
import type { AppLocale } from "@/i18n/config";
import { getNotificationRecipient } from "@/lib/email/notificationRecipient";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

/**
 * Die Nachricht "Es gibt eine Nachricht der Moderation an dich" (Etappe 2, Schritt 2).
 *
 * PFLICHT-MAIL wie bei der Aufnahme (admissionNotify.ts): ohne Abfrage der Benachrichtigungs-Schalter, weil es um
 * das eigene Konto geht und eine Anhoerung nur fair ist, wenn die Person davon erfaehrt. Sie sagt NUR, DASS es eine
 * Nachricht gibt - nie was, nie warum, nie wer gemeldet hat. Gelesen wird im Tool unter /moderation (gesperrte
 * Konten landen von dort auf /gesperrt).
 *
 * Fehler werden geschluckt: Die Massnahme steht, auch wenn die Mail nicht rausgeht. Der Hinweis in der App entsteht
 * schon in der Datenbank.
 */

const PATH = "/moderation";

type Copy = { subject: string; preheader: string; headline: string; intro: string; cta: string; why: string; privacy: string; pushBody: string };

export function moderationMessageCopy(locale: AppLocale): Copy {
  if (locale === "en") {
    return {
      subject: "There is a message from moderation for you",
      preheader: "Please take a look at Made2Found.",
      headline: "There is a message from moderation for you",
      intro: "Moderation at Made2Found has written to you. You can read the message, and reply if you'd like, in your account.",
      cta: "Read the message",
      why: "You always receive this email, whatever your notification settings, because it is about your account.",
      privacy: "Privacy policy",
      pushBody: "There is a message from moderation for you.",
    };
  }
  return {
    subject: "Es gibt eine Nachricht der Moderation an dich",
    preheader: "Schau bitte bei Made2Found nach.",
    headline: "Es gibt eine Nachricht der Moderation an dich",
    intro: "Die Moderation von Made2Found hat dir geschrieben. Die Nachricht liest du in deinem Konto, und dort kannst du auch antworten.",
    cta: "Nachricht lesen",
    why: "Diese Mail bekommst du unabhängig von deinen Benachrichtigungen, weil es um dein Konto geht.",
    privacy: "Datenschutzerklärung",
    pushBody: "Es gibt eine Nachricht der Moderation an dich.",
  };
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function moderationMessageHtml(locale: AppLocale, url: string) {
  const copy = moderationMessageCopy(locale);
  const link = escapeHtml(url);
  return `<!DOCTYPE html>
<html lang="${locale}">
  <body style="margin:0;padding:0;background:#f5f5fa;font-family:Arial,sans-serif;color:#17173a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(copy.preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #e4e3ee;border-radius:16px;overflow:hidden;">
          <tr><td style="padding:28px 32px 0;"><img src="${escapeHtml(getEmailLogoUrl())}" alt="Made2Found" width="176" height="44" style="display:block;height:auto;width:176px;max-width:100%;" /></td></tr>
          <tr><td style="padding:24px 32px 32px;">
            <h1 style="margin:0 0 16px;font-size:24px;line-height:30px;color:#17173a;">${escapeHtml(copy.headline)}</h1>
            <p style="margin:0 0 24px;font-size:16px;line-height:26px;color:#3d3c5c;">${escapeHtml(copy.intro)}</p>
            <p style="margin:0 0 28px;"><a href="${link}" style="display:inline-block;padding:13px 20px;border-radius:10px;background:#6d49e0;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;">${escapeHtml(copy.cta)}</a></p>
            <p style="margin:0 0 22px;font-size:13px;line-height:21px;color:#6b6a85;">${escapeHtml(copy.why)}</p>
            <p style="margin:0;font-size:12px;line-height:20px;color:#9998ad;"><a href="${escapeHtml(getEmailPrivacyUrl(locale))}" style="color:#9998ad;">${escapeHtml(copy.privacy)}</a></p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

/** Mail (Pflicht) und Mitteilung (wenn eingerichtet) an die Person, der die Moderation geschrieben hat. */
export async function sendModerationMail(userId: string): Promise<void> {
  try {
    const recipient = await getNotificationRecipient(userId);
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
    if (recipient && apiKey && fromEmail) {
      const copy = moderationMessageCopy(recipient.locale);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          from: `${process.env.RESEND_FROM_NAME?.trim() || PRODUCT_NAME} <${fromEmail}>`,
          to: [recipient.email],
          reply_to: process.env.RESEND_REPLY_TO_EMAIL?.trim() || undefined,
          subject: copy.subject,
          html: moderationMessageHtml(recipient.locale, `${getPublicAppOrigin()}${PATH}`),
        }),
      });
      if (!response.ok) console.error("[moderation] mail failed", { status: response.status });
    }
    const copy = moderationMessageCopy(recipient?.locale ?? "de");
    await deliverPushToUser(userId, { title: "Made2Found", body: copy.pushBody, url: PATH, tag: "moderation-message" }, { rhythm: "immediate" });
  } catch {
    console.error("[moderation] notify failed");
  }
}
