"use server";

import { redirect } from "next/navigation";
import { safeReturnPath } from "@/features/moderation/accessGate";
import { normalizeNextPath } from "@/features/auth/authRedirects";
import { programEntryFromPath } from "@/features/auth/betaAccess";
import { KODEX_TEXT_VERSION } from "@/features/kodex/kodex";
import { readTermsVersion } from "@/features/legal/termsConsent";
import { normalizeInviteCode } from "@/features/personalInvite/inviteCode";
import { completeJourneyAction } from "@/features/profile/journey/journeyActions";
import { createClient } from "@/lib/supabase/server";

const BACK = "/welcome/reise";

/** Zurueck auf die Reise - mit demselben Ziel und derselben Rollenangabe wie vorher. */
function backToJourney(formData: FormData, error?: string) {
  const params = new URLSearchParams();
  const next = normalizeNextPath(String(formData.get("next") ?? ""));
  if (next !== "/dashboard") params.set("next", next);
  if (String(formData.get("intent") ?? "") === "advisor") params.set("intent", "advisor");
  if (String(formData.get("classic") ?? "") === "1") params.set("classic", "1");
  if (error) params.set("error", error);
  const query = params.toString();
  return `${BACK}${query ? `?${query}` : ""}`;
}

/**
 * Nutzungsbedingungen mit demselben Klick (20270706120000) - nur, wenn das Formular eine Fassung mitgeschickt hat, also
 * der Hinweis darauf zu sehen war. Scheitert das (etwa weil gerade eine neue Fassung erschienen ist), haelt es niemanden
 * auf: Die Karte auf der Startseite fragt spaeter noch einmal, Pflicht ist es erst bei einer Anfrage an eine Fachperson.
 */
async function acceptTermsFromForm(client: Awaited<ReturnType<typeof createClient>>, formData: FormData) {
  const version = readTermsVersion(formData.get("termsVersion"));
  if (version) await client.rpc("accept_terms", { p_version: version });
}

async function currentUser() {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  return { client, user };
}

/**
 * Den Kodex bestaetigen (eigener Schritt fuer alle, die nicht ueber ein Programm kommen). Wer ueber die Einladung einer
 * Organisation kommt (Advisor), hat damit auch seine Herkunft (Programm, Accelerator oder Hochschule) und wird nicht
 * noch einmal gefragt - die Datenbank ueberschreibt eine vorhandene Herkunft nie.
 */
export async function acceptKodexAction(formData: FormData) {
  const { client, user } = await currentUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(BACK)}`);

  const { error } = await client.rpc("accept_community_code", { p_text_version: KODEX_TEXT_VERSION });
  if (error) redirect(backToJourney(formData, "kodex"));
  await acceptTermsFromForm(client, formData);

  if (programEntryFromPath(normalizeNextPath(String(formData.get("next") ?? "")))) {
    // Scheitert das, bleibt die Frage nach der Herkunft eben stehen - kein Grund, die Person aufzuhalten.
    await client.rpc("set_my_signup_source", { p_source: "program" });
  }
  redirect(backToJourney(formData));
}

/**
 * Programm-Einstieg (Programmcode oder Teamlink, 20.12.2026 mit Maria): Begruessung, Name und Kodex auf EINER Seite statt
 * erst der Kodex und dann die Begruessung. Der Kodex wird trotzdem fuer sich festgehalten (accept_community_code) - er
 * ist keine Zustimmung zum Programm; was das Programm sieht, entscheidet die Person erst auf der naechsten Seite.
 * Die Herkunft ist "Programm"; eine vorhandene ueberschreibt die Datenbank nie. Danach derselbe Abschluss wie bisher.
 */
export async function completeProgramEntryAction(formData: FormData) {
  const { client, user } = await currentUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(BACK)}`);

  if (String(formData.get("kodex") ?? "") === "1") {
    const { error } = await client.rpc("accept_community_code", { p_text_version: KODEX_TEXT_VERSION });
    if (error) redirect(backToJourney(formData, "kodex"));
  }
  await acceptTermsFromForm(client, formData);
  // Scheitert das, ist es kein Grund, die Person aufzuhalten.
  await client.rpc("set_my_signup_source", { p_source: "program" });
  return completeJourneyAction(formData);
}

/** Den Kodex auf der Seite /kodex bestaetigen (bestehende Konten, Hinweiskarte auf der Startseite). */
export async function acceptKodexOnPageAction(formData?: FormData) {
  const { client, user } = await currentUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent("/kodex")}`);
  // Kam die Person ueber die Kodex-Pflicht (?weiter=), geht es nach der Bestaetigung dorthin zurueck.
  const back = safeReturnPath(formData?.get("weiter"));
  const { error } = await client.rpc("accept_community_code", { p_text_version: KODEX_TEXT_VERSION });
  if (error) redirect(`/kodex?status=error${back ? `&weiter=${encodeURIComponent(back)}` : ""}`);
  redirect(back ?? "/kodex?status=accepted");
}

const SOURCES = new Set(["invite", "podcast", "newsletter_blog", "program", "event", "search", "social", "other"]);

/** Die freiwillige Antwort auf "Wie bist du zu Made2Found gekommen?". Bei "Eine Person hat mich eingeladen" ist ein Code erlaubt. */
export async function saveSignupSourceAction(formData: FormData) {
  const { client, user } = await currentUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(BACK)}`);

  const source = String(formData.get("source") ?? "");
  if (!SOURCES.has(source)) redirect(backToJourney(formData, "source"));
  const code = source === "invite" ? normalizeInviteCode(String(formData.get("inviteCode") ?? "")) : null;

  // Scheitert das Speichern, ist das keine Sackgasse: Die Frage ist freiwillig, die Reise geht weiter.
  await client.rpc("set_my_signup_source", { p_source: source, p_code: code });
  redirect(backToJourney(formData));
}

/** "Ueberspringen": wird als Antwort gespeichert und nie wieder gefragt. */
export async function skipSignupSourceAction(formData: FormData) {
  const { client, user } = await currentUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(BACK)}`);
  await client.rpc("set_my_signup_source", { p_source: "skipped" });
  redirect(backToJourney(formData));
}
