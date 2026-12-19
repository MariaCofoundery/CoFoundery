"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/features/moderation/access";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const PERIODS = new Set(["30", "90", "all"]);

/** Einen Einladungslink sperren oder wieder freigeben (etwa bei Missbrauch). Nur Plattform-Admins; die Datenbank prueft es noch einmal. */
export async function adminSetInviteLinkDisabledAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const linkId = String(formData.get("linkId") ?? "");
  const period = String(formData.get("period") ?? "30");
  const back = `/admin/herkunft?zeitraum=${PERIODS.has(period) ? period : "30"}`;
  if (!UUID.test(linkId)) redirect(`${back}&ergebnis=error`);
  const { error } = await client.rpc("admin_set_invite_link_disabled", {
    p_link_id: linkId,
    p_disabled: String(formData.get("disabled") ?? "") === "1",
  });
  revalidatePath("/admin/herkunft");
  redirect(`${back}&ergebnis=${error ? "error" : "saved"}`);
}
