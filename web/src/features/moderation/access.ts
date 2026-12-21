import "server-only";
import { notFound } from "next/navigation";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export async function requirePlatformAdmin() {
  const { data: { user } } = await getRequestUser();
  if (!user) notFound();
  const client = await createClient();
  const { data, error } = await client.rpc("is_platform_admin");
  if (error || data !== true) notFound();
  return client;
}

/**
 * Moderation (Etappe 2, Schritt 2): Admins und Moderator:innen. Moderator:innen sehen Meldungen und eine Kurzsicht der
 * Beteiligten und loesen Stufe 1 und 2 aus; alles Weitere prueft die Datenbank (moderation_*), nicht diese Seite.
 */
export async function requireModerator() {
  const { data: { user } } = await getRequestUser();
  if (!user) notFound();
  const client = await createClient();
  const [moderator, admin] = await Promise.all([client.rpc("can_moderate"), client.rpc("is_platform_admin")]);
  if (moderator.error || moderator.data !== true) notFound();
  return { client, userId: user.id, isAdmin: admin.data === true };
}
