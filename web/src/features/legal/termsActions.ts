"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readTermsVersion } from "@/features/legal/termsConsent";
import { safeReturnPath } from "@/features/moderation/accessGate";
import { createClient } from "@/lib/supabase/server";

const PAGE = "/nutzungsbedingungen";

/** Auf der Seite /nutzungsbedingungen zustimmen - genau der Fassung, die dort stand. */
export async function acceptTermsAction(formData: FormData) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(PAGE)}`);
  const back = safeReturnPath(formData.get("weiter"));
  const version = readTermsVersion(formData.get("termsVersion"));
  const { error } = version ? await client.rpc("accept_terms", { p_version: version }) : { error: true };
  revalidatePath("/dashboard");
  if (error) redirect(`${PAGE}?zustimmung=fehler${back ? `&weiter=${encodeURIComponent(back)}` : ""}#zustimmen`);
  redirect(back ?? `${PAGE}?zustimmung=ok#zustimmen`);
}
