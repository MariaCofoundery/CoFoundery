import { PRODUCT_NAME } from "@/features/brand";
import { resolveEmailLocale, type EmailLocaleInput } from "@/features/email/emailLocale";
import { getNewsletterWelcomeCopy } from "@/features/email/newsletterWelcomeCopy";

import { escapeMailHtml as esc, SIG, signatureButton, signatureFooter, signatureFrame, signatureHeader, signatureTitle } from "@/lib/email/signatureMail";

const SENDER_NAME = `Maria | ${PRODUCT_NAME}`;

export type WelcomeParams = {
  recipientEmail: string;
  locale?: EmailLocaleInput;
  /** Absolute Adressen, vom Aufrufer gebaut (die App-Adresse kennt nur der Server). */
  photoUrl: string;
  miaUrl: string;
  logoUrl: string;
  ctaUrl: string;
  unsubscribeUrl: string;
  privacyUrl: string;
  imprintUrl: string;
};

const p = (text: string) => `<p style="margin:0 0 16px;font-family:${SIG.sans};font-size:16px;line-height:26px;color:${SIG.body};">${esc(text)}</p>`;
const h2 = (text: string) => `<h2 style="margin:34px 0 12px;font-family:${SIG.sans};font-size:23px;line-height:28px;font-weight:bold;letter-spacing:-.02em;color:${SIG.dark};">${esc(text)}</h2>`;
const bullet = (lead: string, text: string) => `<p style="margin:0 0 10px;font-family:${SIG.sans};font-size:15px;line-height:24px;color:${SIG.body};"><span style="color:${SIG.violet};">&#9679;</span>&nbsp; <strong style="color:${SIG.dark};">${esc(lead)}</strong> ${esc(text)}</p>`;

/**
 * Die Willkommensmail im Signature-Erscheinungsbild der Website (signatureMail.ts): Kopf auf dem Nachthimmel mit Logo und
 * Titel mit kursivem Akzent, heller Inhalt, Fuss in Nacht. Tabellen und Inline-Stile, wie Mail-Programme es vertragen.
 */
export function buildNewsletterWelcomeHtml(params: WelcomeParams) {
  const copy = getNewsletterWelcomeCopy(resolveEmailLocale(params.locale));
  const rows = `${signatureHeader({ logoUrl: params.logoUrl, kicker: copy.kicker, titleHtml: signatureTitle(copy.headline, SIG.ink, { size: 32 }) })}
          <tr><td style="padding:32px 32px 12px;">
            ${p(copy.intro)}
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;background:${SIG.paper};border-radius:20px;"><tr>
              <td width="104" valign="middle" style="padding:18px 0 18px 18px;"><img src="${esc(params.photoUrl)}" alt="Maria" width="84" height="84" style="display:block;width:84px;height:84px;border-radius:42px;"></td>
              <td valign="middle" style="padding:18px 20px 18px 16px;font-family:${SIG.sans};font-size:15px;line-height:23px;color:${SIG.body};">${esc(copy.bio)}</td>
            </tr></table>
            ${h2(copy.howTitle)}
            ${copy.how.map(p).join("\n            ")}
            ${h2(copy.thenTitle)}
            ${p(copy.then)}
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:30px 0 8px;border-radius:20px;background-color:${SIG.night2};background-image:radial-gradient(360px 200px at 100% 0%,rgba(139,92,246,.45),rgba(139,92,246,0) 70%);"><tr>
              <td valign="bottom" style="padding:22px 8px 18px 22px;">
                <p style="margin:0 0 14px;font-family:${SIG.sans};font-size:13px;line-height:18px;color:${SIG.mint};">${esc(copy.learnedTitle)}</p>
                ${copy.learned.map((l) => `<p style="margin:0 0 10px;font-family:${SIG.sans};font-size:15px;line-height:23px;color:#d7d3f5;"><span style="color:${SIG.cyan};">&#9679;</span>&nbsp; <strong style="color:#ffffff;">${esc(l.lead)}</strong> ${esc(l.text)}</p>`).join("\n                ")}
              </td>
              <td width="96" valign="bottom" style="padding:0 14px 14px 0;"><img src="${esc(params.miaUrl)}" alt="Mia" width="80" style="display:block;width:80px;height:auto;border-radius:14px;"></td>
            </tr></table>
            ${h2(copy.whyTitle)}
            ${p(copy.whyIntro)}
            ${copy.areas.map((a) => bullet(a.lead, a.text)).join("\n            ")}
            ${h2(copy.expectTitle)}
            ${p(copy.expect)}
            ${signatureButton(copy.cta, params.ctaUrl, false)}
            ${p(copy.outro)}
            <p style="margin:0 0 4px;font-family:${SIG.sans};font-size:16px;line-height:26px;color:${SIG.body};">${esc(copy.bye)}</p>
            <p style="margin:0 0 26px;font-family:${SIG.serif};font-size:30px;line-height:36px;font-style:italic;color:${SIG.dark};">${esc(copy.signature)}</p>
          </td></tr>
          ${signatureFooter({ lines: [], links: [{ label: copy.unsubscribe, href: params.unsubscribeUrl }, { label: copy.privacy, href: params.privacyUrl }, { label: copy.imprint, href: params.imprintUrl }] })}`;
  return signatureFrame({ lang: copy.htmlLang, title: copy.subject, preheader: copy.preheader, page: SIG.paper, card: "#ffffff", rows });
}

/** Reiner Text fuer Mail-Programme ohne HTML. */
export function buildNewsletterWelcomeText(params: WelcomeParams) {
  const c = getNewsletterWelcomeCopy(resolveEmailLocale(params.locale));
  return [
    c.headline, "", c.intro, "", c.bio, "",
    c.howTitle, ...c.how.flatMap((t) => ["", t]), "",
    c.thenTitle, "", c.then, "",
    c.learnedTitle, ...c.learned.map((l) => `- ${l.lead} ${l.text}`), "",
    c.whyTitle, "", c.whyIntro, ...c.areas.map((a) => `- ${a.lead} ${a.text}`), "",
    c.expectTitle, "", c.expect, "", `${c.cta}: ${params.ctaUrl}`, "", c.outro, "", c.bye, c.signature, "",
    `${c.unsubscribe}: ${params.unsubscribeUrl}`,
  ].join("\n");
}

export async function sendNewsletterWelcomeEmail(params: WelcomeParams): Promise<{ ok: true; id: string | null } | { ok: false; error: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey) return { ok: false, error: "missing_resend_api_key" };
  if (!fromEmail) return { ok: false, error: "missing_resend_from_email" };
  const copy = getNewsletterWelcomeCopy(resolveEmailLocale(params.locale));
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: `${SENDER_NAME} <${fromEmail}>`,
      to: [params.recipientEmail],
      reply_to: process.env.RESEND_REPLY_TO_EMAIL?.trim() || undefined,
      subject: copy.subject,
      html: buildNewsletterWelcomeHtml(params),
      text: buildNewsletterWelcomeText(params),
      headers: { "List-Unsubscribe": `<${params.unsubscribeUrl}>` },
    }),
  });
  if (!response.ok) return { ok: false, error: `resend_${response.status}` };
  const payload = (await response.json().catch(() => null)) as { id?: string } | null;
  return { ok: true, id: payload?.id ?? null };
}
