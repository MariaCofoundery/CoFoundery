"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getOwnPreferences } from "@/features/find/preferenceData";
import { getOwnSearchPreferences } from "@/features/discovery/discoveryData";
import { buildDiscoverySearchCriteria } from "@/features/discovery/savedSearchFromPreferences";
import { createClient } from "@/lib/supabase/server";

export async function saveDiscoverySearchAction(formData: FormData) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user?.id) redirect("/login?next=%2Fdiscovery");

  const label = String(formData.get("label") ?? "").trim();
  if (label.length < 2 || label.length > 80) {
    redirect("/discovery?mode=search&searchResult=label#search");
  }

  const preferences = await getOwnSearchPreferences(user.id).catch(() => null);
  // Die Suche wird so festgehalten, wie sie steht - nicht so, wie ein
  // Formular sie gerade mitschickt. "Deine Suche" ist der eine Ort.
  const { preferences: themen } = await getOwnPreferences(user.id);

  const { error } = await client.from("saved_searches").insert({
    user_id: user.id,
    context: "discovery",
    label,
    query: "",
    ...buildDiscoverySearchCriteria(preferences, themen),
    include_listings: false,
    include_problems: false,
  });

  if (error) {
    // Eine Suche ohne ein einziges Kriterium waere ein Abonnement auf jedes
    // neue Profil. Die Datenbank laesst sie nicht zu.
    redirect(
      `/discovery?mode=search&searchResult=${error.message.includes("not_empty") ? "empty" : "failed"}#search`
    );
  }

  revalidatePath("/discovery/searches");
  redirect("/discovery/searches?saved=created");
}

export async function setDiscoverySearchNotifyAction(formData: FormData) {
  const client = await createClient();
  const id = String(formData.get("search_id") ?? "").trim();
  const notify = String(formData.get("notify") ?? "") === "true";

  const { error } = await client.from("saved_searches").update({ notify }).eq("id", id);
  if (error) redirect("/discovery/searches?error=save");

  revalidatePath("/discovery/searches");
  redirect("/discovery/searches");
}

export async function deleteDiscoverySearchAction(formData: FormData) {
  const client = await createClient();
  const id = String(formData.get("search_id") ?? "").trim();

  const { error } = await client.from("saved_searches").delete().eq("id", id);
  if (error) redirect("/discovery/searches?error=save");

  revalidatePath("/discovery/searches");
  redirect("/discovery/searches?saved=deleted");
}
