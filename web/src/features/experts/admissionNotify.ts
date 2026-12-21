import "server-only";

import { PRODUCT_NAME } from "@/features/brand";
import { getEmailLogoUrl, getEmailPrivacyUrl } from "@/features/email/emailMessages";
import { deliverPushToUser } from "@/features/notifications/pushDelivery";
import type { AppLocale } from "@/i18n/config";
import { getNotificationRecipient } from "@/lib/email/notificationRecipient";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

/**
 * Die Nachricht "Es gibt eine Entscheidung zu deiner Aufnahme" (Etappe 2, Schritt 1).
 *
 * PFLICHT-MAIL: Sie geht ohne Abfrage der Benachrichtigungs-Schalter hinaus (anders als notifyNetwork). Das ist
 * mit Maria am 21.12.2026 so abgestimmt: Bei Anfrage, Buchung, Absage und der Entscheidung ueber die Aufnahme laeuft
 * niemand ins Leere. Sie ist deshalb so knapp wie moeglich und sagt NUR, DASS entschieden ist - nie was, nie warum.
 * Die Begruendung steht im Tool unter /advisor/anbieten.
 *
 * Die Mitteilung aufs Handy folgt den Ruhezeiten (Feierabend, "ruhig"): Sie laesst sich nicht erzwingen, und das ist
 * richtig so. Der Hinweis in der App entsteht schon in der Datenbank (admin_decide_admission).
 *
 * Fehler werden geschluckt: Die Entscheidung steht, auch wenn die Mail nicht rausgeht.
 */

const PATH = "/advisor/anbieten";

type Copy = { subject: string; preheader: string; headline: string; intro: string; cta: string; why: string; privacy: string; pushBody: string };

export function admissionDecidedCopy(locale: AppLocale): Copy {
  if (locale === "en") {
    return {
      subject: "There is a decision about your admission",
      preheader: "Take a look at Made2Found to see what happens next.",
      headline: "There is a decision about your admission",
      intro: "Maria has decided about your admission as an advisor at Made2Found. You can read what that means for you, and what happens next, in your area.",
      cta: "Open my path",
      why: "You always receive this email, whatever your notification settings, because it is about your admission.",
      privacy: "Privacy policy",
      pushBody: "There is a decision about your admission.",
    };
  }
  return {
    subject: "Es gibt eine Entscheidung zu deiner Aufnahme",
    preheader: "Schau bei Made2Found nach, wie es weitergeht.",
    headline: "Es gibt eine Entscheidung zu deiner Aufnahme",
    intro: "Maria hat über deine Aufnahme als Advisor bei Made2Found entschieden. Was das für dich heißt und wie es weitergeht, liest du in deinem Bereich.",
    cta: "Meinen Weg öffnen",
    why: "Diese Mail bekommst du unabhängig von deinen Benachrichtigungen, weil es um deine Aufnahme geht.",
    privacy: "Datenschutzerklärung",
    pushBody: "Es gibt eine Entscheidung zu deiner Aufnahme.",
  };
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function admissionDecidedHtml(locale: AppLocale, url: string) {
  const copy = admissionDecidedCopy(locale);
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

/** Mail (Pflicht) und Mitteilung (wenn eingerichtet) an die Person, ueber die entschieden wurde. */
export async function notifyAdmissionDecided(userId: string): Promise<void> {
  try {
    const recipient = await getNotificationRecipient(userId);
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
    if (recipient && apiKey && fromEmail) {
      const copy = admissionDecidedCopy(recipient.locale);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          from: `${process.env.RESEND_FROM_NAME?.trim() || PRODUCT_NAME} <${fromEmail}>`,
          to: [recipient.email],
          reply_to: process.env.RESEND_REPLY_TO_EMAIL?.trim() || undefined,
          subject: copy.subject,
          html: admissionDecidedHtml(recipient.locale, `${getPublicAppOrigin()}${PATH}`),
        }),
      });
      if (!response.ok) console.error("[admission] mail failed", { status: response.status });
    }
    const copy = admissionDecidedCopy(recipient?.locale ?? "de");
    await deliverPushToUser(userId, { title: "Made2Found", body: copy.pushBody, url: PATH, tag: "expert-admission" }, { rhythm: "immediate" });
  } catch {
    console.error("[admission] notify failed");
  }
}
