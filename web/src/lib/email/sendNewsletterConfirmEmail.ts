import { PRODUCT_NAME } from "@/features/brand";
import { getEmailLogoOnDarkUrl, getEmailPrivacyUrl } from "@/features/email/emailMessages";
import { signatureConfirmMail } from "@/lib/email/signatureMail";
import { resolveEmailLocale, type EmailLocaleInput } from "@/features/email/emailLocale";
import { getNewsletterConfirmCopy } from "@/features/email/newsletterConfirmCopy";

const SENDER_NAME = `Maria | ${PRODUCT_NAME}`;

type Params = { recipientEmail: string; name: string | null; confirmUrl: string; locale?: EmailLocaleInput };

export function buildNewsletterConfirmHtml(params: Params) {
  const locale = resolveEmailLocale(params.locale);
  const copy = getNewsletterConfirmCopy(locale, params.name);
  return signatureConfirmMail({
    lang: copy.htmlLang, title: copy.subject, preheader: copy.preheader, kicker: "Newsletter", headline: copy.headline, intro: copy.intro, cta: copy.cta, confirmUrl: params.confirmUrl,
    hint: copy.ctaHint, signoff: copy.signoff, privacy: copy.privacy, privacyUrl: getEmailPrivacyUrl(locale), logoUrl: getEmailLogoOnDarkUrl(),
  });
}

export async function sendNewsletterConfirmEmail(params: Params): Promise<{ ok: true; id: string | null } | { ok: false; error: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey) return { ok: false, error: "missing_resend_api_key" };
  if (!fromEmail) return { ok: false, error: "missing_resend_from_email" };
  const copy = getNewsletterConfirmCopy(resolveEmailLocale(params.locale), params.name);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: `${SENDER_NAME} <${fromEmail}>`,
      to: [params.recipientEmail],
      reply_to: process.env.RESEND_REPLY_TO_EMAIL?.trim() || undefined,
      subject: copy.subject,
      html: buildNewsletterConfirmHtml(params),
    }),
  });
  if (!response.ok) return { ok: false, error: `resend_${response.status}` };
  const payload = (await response.json().catch(() => null)) as { id?: string } | null;
  return { ok: true, id: payload?.id ?? null };
}
