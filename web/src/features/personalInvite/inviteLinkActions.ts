"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Schaltet die Namensanzeige auf der Einladungsseite um (Standard an). Antwortet nur ok oder nicht ok. */
export async function setInviteNameVisibilityAction(show: boolean): Promise<{ ok: boolean }> {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user?.id) return { ok: false };
  const { error } = await client.rpc("set_my_invite_name_visibility", { p_show: show === true });
  if (error) return { ok: false };
  revalidatePath("/dashboard");
  revalidatePath("/account");
  revalidatePath("/advisor/einladen");
  return { ok: true };
}
