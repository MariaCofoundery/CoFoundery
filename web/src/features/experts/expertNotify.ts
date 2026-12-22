import "server-only";

import { PRODUCT_NAME } from "@/features/brand";
import { getEmailLogoUrl, getEmailPrivacyUrl } from "@/features/email/emailMessages";
import { deliverPushToUser } from "@/features/notifications/pushDelivery";
import type { AppLocale } from "@/i18n/config";
import { getNotificationRecipient } from "@/lib/email/notificationRecipient";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

/**
 * Pflicht-Mails der Tuer Fachleute (Etappe 2, Schritt 4). Abgestimmt mit Maria am 21.12.2026: Bei Anfrage, Antwort,
 * Buchung, Absage, Erinnerung und Auto-Pause laeuft niemand ins Leere. Die Mail geht deshalb ohne Abfrage der
 * Benachrichtigungs-Schalter hinaus - und sagt NUR, DASS etwas passiert ist. Nie Namen, nie Text, nie Betraege.
 * Was passiert ist, steht im Tool. Die Mitteilung aufs Handy folgt den Ruhezeiten.
 *
 * Der Hinweis in der App entsteht schon in der Datenbank. Fehler werden geschluckt: Der Vorgang steht, auch wenn die
 * Mail nicht rausgeht.
 */

export const EXPERT_MAIL_KINDS = [
  "expert_request_new",
  "expert_request_withdrawn",
  "expert_request_answered",
  "expert_request_reminder",
  "expert_request_expired",
  "expert_auto_paused",
  "expert_booking_new",
  "expert_booking_changed",
  "expert_feedback_asked",
  "expert_agreement_new",
] as const;
export type ExpertMailKind = (typeof EXPERT_MAIL_KINDS)[number];

const EXPERT_PATH = "/advisor/anbieten/anfragen";
const TEAM_PATH = "/unterstuetzung/anfragen";

/** Wohin die Mail fuehrt. "changed" geht an beide Seiten, deshalb entscheidet die Rolle. */
export function expertMailPath(kind: ExpertMailKind, role: "expert" | "team"): string {
  if (kind === "expert_auto_paused") return "/advisor/anbieten#erreichbarkeit";
  if (kind === "expert_agreement_new") return "/advisor/anbieten#vereinbarung";
  return role === "expert" ? EXPERT_PATH : TEAM_PATH;
}

type Copy = { subject: string; intro: string; cta: string; push: string; why?: string };

const COPY: Record<AppLocale, Record<ExpertMailKind, Copy> & { why: string; privacy: string }> = {
  de: {
    why: "Diese Mail bekommst du unabhängig von deinen Benachrichtigungen, weil sie zu einer laufenden Anfrage gehört. Damit niemand ins Leere läuft.",
    privacy: "Datenschutzerklärung",
    expert_request_new: { subject: "Du hast eine neue Anfrage", intro: "Ein Team hat dich über Made2Found angefragt. Schau sie dir an und antworte innerhalb von drei Werktagen, auch wenn es ein Nein ist.", cta: "Anfrage ansehen", push: "Du hast eine neue Anfrage." },
    expert_request_withdrawn: { subject: "Eine Anfrage wurde zurückgezogen", intro: "Das Team braucht die Hilfe gerade nicht mehr und hat seine Anfrage zurückgezogen. Du musst nichts weiter tun.", cta: "Anfragen öffnen", push: "Eine Anfrage wurde zurückgezogen." },
    expert_request_answered: { subject: "Auf deine Anfrage gibt es eine Antwort", intro: "Die Fachperson hat auf deine Anfrage geantwortet. Was sie geschrieben hat, liest du bei Made2Found.", cta: "Antwort lesen", push: "Auf deine Anfrage gibt es eine Antwort." },
    expert_request_reminder: { subject: "Eine Anfrage wartet auf dich", intro: "Eine Anfrage ist seit zwei Werktagen offen. Ein kurzes Ja oder Nein reicht. Wenn du gerade nicht kannst, stell dein Profil auf Pause.", cta: "Anfrage beantworten", push: "Eine Anfrage wartet auf deine Antwort." },
    expert_request_expired: { subject: "Auf deine Anfrage kam keine Antwort", intro: "Das tut uns leid. Die Fachperson hat in fünf Werktagen nicht geantwortet. Bei Made2Found findest du andere Vorschläge.", cta: "Andere Vorschläge ansehen", push: "Auf deine Anfrage kam keine Antwort." },
    expert_auto_paused: { subject: "Wir haben dein Profil pausiert", intro: "Eine Anfrage war fünf Werktage offen. Damit niemand ins Leere fragt, haben wir dein Profil pausiert. Ein Klick holt es zurück.", cta: "Profil zurückholen", push: "Wir haben dein Profil pausiert." },
    expert_booking_new: { subject: "Eine Buchung wurde eingetragen", intro: "Die Fachperson hat eine Buchung für euch eingetragen. Schau nach, ob alles stimmt.", cta: "Buchung ansehen", push: "Eine Buchung wurde eingetragen." },
    expert_booking_changed: { subject: "An einer Buchung hat sich etwas geändert", intro: "Eine Buchung wurde abgesagt, verschoben oder erstattet. Was genau, steht bei Made2Found.", cta: "Buchung ansehen", push: "An einer Buchung hat sich etwas geändert." },
    expert_feedback_asked: { subject: "Was hat euch das Paket gebracht?", intro: "Eure Buchung ist als bezahlt eingetragen. Wenn ihr mögt, schreibt in ein, zwei Sätzen, was euch das Paket konkret gebracht hat. Das hilft anderen Teams.", cta: "Rückmeldung schreiben", push: "Was hat euch das Paket gebracht?" },
    expert_agreement_new: { subject: "Es gibt eine Vereinbarung für dich", intro: "Maria hat bei Made2Found eure Vereinbarung zur Provision eingetragen. Schau sie dir an und bestätige sie mit einem Klick.", cta: "Vereinbarung ansehen", push: "Es gibt eine Vereinbarung für dich.", why: "Diese Mail bekommst du unabhängig von deinen Benachrichtigungen, weil sie deine Provision betrifft." },
  },
  en: {
    why: "You receive this email whatever your notification settings, because it belongs to an ongoing request. So that nobody is left waiting.",
    privacy: "Privacy policy",
    expert_request_new: { subject: "You have a new request", intro: "A team has sent you a request through Made2Found. Take a look and reply within three working days, even if it is a no.", cta: "View request", push: "You have a new request." },
    expert_request_withdrawn: { subject: "A request was withdrawn", intro: "The team does not need the help right now and withdrew its request. You do not need to do anything.", cta: "Open requests", push: "A request was withdrawn." },
    expert_request_answered: { subject: "There is a reply to your request", intro: "The expert has replied to your request. You can read what they wrote on Made2Found.", cta: "Read reply", push: "There is a reply to your request." },
    expert_request_reminder: { subject: "A request is waiting for you", intro: "A request has been open for two working days. A short yes or no is enough. If you cannot right now, pause your profile.", cta: "Reply to request", push: "A request is waiting for your reply." },
    expert_request_expired: { subject: "Your request did not get a reply", intro: "We are sorry. The expert did not reply within five working days. You will find other suggestions on Made2Found.", cta: "See other suggestions", push: "Your request did not get a reply." },
    expert_auto_paused: { subject: "We paused your profile", intro: "A request was open for five working days. So that nobody is left waiting, we paused your profile. One click brings it back.", cta: "Bring my profile back", push: "We paused your profile." },
    expert_booking_new: { subject: "A booking was entered", intro: "The expert entered a booking for you. Check that everything is right.", cta: "View booking", push: "A booking was entered." },
    expert_booking_changed: { subject: "Something changed in a booking", intro: "A booking was cancelled, moved or refunded. You can see the details on Made2Found.", cta: "View booking", push: "Something changed in a booking." },
    expert_feedback_asked: { subject: "What did the package give you?", intro: "Your booking is marked as paid. If you like, write a sentence or two about what the package actually gave you. It helps other teams.", cta: "Write feedback", push: "What did the package give you?" },
    expert_agreement_new: { subject: "There is an agreement for you", intro: "Maria has entered your commission agreement on Made2Found. Take a look and confirm it with one click.", cta: "View agreement", push: "There is an agreement for you.", why: "You receive this email whatever your notification settings, because it concerns your commission." },
  },
};

export function expertMailCopy(locale: AppLocale, kind: ExpertMailKind) {
  const texts = COPY[locale] ?? COPY.de;
  return { ...texts[kind], why: texts[kind].why ?? texts.why, privacy: texts.privacy };
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function expertMailHtml(locale: AppLocale, kind: ExpertMailKind, url: string) {
  const copy = expertMailCopy(locale, kind);
  const link = escapeHtml(url);
  return `<!DOCTYPE html>
<html lang="${locale}">
  <body style="margin:0;padding:0;background:#f5f5fa;font-family:Arial,sans-serif;color:#17173a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #e4e3ee;border-radius:16px;overflow:hidden;">
          <tr><td style="padding:28px 32px 0;"><img src="${escapeHtml(getEmailLogoUrl())}" alt="Made2Found" width="176" height="44" style="display:block;height:auto;width:176px;max-width:100%;" /></td></tr>
          <tr><td style="padding:24px 32px 32px;">
            <h1 style="margin:0 0 16px;font-size:24px;line-height:30px;color:#17173a;">${escapeHtml(copy.subject)}</h1>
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

/** Mail (Pflicht) und Mitteilung (wenn eingerichtet) an eine Person. */
export async function notifyExpertFlow(userId: string | null | undefined, kind: ExpertMailKind, role: "expert" | "team"): Promise<void> {
  if (!userId) return;
  const path = expertMailPath(kind, role);
  try {
    const recipient = await getNotificationRecipient(userId);
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
    if (recipient && apiKey && fromEmail) {
      const copy = expertMailCopy(recipient.locale, kind);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          from: `${process.env.RESEND_FROM_NAME?.trim() || PRODUCT_NAME} <${fromEmail}>`,
          to: [recipient.email],
          reply_to: process.env.RESEND_REPLY_TO_EMAIL?.trim() || undefined,
          subject: copy.subject,
          html: expertMailHtml(recipient.locale, kind, `${getPublicAppOrigin()}${path}`),
        }),
      });
      if (!response.ok) console.error("[experts] mail failed", { kind, status: response.status });
    }
    const copy = expertMailCopy(recipient?.locale ?? "de", kind);
    await deliverPushToUser(userId, { title: "Made2Found", body: copy.push, url: path, tag: `expert-${kind}` }, { rhythm: "immediate" });
  } catch {
    console.error("[experts] notify failed", { kind });
  }
}
