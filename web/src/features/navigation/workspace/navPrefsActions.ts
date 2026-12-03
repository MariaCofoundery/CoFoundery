"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { normalizePinHref, cleanPinLabel } from "@/features/navigation/workspace/pinHref";
import { MAX_PINS, NAV_ITEM_KEYS, PIN_KEYS, buildWorkspaceNav, orderedGroups, FIXED_NAV_KEYS, isWorkspacePath, type NavPrefs } from "@/features/navigation/workspace/workspaceNav";

/**
 * Die eigene Seitenleiste einrichten (20270331120000): Station ausblenden oder zeigen, nach oben oder unten schieben,
 * zuruecksetzen. Jede Handlung liest den Stand, rechnet neu und speichert ihn ueber die Datenbank (die Stationen und
 * "Heute"/"Einrichten" prueft sie). Rueckweg: die Einstellungsseite oder der Schritt im Onboarding.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function context(formData: FormData) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  const orgId = String(formData.get("orgId") ?? "");
  // Zurueck: in den Schritt im Onboarding, auf die Seite, auf der man angeheftet hat (nur eine Seite des Arbeitsbereichs), sonst die Einstellungsseite.
  const backPath = String(formData.get("backPath") ?? "");
  const pathOnly = backPath.split("?")[0];
  const back =
    formData.get("back") === "setup" && UUID.test(orgId)
      ? `/advisor/los-gehts?org=${orgId}&schritt=sidebar`
      : backPath.startsWith("/") && !backPath.startsWith("//") && !backPath.includes("\\") && isWorkspacePath(pathOnly)
        ? backPath
        : "/advisor/seitenleiste";
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(back)}`);
  const { data } = await client.from("advisor_nav_prefs").select("hidden, item_order, pinned, pinned_pages").maybeSingle();
  const prefs: NavPrefs = { hidden: (data?.hidden as string[] | undefined) ?? [], order: (data?.item_order as string[] | undefined) ?? [], pinned: (data?.pinned as string[] | undefined) ?? [], pinnedPages: (data?.pinned_pages as { href: string; label: string }[] | undefined) ?? [] };
  return { client, prefs, back, hasOrg: formData.get("hasOrg") === "1" };
}

async function save(client: Awaited<ReturnType<typeof createClient>>, prefs: NavPrefs, back: string) {
  const { error } = await client.rpc("save_advisor_nav_prefs", { p_hidden: prefs.hidden, p_order: prefs.order, p_pinned: prefs.pinned ?? [], p_pages: prefs.pinnedPages ?? [] });
  revalidatePath("/", "layout");
  // Ein Fehler wird gesagt (fehler=1), nicht verschluckt: sonst sieht es aus, als waere die Einstellung gespeichert.
  redirect(error ? `${back}${back.includes("?") ? "&" : "?"}fehler=1` : back);
}

const keyOf = (formData: FormData) => {
  const key = String(formData.get("key") ?? "");
  return (NAV_ITEM_KEYS as string[]).includes(key) ? key : null;
};

export async function toggleNavItemAction(formData: FormData) {
  const { client, prefs, back } = await context(formData);
  const key = keyOf(formData);
  if (!key || (FIXED_NAV_KEYS as string[]).includes(key)) redirect(back);
  const hidden = prefs.hidden.includes(key) ? prefs.hidden.filter((entry) => entry !== key) : [...prefs.hidden, key];
  await save(client, { ...prefs, hidden }, back);
}

export async function moveNavItemAction(formData: FormData) {
  const { client, prefs, back, hasOrg } = await context(formData);
  const key = keyOf(formData);
  if (!key) redirect(back);
  const groups = orderedGroups(buildWorkspaceNav({ hasOrg }), prefs);
  const group = groups.find((entry) => entry.items.some((item) => item.key === key));
  if (!group) redirect(back);
  const keys = group.items.map((item) => item.key as string);
  const index = keys.indexOf(key);
  const target = formData.get("dir") === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= keys.length) redirect(back);
  [keys[index], keys[target]] = [keys[target], keys[index]];
  const order = groups.flatMap((entry) => (entry === group ? keys : entry.items.map((item) => item.key as string)));
  await save(client, { ...prefs, order }, back);
}

/** Anheften oder loesen (Schnellzugriff, hoechstens drei): nur fuer die eigene Person. Ein viertes wird nicht angenommen. */
export async function togglePinAction(formData: FormData) {
  const { client, prefs, back } = await context(formData);
  const key = String(formData.get("key") ?? "");
  if (!(PIN_KEYS as string[]).includes(key)) redirect(back);
  const pinned = prefs.pinned ?? [];
  const total = pinned.length + (prefs.pinnedPages ?? []).length;
  const next = pinned.includes(key) ? pinned.filter((entry) => entry !== key) : total < MAX_PINS ? [...pinned, key] : pinned;
  await save(client, { ...prefs, pinned: next }, back);
}

/**
 * Eine einzelne Seite anheften oder loesen (Stern am Seitentitel): Adresse und Name beim Anheften. Die Adresse wird auf die stabilen Teile
 * gekuerzt und nur angenommen, wenn sie eine Seite des Arbeitsbereichs ist; hoechstens fuenf Pins zusammen mit den Eintraegen.
 */
export async function togglePagePinAction(formData: FormData) {
  const { client, prefs, back } = await context(formData);
  const href = normalizePinHref(String(formData.get("href") ?? ""));
  const label = cleanPinLabel(formData.get("label"));
  if (!href) redirect(back);
  const pages = prefs.pinnedPages ?? [];
  const on = pages.some((page) => page.href === href);
  if (!on && !label) redirect(back);
  const total = (prefs.pinned ?? []).length + pages.length;
  const next = on ? pages.filter((page) => page.href !== href) : total < MAX_PINS ? [...pages, { href, label }] : pages;
  await save(client, { ...prefs, pinnedPages: next }, back);
}

export async function resetNavPrefsAction(formData: FormData) {
  const { client, back } = await context(formData);
  await save(client, { hidden: [], order: [], pinned: [], pinnedPages: [] }, back);
}
