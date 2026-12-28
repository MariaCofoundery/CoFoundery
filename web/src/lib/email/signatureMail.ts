/**
 * Bausteine fuer Mails im Signature-Erscheinungsbild der oeffentlichen Seiten (28.12.2026): Kopf auf dem Nachthimmel
 * mit Polarlicht, Logo und Titel mit kursivem Akzentwort, darunter heller (oder dunkler) Inhalt, Fuss in Nacht.
 *
 * Mail-Programme kennen weder Spezialschriften noch verlaesslich Verlaeufe: Schibsted wird zu Arial, Instrument Serif
 * zu Georgia kursiv, und hinter jedem Verlauf steht eine feste Hintergrundfarbe. Nur Tabellen und Inline-Stile.
 */
export const SIG = {
  night: "#06051a", night2: "#0d0b2b", deep: "#17144a", ink: "#f2f0ff", soft: "#b9b4e0", dim: "#8f8ab8",
  cyan: "#33c9cf", violet: "#8b5cf6", mint: "#9fe9ec", paper: "#f5f4f9", dark: "#100e2c", body: "#4b4870", mute: "#6a6690", rule: "#dcd9ea", kick: "#5b3fd0",
  sans: "Arial,Helvetica,sans-serif", serif: "Georgia,'Times New Roman',serif",
} as const;

export function escapeMailHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

/** Polarlicht hinter dem Kopf; ohne Verlauf bleibt die feste Nachtfarbe. */
export const SIG_AURORA = `background-color:${SIG.night2};background-image:radial-gradient(520px 260px at 88% 0%,rgba(139,92,246,.55),rgba(139,92,246,0) 70%),radial-gradient(420px 240px at 0% 100%,rgba(51,201,207,.30),rgba(51,201,207,0) 70%);`;

/** Die feine Linie in Cyan und Violett, die auf der Seite vor jeder Brotkrume steht. */
export function signatureLine(width = 56): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0;"><tr><td width="${width}" height="2" bgcolor="${SIG.violet}" style="width:${width}px;height:2px;line-height:2px;font-size:0;background-color:${SIG.violet};background-image:linear-gradient(90deg,${SIG.cyan},${SIG.violet});">&nbsp;</td></tr></table>`;
}

/**
 * Titel mit kursivem Akzent: das letzte Wort (oder `accent`, wenn der Titel darauf endet) steht in Georgia kursiv,
 * wie "wirklich beschäftigt" auf der Blogseite. In Grossbuchstaben gibt es keinen Akzent.
 */
export function signatureTitle(title: string, color: string, options: { size?: number; accent?: string; upper?: boolean } = {}): string {
  const size = options.size ?? 34;
  const text = options.upper ? title.toUpperCase() : title;
  const base = `margin:0;font-family:${SIG.sans};font-size:${size}px;line-height:${Math.round(size * 1.08)}px;font-weight:bold;letter-spacing:-.02em;color:${color};`;
  if (options.upper) return `<h1 style="${base}">${escapeMailHtml(text)}</h1>`;
  const accent = options.accent && text.endsWith(options.accent) ? options.accent : text.includes(" ") ? text.slice(text.lastIndexOf(" ") + 1) : "";
  if (!accent) return `<h1 style="${base}">${escapeMailHtml(text)}</h1>`;
  const before = text.slice(0, text.length - accent.length).trimEnd();
  return `<h1 style="${base}">${escapeMailHtml(before)} <em style="font-family:${SIG.serif};font-style:italic;font-weight:normal;letter-spacing:0;">${escapeMailHtml(accent)}</em></h1>`;
}

/** Kopf: Logo (helle Fassung fuer dunklen Grund), Linie und Kicker, Titel. */
export function signatureHeader({ logoUrl, kicker, titleHtml }: { logoUrl: string; kicker: string; titleHtml: string }): string {
  return `<tr><td bgcolor="${SIG.night2}" style="${SIG_AURORA}padding:28px 32px 34px;">
            <img src="${escapeMailHtml(logoUrl)}" alt="Made2Found" width="148" height="37" style="display:block;width:148px;height:auto;border:0;">
            <table role="presentation" cellspacing="0" cellpadding="0" style="margin:34px 0 16px;"><tr><td valign="middle" style="padding-right:12px;">${signatureLine(36)}</td><td valign="middle" style="font-family:${SIG.sans};font-size:13px;line-height:18px;color:${SIG.mint};">${escapeMailHtml(kicker)}</td></tr></table>
            ${titleHtml}
          </td></tr>`;
}

/** Fuss in Nacht: warum diese Mail kommt, Abmelden, Datenschutz, Impressum, Marke. */
export function signatureFooter({ lines, links }: { lines: string[]; links: { label: string; href: string }[] }): string {
  const linkHtml = links.map((l) => `<a href="${escapeMailHtml(l.href)}" style="color:${SIG.ink};text-decoration:underline;">${escapeMailHtml(l.label)}</a>`).join(` &middot; `);
  return `<tr><td bgcolor="${SIG.night}" style="background-color:${SIG.night};padding:24px 32px 28px;font-family:${SIG.sans};font-size:12px;line-height:19px;color:${SIG.dim};">
            ${lines.map((line) => `<p style="margin:0 0 8px;">${escapeMailHtml(line)}</p>`).join("")}
            <p style="margin:0 0 14px;">${linkHtml}</p>
            <p style="margin:0;font-size:12px;letter-spacing:.14em;color:${SIG.soft};">MADE2FOUND &middot; <span style="font-family:${SIG.serif};font-style:italic;letter-spacing:0;text-transform:none;">from people to impact</span></p>
          </td></tr>`;
}

/** Knopf: auf dunklem Grund weiss mit Nachtschrift (wie auf der Seite), auf hellem Grund Nacht mit weisser Schrift. */
export function signatureButton(label: string, href: string, onDark: boolean): string {
  const bg = onDark ? "#ffffff" : SIG.dark;
  const color = onDark ? "#0b0a24" : "#ffffff";
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:6px 0 18px;"><tr><td bgcolor="${bg}" style="border-radius:999px;background-color:${bg};"><a href="${escapeMailHtml(href)}" style="display:inline-block;padding:14px 26px;border-radius:999px;font-family:${SIG.sans};font-size:16px;line-height:20px;font-weight:bold;color:${color};text-decoration:none;">${escapeMailHtml(label)} &rarr;</a></td></tr></table>`;
}

/** Rahmen einer ganzen Mail: Seite, Karte (600 px), Zeilen. */
export function signatureFrame({ lang, title, preheader, page, card, rows }: { lang: string; title: string; preheader: string; page: string; card: string; rows: string }): string {
  return `<!DOCTYPE html>
<html lang="${lang}">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escapeMailHtml(title)}</title></head>
  <body style="margin:0;padding:0;background:${page};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeMailHtml(preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${page};padding:24px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:${card};border-radius:22px;overflow:hidden;">
          ${rows}
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

/**
 * Bestaetigungsmail (Double-Opt-in) im Signature-Erscheinungsbild: genau zwei Links, der Knopf und der Datenschutz.
 * Pflichtmails tragen keinen Inhalt ausser der Bitte zu bestaetigen.
 */
export function signatureConfirmMail(c: { lang: string; title: string; preheader: string; kicker: string; headline: string; intro: string; cta: string; confirmUrl: string; hint: string; signoff: string; privacy: string; privacyUrl: string; logoUrl: string }): string {
  const text = (value: string, extra = "") => `<p style="margin:0 0 18px;font-family:${SIG.sans};font-size:16px;line-height:26px;color:${SIG.body};${extra}">${escapeMailHtml(value)}</p>`;
  const rows = `${signatureHeader({ logoUrl: c.logoUrl, kicker: c.kicker, titleHtml: signatureTitle(c.headline, SIG.ink, { size: 30 }) })}
          <tr><td style="padding:30px 32px 14px;">
            ${text(c.intro)}
            ${signatureButton(c.cta, c.confirmUrl, false)}
            <p style="margin:0 0 24px;font-family:${SIG.sans};font-size:14px;line-height:22px;color:${SIG.mute};">${escapeMailHtml(c.hint)}</p>
            ${text(c.signoff, "white-space:pre-line;")}
          </td></tr>
          ${signatureFooter({ lines: [], links: [{ label: c.privacy, href: c.privacyUrl }] })}`;
  return signatureFrame({ lang: c.lang, title: c.title, preheader: c.preheader, page: SIG.paper, card: "#ffffff", rows });
}
