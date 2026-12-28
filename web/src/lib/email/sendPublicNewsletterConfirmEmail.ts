import { PRODUCT_NAME } from "@/features/brand";
import { getEmailLogoOnDarkUrl, getEmailPrivacyUrl } from "@/features/email/emailMessages";
import { signatureConfirmMail } from "@/lib/email/signatureMail";
import { publicNewsletterCopy, type PublicNewsletterLanguage } from "@/features/newsletter/publicNewsletterCopy";


const SENDER_NAME = `Maria | ${PRODUCT_NAME}`;

type Params = { recipientEmail: string; confirmUrl: string; language: PublicNewsletterLanguage };

/** Die Bestaetigungsmail der Newsletter-Anmeldung ohne Konto (Double-Opt-in). Ein Knopf, kein Tracking-Pixel. */
export function buildPublicNewsletterConfirmHtml({ confirmUrl, language }: Pick<Params, "confirmUrl" | "language">) {
  const c = publicNewsletterCopy(language).mail;
  return signatureConfirmMail({
    lang: language, title: c.subject, preheader: c.preheader, kicker: "Newsletter", headline: c.headline, intro: c.intro, cta: c.cta, confirmUrl,
    hint: c.hint, signoff: c.signoff, privacy: c.privacy, privacyUrl: getEmailPrivacyUrl(language), logoUrl: getEmailLogoOnDarkUrl(),
  });
}

export async function sendPublicNewsletterConfirmEmail(params: Params): Promise<{ ok: true } | { ok: false; error: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey) return { ok: false, error: "missing_resend_api_key" };
  if (!fromEmail) return { ok: false, error: "missing_resend_from_email" };
  const c = publicNewsletterCopy(params.language).mail;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: `${SENDER_NAME} <${fromEmail}>`,
      to: [params.recipientEmail],
      reply_to: process.env.RESEND_REPLY_TO_EMAIL?.trim() || undefined,
      subject: c.subject,
      html: buildPublicNewsletterConfirmHtml(params),
      text: `${c.headline}\n\n${c.intro}\n\n${c.cta}: ${params.confirmUrl}\n\n${c.hint}\n\n${c.signoff}`,
    }),
  });
  return response.ok ? { ok: true } : { ok: false, error: `resend_${response.status}` };
}
