"use server";

import { requestPublicNewsletter } from "@/features/newsletter/publicNewsletter";
import { isCheckEvent, parseCheckState } from "@/features/frictionCheck/model";
import { countCheckEvent, sendResultMail, storeConsentedAnswers } from "@/features/frictionCheck/server";

/**
 * Oeffentliche Aktionen des Founder Friction Checks (ohne Konto).
 *  - Zaehlen: nur ein Name aus der festen Liste, nie ein Inhalt.
 *  - Statistik: nur nach ausdruecklichem Ja; nur IDs, vom Server gegen den Inhalt geprueft.
 *  - Mail/Newsletter: zwei getrennte Zustimmungen. Das Ergebnis wird aus den IDs neu gebaut und nicht gespeichert;
 *    die Newsletter-Anmeldung bekommt nur Adresse und Sprache - nie etwas aus dem Check.
 */

export async function countFrictionEventAction(event: string): Promise<void> {
  if (isCheckEvent(event)) await countCheckEvent(event);
}

export async function submitFrictionStatsAction(raw: string): Promise<boolean> {
  let parsed: unknown;
  try { parsed = JSON.parse(raw.slice(0, 4000)); } catch { return false; }
  const state = parseCheckState(parsed);
  return state ? storeConsentedAnswers(state) : false;
}

export type KeepResult = {
  status: "idle" | "done" | "pick" | "invalid" | "rate" | "error";
  result: boolean;
  newsletter: boolean;
  /** Ergebnis-Mail ist raus, obwohl der Newsletter scheiterte: nicht noch einmal schicken. */
  resultSent?: boolean;
  /** Newsletter ist angefragt, nur die Ergebnis-Mail kam nicht raus. */
  resultFailed?: boolean;
};

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

export async function keepInTouchAction(_previous: KeepResult, formData: FormData): Promise<KeepResult> {
  const wantResult = formData.get("want_result") === "on";
  const wantNewsletter = formData.get("want_newsletter") === "on";
  if (String(formData.get("website") ?? "").trim() !== "") return { status: "done", result: wantResult, newsletter: wantNewsletter }; // Programm: so tun, als ob
  if (!wantResult && !wantNewsletter) return { status: "pick", result: false, newsletter: false };
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 254);
  if (!EMAIL.test(email)) return { status: "invalid", result: wantResult, newsletter: wantNewsletter };

  const base = { result: wantResult, newsletter: wantNewsletter };

  // Der Newsletter zuerst und unabhaengig: Ein Fehler bei der Ergebnis-Mail darf die Anmeldung nie verhindern oder verdecken.
  let newsletter: "sent" | "invalid" | "rate" | "error" | "skip" = "skip";
  if (wantNewsletter) {
    newsletter = await requestPublicNewsletter(email, "de");
    if (newsletter === "invalid") return { status: "invalid", ...base };
    if (newsletter === "sent") await countCheckEvent("mail_newsletter");
  }

  let result: "sent" | "rate" | "error" | "skip" = "skip";
  if (wantResult) {
    let parsed: unknown = null;
    try { parsed = JSON.parse(String(formData.get("state") ?? "").slice(0, 4000)); } catch { parsed = null; }
    const state = parseCheckState(parsed);
    result = state ? await sendResultMail(email, state) : "error";
    if (result === "sent") await countCheckEvent("mail_result");
  }

  if (newsletter === "rate" || newsletter === "error") return { status: newsletter, ...base, resultSent: result === "sent" };
  if (result === "rate" || result === "error") {
    return newsletter === "sent" ? { status: "done", ...base, resultFailed: true } : { status: result, ...base };
  }
  return { status: "done", ...base };
}
