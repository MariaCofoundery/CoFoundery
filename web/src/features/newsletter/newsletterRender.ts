import { escapeHtml, renderRich, toPlain, type RichStyle } from "@/features/newsletter/newsletterMarkup";
import { safeHref, type Block, type IssueData } from "@/features/newsletter/newsletterModel";
import { SIG, signatureFooter, signatureFrame, signatureHeader, signatureTitle } from "@/lib/email/signatureMail";

/**
 * Die Mail zu einer Ausgabe. EIN Renderer fuer Vorschau, Testmail und Versand - was du in der Vorschau siehst, ist, was ankommt.
 * Tabellen und feste Farben, weil Mail-Programme weder Verlaeufe noch Spezialschriften verlaesslich kennen:
 * der Verlauf steckt hinter einer festen Hintergrundfarbe, die Schrift ist Georgia oder Arial.
 * "Hell" und "Nacht" tragen seit 28.12.2026 das Signature-Erscheinungsbild der Website (signatureMail.ts): Kopf auf dem
 * Nachthimmel mit Polarlicht, Titel mit kursivem Akzent, Fuss in Nacht. "Schlicht" bleibt das warme Papier.
 */
export type RenderContext = {
  appOrigin: string;
  imageUrl: (path: string) => string;
  unsubscribeUrl: string;
  privacyUrl: string;
  imprintUrl: string;
  logoUrl?: string;
};

type Theme = { page: string; card: string; text: string; sub: string; item: string; label: string; border: string; headerFallback: string };
const THEMES: Record<IssueData["look"], Theme> = {
  light: { page: SIG.paper, card: "#ffffff", text: SIG.dark, sub: SIG.body, item: SIG.paper, label: SIG.kick, border: SIG.rule, headerFallback: SIG.night2 },
  night: { page: SIG.night, card: SIG.night2, text: SIG.ink, sub: SIG.soft, item: SIG.deep, label: SIG.mint, border: "#2a2660", headerFallback: SIG.night2 },
  plain: { page: "#f3f1ea", card: "#faf9f5", text: "#1f1f1f", sub: "#55524a", item: "#efede6", label: "#7a4a1f", border: "#dedbd0", headerFallback: "#7a4a1f" },
};
const FONT_STACK = { serif: "Georgia,'Times New Roman',serif", sans: "Arial,Helvetica,sans-serif" } as const;
const KIND_PATH = { listing: "/connect/listings/", problem: "/connect/problems/" } as const;

function buttonHtml(issue: IssueData, theme: Theme, label: string, href: string): string {
  const radius = issue.buttonStyle === "round" ? "999px" : issue.buttonStyle === "square" ? "6px" : "999px";
  const outline = issue.buttonStyle === "outline";
  // Nacht wie auf der Website: weisser Knopf mit Nachtschrift; sonst die gewaehlte Akzentfarbe.
  const night = issue.look === "night";
  const bg = outline ? "transparent" : night ? "#ffffff" : issue.accent;
  const color = outline ? (night ? theme.text : issue.accent) : night ? "#0b0a24" : "#ffffff";
  const border = outline ? `2px solid ${night ? theme.text : issue.accent}` : `2px solid ${bg}`;
  const arrow = issue.look === "plain" ? "" : " &rarr;";
  return `<a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 26px;border-radius:${radius};background:${bg};border:${border};color:${color};text-decoration:none;font-weight:bold;font-size:16px;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(label)}${arrow}</a>`;
}

function blockHtml(block: Block, issue: IssueData, theme: Theme, ctx: RenderContext): string {
  const rich: RichStyle = { color: theme.text, linkColor: issue.look === "night" ? SIG.mint : issue.accent, fontSize: 16, lineHeight: 25, headingCase: issue.headingCase, headingColor: theme.text };
  switch (block.type) {
    case "text": return renderRich(block.text, rich);
    case "divider": return `<hr style="border:none;border-top:1px solid ${theme.border};margin:22px 0;">`;
    case "quote": return issue.look === "plain"
      ? `<blockquote style="margin:0 0 18px;padding:12px 16px;border-left:4px solid ${issue.accent};background:${theme.item};color:${theme.text};font-size:17px;line-height:26px;font-style:italic;">„${escapeHtml(block.text)}“${block.by ? `<br><span style="font-size:13px;font-style:normal;color:${theme.sub};">${escapeHtml(block.by)}</span>` : ""}</blockquote>`
      : `<blockquote style="margin:8px 0 24px;padding:2px 0 2px 20px;border-left:2px solid ${SIG.violet};color:${theme.text};font-family:${SIG.serif};font-size:23px;line-height:30px;font-style:italic;">${escapeHtml(block.text)}${block.by ? `<br><span style="display:inline-block;margin-top:10px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:18px;font-style:normal;color:${theme.sub};">${escapeHtml(block.by)}</span>` : ""}</blockquote>`;
    case "button": {
      const href = safeHref(block.href, ctx.appOrigin);
      return href && block.label ? `<p style="margin:6px 0 18px;">${buttonHtml(issue, theme, block.label, href)}</p>` : "";
    }
    case "image": return block.path ? `<p style="margin:0 0 18px;"><img src="${escapeHtml(ctx.imageUrl(block.path))}" alt="${escapeHtml(block.alt)}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border-radius:12px;"></p>` : "";
    case "entries": {
      if (block.items.length === 0) return "";
      const title = block.title ? `<p style="margin:0 0 8px;font-size:12px;letter-spacing:.08em;font-weight:bold;color:${theme.label};">${escapeHtml(block.title.toUpperCase())}</p>` : "";
      const rows = block.items.map((item) => `<tr><td style="padding:0 0 10px;"><a href="${escapeHtml(ctx.appOrigin + KIND_PATH[item.kind] + item.id)}" style="display:block;padding:13px 16px;border-radius:14px;background:${theme.item};color:${theme.text};text-decoration:none;font-size:16px;line-height:23px;font-weight:bold;">${escapeHtml(item.title)}</a></td></tr>`).join("");
      return `${title}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 14px;">${rows}</table>`;
    }
  }
}

/** Die festen Worte der Mail (Kopf und Fuss) je Sprache. Der Inhalt der Ausgabe steht in ihrer Sprache schon in den Bausteinen. */
const FOOTER = {
  de: { kicker: "Der Newsletter von Made2Found", name: "Aus dem Netzwerk", why: "Du bekommst diese Mail, weil du dich für „Aus dem Netzwerk“ angemeldet und per Mail bestätigt hast.", unsubscribe: "Mit einem Klick abmelden", unsubscribeShort: "Abmelden", privacy: "Datenschutz", imprint: "Impressum" },
  en: { kicker: "The Made2Found newsletter", name: "From the network", why: "You are getting this email because you signed up for “From the network” and confirmed by email.", unsubscribe: "Unsubscribe with one click", unsubscribeShort: "Unsubscribe", privacy: "Privacy", imprint: "Legal notice" },
} as const;

export function renderNewsletterHtml(issue: IssueData, ctx: RenderContext): string {
  return issue.look === "plain" ? renderPlainHtml(issue, ctx) : renderSignatureHtml(issue, ctx);
}

/** Hell und Nacht im Signature-Erscheinungsbild: Kopf auf dem Nachthimmel, Inhalt hell oder dunkel, Fuss in Nacht. */
function renderSignatureHtml(issue: IssueData, ctx: RenderContext): string {
  const theme = THEMES[issue.look];
  const font = FONT_STACK[issue.font];
  const words = FOOTER[issue.language];
  const upper = issue.headingCase === "upper";
  const logoUrl = ctx.logoUrl ?? `${ctx.appOrigin}/brand/made2found-logo-on-dark.png`;
  const header =
    issue.headerMode === "image" && issue.headerImagePath
      ? `<tr><td style="padding:0;"><img src="${escapeHtml(ctx.imageUrl(issue.headerImagePath))}" alt="${escapeHtml(issue.headerAlt)}" width="600" style="display:block;width:100%;height:auto;"></td></tr>`
      : issue.headerMode === "gradient"
        ? signatureHeader({ logoUrl, kicker: words.kicker, titleHtml: signatureTitle(words.name, SIG.ink, { upper }) })
        : `<tr><td style="padding:30px 32px 0;">${signatureTitle(words.name, theme.text, { upper, size: 28 })}</td></tr>`;
  const body = issue.blocks.map((block) => blockHtml(block, issue, theme, ctx)).join("");
  const rows = `${header}
          <tr><td style="padding:30px 32px 18px;font-family:${font};color:${theme.text};">${body}</td></tr>
          ${signatureFooter({ lines: [words.why], links: [{ label: words.unsubscribe, href: ctx.unsubscribeUrl }, { label: words.privacy, href: ctx.privacyUrl }, { label: words.imprint, href: ctx.imprintUrl }] })}`;
  return signatureFrame({ lang: issue.language, title: issue.subject, preheader: issue.preheader, page: theme.page, card: theme.card, rows });
}

function renderPlainHtml(issue: IssueData, ctx: RenderContext): string {
  const theme = THEMES[issue.look];
  const font = FONT_STACK[issue.font];
  const words = FOOTER[issue.language];
  const headerTitle = issue.headingCase === "upper" ? words.name.toUpperCase() : words.name;
  const header =
    issue.headerMode === "image" && issue.headerImagePath
      ? `<tr><td style="padding:0;"><img src="${escapeHtml(ctx.imageUrl(issue.headerImagePath))}" alt="${escapeHtml(issue.headerAlt)}" width="600" style="display:block;width:100%;height:auto;"></td></tr>`
      : issue.headerMode === "gradient"
        ? `<tr><td style="padding:26px 32px;background-color:${issue.look === "night" ? theme.headerFallback : issue.accent};background-image:linear-gradient(120deg,${issue.accent},#0a80b8);color:#ffffff;font-size:26px;line-height:32px;font-weight:bold;">${escapeHtml(headerTitle)}</td></tr>`
        : `<tr><td style="padding:26px 32px 0;color:${theme.text};font-size:24px;line-height:30px;font-weight:bold;">${escapeHtml(headerTitle)}</td></tr>`;
  const body = issue.blocks.map((block) => blockHtml(block, issue, theme, ctx)).join("");
  const footerColor = theme.sub;
  return `<!DOCTYPE html>
<html lang="${issue.language}">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escapeHtml(issue.subject)}</title></head>
  <body style="margin:0;padding:0;background:${theme.page};font-family:${font};color:${theme.text};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(issue.preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${theme.page};padding:24px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:${theme.card};border:1px solid ${theme.border};border-radius:20px;overflow:hidden;">
          ${header}
          <tr><td style="padding:26px 32px 12px;font-family:${font};">${body}</td></tr>
          <tr><td style="padding:8px 32px 28px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:19px;color:${footerColor};">
            <p style="margin:0 0 6px;">${escapeHtml(words.why)}</p>
            <p style="margin:0;"><a href="${escapeHtml(ctx.unsubscribeUrl)}" style="color:${footerColor};">${escapeHtml(words.unsubscribe)}</a> · <a href="${escapeHtml(ctx.privacyUrl)}" style="color:${footerColor};">${escapeHtml(words.privacy)}</a> · <a href="${escapeHtml(ctx.imprintUrl)}" style="color:${footerColor};">${escapeHtml(words.imprint)}</a></p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

/** Die Textfassung fuer Programme ohne Bilder und fuer die Spam-Pruefung. */
export function renderNewsletterText(issue: IssueData, ctx: RenderContext): string {
  const words = FOOTER[issue.language];
  const parts: string[] = [issue.headingCase === "upper" ? words.name.toUpperCase() : words.name, ""];
  for (const block of issue.blocks) {
    if (block.type === "text") parts.push(toPlain(block.text), "");
    else if (block.type === "quote") parts.push(`„${block.text}“${block.by ? ` – ${block.by}` : ""}`, "");
    else if (block.type === "button") { const href = safeHref(block.href, ctx.appOrigin); if (href && block.label) parts.push(`${block.label}: ${href}`, ""); }
    else if (block.type === "entries") { if (block.title) parts.push(block.title); for (const item of block.items) parts.push(`- ${item.title}: ${ctx.appOrigin}${KIND_PATH[item.kind]}${item.id}`); parts.push(""); }
    else if (block.type === "divider") parts.push("---", "");
  }
  parts.push("--", `${words.unsubscribeShort}: ${ctx.unsubscribeUrl}`, `${words.privacy}: ${ctx.privacyUrl}`, `${words.imprint}: ${ctx.imprintUrl}`);
  return parts.join("\n");
}
