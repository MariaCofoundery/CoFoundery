import { COPY, SAFETY_BANNER } from "@/features/frictionCheck/content";
import { composeResult, frictionMap, isNeutral, type CheckState } from "@/features/frictionCheck/model";
import { MAP_COLORS, MAP_GLYPHS, MAP_TINTS } from "@/features/frictionCheck/palette";
import { escapeMailHtml, SIG, signatureButton, signatureFooter, signatureFrame, signatureHeader, signatureTitle } from "@/lib/email/signatureMail";

/**
 * Die Ergebnis-Mail des Founder Friction Checks. Wird auf dem Server aus den IDs neu gebaut (nie aus Text vom Browser),
 * einmal verschickt und nicht gespeichert. Kein Tracking-Pixel, keine Links mit Antworten darin.
 */
export type ResultMailLinks = { checkUrl: string; logoUrl: string; privacyUrl: string; imprintUrl: string; date: string };

const e = escapeMailHtml;
const p = (text: string, extra = "") => `<p style="margin:0 0 14px;font-family:${SIG.sans};font-size:16px;line-height:26px;color:${SIG.body};${extra}">${e(text)}</p>`;
const label = (text: string) => `<p style="margin:0 0 8px;font-family:${SIG.sans};font-size:12px;line-height:16px;letter-spacing:.12em;text-transform:uppercase;color:${SIG.kick};">${e(text)}</p>`;
const box = (inner: string, bg: string, border: string) =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 18px;"><tr><td style="background-color:${bg};border-left:4px solid ${border};border-radius:14px;padding:18px 20px;">${inner}</td></tr></table>`;

function mapHtml(state: CheckState): string {
  const map = frictionMap(state);
  const cell = (g: (typeof map.groups)[number]) => {
    const items = g.items.length
      ? g.items.map((i) => `<p style="margin:0 0 10px;font-family:${SIG.sans};font-size:14px;line-height:20px;color:${SIG.dark};"><strong>${e(i.title)}</strong><br><span style="color:${SIG.body};">${e(i.line)}</span></p>`).join("")
      : `<p style="margin:0;font-family:${SIG.sans};font-size:13px;line-height:19px;color:${SIG.mute};">${e(COPY.result.mapEmpty)}</p>`;
    return `<td width="50%" valign="top" style="padding:6px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="background-color:${MAP_TINTS[g.id]};border-top:4px solid ${MAP_COLORS[g.id]};border-radius:12px;padding:14px 16px;">
      <p style="margin:0 0 10px;font-family:${SIG.sans};font-size:14px;line-height:18px;font-weight:bold;color:${MAP_COLORS[g.id]};"><span aria-hidden="true">${MAP_GLYPHS[g.id]}</span>&nbsp;${e(g.title)}</p>${items}</td></tr></table></td>`;
  };
  const [a, b, c, d] = map.groups;
  const skipped = map.skipped > 0 ? `<p style="margin:8px 6px 0;font-family:${SIG.sans};font-size:13px;line-height:19px;color:${SIG.mute};">${e(COPY.result.skipped(map.skipped))}</p>` : "";
  return `${label(COPY.result.mapHeading)}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 -6px;"><tr>${cell(a)}${cell(b)}</tr><tr>${cell(c)}${cell(d)}</tr></table>${skipped}`;
}

export function buildFrictionResultMail(state: CheckState, links: ResultMailLinks): { subject: string; html: string; text: string } {
  const result = composeResult(state);
  const neutral = isNeutral(state) || !result;
  const subject = "Dein Founder Friction Check";
  const lines: string[] = [`${COPY.title} · ${links.date}`, ""];
  let body = "";

  if (neutral) {
    body += `<h2 style="margin:0 0 12px;font-family:${SIG.serif};font-style:italic;font-weight:normal;font-size:26px;line-height:32px;color:${SIG.dark};">${e(COPY.neutral.heading)}</h2>`;
    body += p(COPY.neutral.body);
    body += `<ul style="margin:0 0 18px;padding-left:20px;font-family:${SIG.sans};font-size:16px;line-height:26px;color:${SIG.body};">${COPY.neutral.questions.map((q) => `<li>${e(q)}</li>`).join("")}</ul>`;
    lines.push(COPY.neutral.heading, COPY.neutral.body, ...COPY.neutral.questions.map((q) => `- ${q}`));
  } else {
    body += label(`${COPY.result.focusKicker} · ${result.title}`);
    const head = result.kern?.head ?? result.headline;
    const lead = [result.kern?.body ?? null, result.goalLead].filter((x): x is string => Boolean(x));
    body += `<h2 style="margin:0 0 14px;font-family:${SIG.serif};font-style:italic;font-weight:normal;font-size:28px;line-height:34px;color:${SIG.dark};">${e(head)}</h2>`;
    for (const text of lead) body += p(text);
    if (result.safety) body += box(p(SAFETY_BANNER, "margin:0;"), "#fff8e8", MAP_COLORS.rahmen);
    body += box(`${label(COPY.result.stepHeading)}${p(result.main.text, (result.explain ? "" : "margin:0;") + "color:" + SIG.dark + ";")}${result.explain ? p(result.explain, "margin:0;font-size:15px;") : ""}`, MAP_TINTS.klar, MAP_COLORS.klar);
    if (result.optionalExercise) body += p(`${COPY.result.optionalToggle}: ${result.optionalExercise}`, "font-size:15px;color:" + SIG.mute + ";");
    if (result.plan) {
      body += box(`${label(COPY.result.planHeading)}<p style="margin:0 0 12px;font-family:${SIG.serif};font-style:italic;font-size:20px;line-height:28px;color:${SIG.dark};">${e(result.plan.sentence)}</p><p style="margin:0;font-family:${SIG.sans};font-size:14px;line-height:21px;color:${SIG.body};"><strong>${e(COPY.result.planCheck)}</strong> ${e(result.plan.check)}</p>`, MAP_TINTS.reibung, MAP_COLORS.reibung);
    }
    body += box(`${label(COPY.result.researchHeading)}${p(result.research.text, "font-size:15px;")}<p style="margin:0;font-family:${SIG.sans};font-size:13px;line-height:19px;color:${SIG.mute};">${e(result.research.source)}</p>`, "#f5f4f9", SIG.rule);
    if (result.pattern) body += box(`${label(result.pattern.label)}${p(result.pattern.text, "margin:0;")}`, "#f5f4f9", SIG.rule);
    lines.push(`${COPY.result.focusKicker}: ${result.title}`, head, ...lead, "", `${COPY.result.stepHeading}: ${result.main.text}`, ...(result.explain ? [result.explain] : []));
    if (result.plan) lines.push("", `${COPY.result.planHeading}: ${result.plan.sentence}`, `${COPY.result.planCheck} ${result.plan.check}`);
    lines.push("", `${COPY.result.researchHeading}: ${result.research.text}`, result.research.source);
  }
  body += mapHtml(state);
  lines.push("", `${COPY.result.mapHeading}:`, ...frictionMap(state).groups.flatMap((g) => g.items.map((i) => `- ${g.title}: ${i.title} – ${i.line}`)));

  const rows = `${signatureHeader({ logoUrl: links.logoUrl, kicker: COPY.title, titleHtml: signatureTitle("Dein nächster Schritt", SIG.ink, { size: 32, accent: "Schritt" }) })}
          <tr><td style="padding:30px 32px 10px;">
            <p style="margin:0 0 20px;font-family:${SIG.sans};font-size:14px;line-height:20px;color:${SIG.mute};">${e(COPY.result.printedOn(links.date))}</p>
            ${body}
            <div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>
            ${signatureButton("Check noch einmal machen", links.checkUrl, false)}
            <p style="margin:0 0 22px;font-family:${SIG.sans};font-size:13px;line-height:20px;color:${SIG.mute};">${e(COPY.result.footer)}</p>
          </td></tr>
          ${signatureFooter({ lines: [MAIL_WHY], links: [{ label: "Datenschutz", href: links.privacyUrl }, { label: "Impressum", href: links.imprintUrl }] })}`;
  lines.push("", `Check noch einmal machen: ${links.checkUrl}`, "", COPY.result.footer, "", MAIL_WHY);
  return { subject, html: signatureFrame({ lang: "de", title: subject, preheader: neutral ? COPY.neutral.heading : result.kern?.head ?? result.headline, page: SIG.paper, card: "#ffffff", rows }), text: lines.join("\n") };
}

export const MAIL_WHY = "Diese Mail kommt einmal, weil du sie im Founder Friction Check angefordert hast. Deine Antworten haben wir dafür nicht gespeichert.";
