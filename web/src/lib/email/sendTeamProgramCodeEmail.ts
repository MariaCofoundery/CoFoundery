import { PRODUCT_NAME } from "@/features/brand";

/**
 * Ein Programmcode per Mail an eine Gruenderin oder einen Gruender (03.12.2026). Jede Adresse bekommt eine eigene Mail, damit niemand
 * die anderen Adressen sieht. Die Organisation sieht die Adresse an ihrem Code (program_invite_recipients); die Mail sagt das und
 * nennt die Loeschregel (Information nach Art. 14 DSGVO).
 *
 * WAS DRINSTEHT: wer einlaedt (Name der Organisation), der Code und der Link - zur Programmseite der Organisation mit eingetragenem
 * Code, wenn sie veroeffentlicht ist, sonst direkt zum Beitritt. Und dass das Team erst dabei ist, wenn alle zugestimmt haben, und
 * vorher genau sieht, was die Organisation sehen moechte. Zweisprachig, weil die Sprache einer Person ohne Konto unbekannt ist.
 */
type Params = { recipientEmail: string; orgName: string; code: string; url: string; isProgramPage: boolean; note?: string };
type Result = { ok: true; id: string | null } | { ok: false; error: string };

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export async function sendTeamProgramCodeEmail(params: Params): Promise<Result> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  // Nicht eingerichtet ist nicht kaputt: Der Code steht dem Absender trotzdem zum Weitergeben zur Verfuegung.
  if (!apiKey) return { ok: false, error: "missing_resend_api_key" };
  if (!fromEmail) return { ok: false, error: "missing_resend_from_email" };
  const from = `${process.env.RESEND_FROM_NAME?.trim() || PRODUCT_NAME} <${fromEmail}>`;
  const org = escapeHtml(params.orgName);
  const url = escapeHtml(params.url);
  const shown = `${params.code.slice(0, 4)}-${params.code.slice(4)}`;
  const linkDe = params.isProgramPage ? "Zur Programmseite" : "Zum Programm";
  const linkEn = params.isProgramPage ? "Open the program page" : "Open the program";

  const noteHtml = params.note ? [`<p style="margin-bottom:4px"><i>Eine persönliche Nachricht von ${org}:</i></p>`, `<p style="white-space:pre-wrap;background:#f4f5fb;padding:12px 14px;border-radius:8px;margin-top:0">${escapeHtml(params.note)}</p>`] : [];
  const html = [
    `<p>Hallo,</p>`,
    ...noteHtml,
    `<p>${org} lädt euer Team über ${PRODUCT_NAME} zu seinem Programm ein.</p>`,
    `<p>Euer Programmcode: <b style="font-family:monospace;letter-spacing:.15em">${escapeHtml(shown)}</b></p>`,
    `<p><a href="${url}">${linkDe}</a>${params.isProgramPage ? " (der Code ist dort schon eingetragen)" : ""}</p>`,
    `<p>Mit dem Code legt ihr euer Team an und tretet dem Programm bei. Vorher seht ihr genau, was ${org} sehen möchte. Euer Team ist erst dabei, wenn alle im Team zugestimmt haben, und ihr könnt die Teilnahme jederzeit beenden.</p>`,
    `<p style="color:#64748b;font-size:13px">${org} hat deine Adresse eingetragen, um dir diese Einladung zu schicken, und sieht sie bei ihrem Code. Gelöscht wird sie, sobald der Code nicht mehr gilt und diese Mail 30 Tage alt ist, spätestens zum Programmende. Fragen dazu beantwortet ${org}.</p>`,
    `<hr>`,
    `<p>${org} invites your team to its program via ${PRODUCT_NAME}. Your program code: <b style="font-family:monospace">${escapeHtml(shown)}</b>. <a href="${url}">${linkEn}</a>. Before joining you see exactly what ${org} would like to see; your team only joins once everyone on it has agreed.</p>`,
    `<p style="color:#64748b;font-size:13px">${org} entered your address to send you this invitation and can see it with its code. It is deleted once the code is no longer valid and this email is 30 days old, at the latest when the program ends.</p>`,
  ].join("\n");
  const text =
    (params.note ? `Eine persönliche Nachricht von ${params.orgName}:\n${params.note}\n\n` : "") +
    `${params.orgName} lädt euer Team über ${PRODUCT_NAME} zu seinem Programm ein.\n\n` +
    `Euer Programmcode: ${shown}\n${params.url}\n\n` +
    `Mit dem Code legt ihr euer Team an und tretet dem Programm bei. Vorher seht ihr genau, was ${params.orgName} sehen möchte. ` +
    "Euer Team ist erst dabei, wenn alle im Team zugestimmt haben, und ihr könnt die Teilnahme jederzeit beenden.\n\n" +
    `${params.orgName} hat deine Adresse eingetragen, um dir diese Einladung zu schicken, und sieht sie bei ihrem Code. ` +
    "Gelöscht wird sie, sobald der Code nicht mehr gilt und diese Mail 30 Tage alt ist, spätestens zum Programmende.\n\n" +
    `${params.orgName} invites your team to its program via ${PRODUCT_NAME}. Your program code: ${shown}. ${params.url}`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [params.recipientEmail], subject: `${params.orgName}: euer Programmcode / your program code`, html, text }),
    });
    if (!response.ok) return { ok: false, error: `resend_${response.status}` };
    const data = (await response.json()) as { id?: string };
    return { ok: true, id: data.id ?? null };
  } catch {
    return { ok: false, error: "unexpected_delivery_error" };
  }
}
