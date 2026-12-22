"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLegalTextKey, LEGAL_TEXT_PATHS, publishErrorResult, readConsentChoice } from "@/features/legal/legalModel";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { createClient } from "@/lib/supabase/server";

/** Rechtstexte im Admin (20270704120000): Entwurf speichern, verwerfen, veroeffentlichen. Die Datenbank prueft das Recht. */

const ADMIN = "/admin/rechtstexte";

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function back(result: string, key: string): never {
  revalidatePath(ADMIN);
  if (isLegalTextKey(key)) revalidatePath(LEGAL_TEXT_PATHS[key]);
  redirect(`${ADMIN}?ergebnis=${result}${isLegalTextKey(key) ? `#text-${key}` : ""}`);
}

export async function saveLegalDraftAction(formData: FormData) {
  await requirePlatformAdmin();
  const key = text(formData, "key");
  const body = text(formData, "body").replace(/\r\n/g, "\n");
  if (!isLegalTextKey(key)) back("error", key);
  if (!body.trim()) back("empty", key);
  const client = await createClient();
  const { error } = await client.rpc("admin_save_legal_draft", { p_key: key, p_body: body });
  back(error ? "error" : "saved", key);
}

export async function discardLegalDraftAction(formData: FormData) {
  await requirePlatformAdmin();
  const key = text(formData, "key");
  if (!isLegalTextKey(key)) back("error", key);
  const client = await createClient();
  const { error } = await client.rpc("admin_discard_legal_draft", { p_key: key });
  back(error ? "error" : "discarded", key);
}

export async function publishLegalTextAction(formData: FormData) {
  await requirePlatformAdmin();
  const key = text(formData, "key");
  if (!isLegalTextKey(key)) back("error", key);
  if (formData.get("confirm") !== "yes") back("confirmMissing", key);
  const client = await createClient();
  const { error } = await client.rpc("admin_publish_legal_text", {
    p_key: key,
    p_change_note: text(formData, "note").trim().slice(0, 300) || null,
    // Nur Nutzungsbedingungen ab Fassung 2: kleine Korrektur oder neue Zustimmung (die Datenbank verlangt die Wahl).
    p_requires_consent: key === "terms" ? readConsentChoice(formData.get("consent")) : null,
  });
  if (!error && key === "terms") revalidatePath("/dashboard");
  back(error ? publishErrorResult(error.message) : "published", key);
}
