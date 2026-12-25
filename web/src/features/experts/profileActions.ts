"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { expertErrorResult, isExpertLanguage, parseEuroInput } from "@/features/experts/packageFormat";
import { isExpertTopic } from "@/features/experts/topics";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Profil, Pause, Bedingungen und Pakete der Fachleute (Etappe 2, Schritt 3). Jede Aktion ruft genau eine
 * Datenbankfunktion; Stufe, Sperre, Fassungen und Grenzen prueft die Datenbank.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const OVERVIEW = "/advisor/anbieten";
const PROFILE = "/advisor/anbieten/profil";
const PACKAGES = "/advisor/anbieten/pakete";

async function signedIn(path: string) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(path));
  return createClient();
}

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function done(path: string, result: string, anchor = ""): never {
  revalidatePath(OVERVIEW);
  revalidatePath(path);
  redirect(`${path}?ergebnis=${result}${anchor}`);
}

export async function saveExpertProfileAction(formData: FormData) {
  const client = await signedIn(PROFILE);
  const topics = formData.getAll("topics").filter(isExpertTopic);
  const languages = formData.getAll("languages").filter(isExpertLanguage);
  const officeHours = formData.get("officeHours") === "on";
  const minutes = Number(text(formData, "officeMinutes"));
  const rhythm = text(formData, "officeRhythm");
  const { error } = await client.rpc("save_my_expert_profile", {
    p_topics: topics,
    p_helps_with: text(formData, "helpsWith"),
    p_languages: languages,
    p_office_hours: officeHours,
    p_office_minutes: officeHours && Number.isInteger(minutes) ? minutes : null,
    p_office_rhythm: officeHours ? rhythm : null,
    p_calendar_url: officeHours ? text(formData, "calendarUrl") : null,
  });
  if (error) done(PROFILE, expertErrorResult(error.message));
  // Der Steckbrief (20270708120000) haengt an der Profilzeile, darum erst danach. Leere Felder werden null.
  const { error: storyError } = await client.rpc("save_my_expert_story", {
    p_headline: text(formData, "headline"),
    p_intro: text(formData, "intro"),
    p_about: text(formData, "about"),
    p_education: text(formData, "education"),
    p_training: text(formData, "training"),
    p_experience: text(formData, "experience"),
    p_approach: text(formData, "approach"),
    p_quote: text(formData, "quote"),
  });
  if (storyError) done(PROFILE, expertErrorResult(storyError.message));
  revalidatePath("/unterstuetzung/fachleute");
  done(OVERVIEW, "profileSaved");
}

export async function setExpertPauseAction(formData: FormData) {
  const client = await signedIn(OVERVIEW);
  const paused = text(formData, "paused") === "1";
  const until = text(formData, "until");
  const { error } = await client.rpc("set_my_expert_pause", {
    p_paused: paused,
    p_until: paused && /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : null,
  });
  if (error) done(OVERVIEW, expertErrorResult(error.message), "#erreichbarkeit");
  done(OVERVIEW, paused ? "paused" : "resumed", "#erreichbarkeit");
}

export async function acceptExpertTermsAction(formData: FormData) {
  const client = await signedIn(PACKAGES);
  if (formData.get("agree") !== "yes") done(PACKAGES, "termsRequired");
  const { error } = await client.rpc("accept_expert_terms");
  done(PACKAGES, error ? expertErrorResult(error.message) : "termsAccepted");
}

/** Entwurf speichern (neues Paket oder neue Fassung). Zur Pruefung geht es danach mit einem eigenen Schritt. */
export async function savePackageAction(formData: FormData) {
  const client = await signedIn(PACKAGES);
  const packageId = text(formData, "packageId");
  const price = text(formData, "price");
  const vat = text(formData, "vatMode");
  const priceCents = price ? parseEuroInput(price) : null;
  if (price && priceCents === null) done(PACKAGES, "packageInvalid");
  const { data, error } = await client.rpc("save_my_package_draft", {
    p_package: UUID.test(packageId) ? packageId : null,
    p_title: text(formData, "title"),
    p_outcome: text(formData, "outcome"),
    p_audience: text(formData, "audience"),
    p_process: text(formData, "process"),
    p_duration: text(formData, "duration"),
    p_price_net_cents: priceCents,
    p_vat_mode: vat === "plus_vat" || vat === "small_business" ? vat : null,
    p_limits: text(formData, "limits"),
    p_topics: formData.getAll("topics").filter(isExpertTopic).slice(0, 2),
  });
  if (error) done(PACKAGES, expertErrorResult(error.message));
  const savedId = typeof data === "string" ? data : packageId;
  done(PACKAGES, "packageSaved", `#paket-${savedId}`);
}

/**
 * Kleine Schritte an einem Paket: zur Pruefung geben, zurueckholen, offline, wieder zeigen, loeschen. Die Art wird per
 * bind() an die Funktion gebunden - name/value eines Absende-Knopfs kommt bei Server-Aktionen nicht verlaesslich an.
 */
export async function packageStepAction(step: "submit" | "withdraw" | "offline" | "online" | "delete", formData: FormData) {
  const client = await signedIn(PACKAGES);
  const id = text(formData, "packageId");
  if (!UUID.test(id)) done(PACKAGES, "error");
  const { error } =
    step === "submit"
      ? await client.rpc("submit_my_package", { p_package: id })
      : step === "withdraw"
      ? await client.rpc("withdraw_my_package", { p_package: id })
      : step === "delete"
        ? await client.rpc("delete_my_package", { p_package: id })
        : await client.rpc("set_my_package_offline", { p_package: id, p_offline: step === "offline" });
  if (error) done(PACKAGES, expertErrorResult(error.message));
  const result = { submit: "packageSubmitted", withdraw: "packageWithdrawn", offline: "packageOffline", online: "packageOnline", delete: "packageDeleted" }[step];
  done(PACKAGES, result, step === "delete" ? "" : `#paket-${id}`);
}
