import type { createClient } from "@/lib/supabase/server";
import { withOrgPins, type NavPrefs, type OrgPins, type PinPage } from "@/features/navigation/workspace/workspaceNav";

/**
 * Die eigene Seitenleiste lesen (15.12.2026): Ausblenden und Reihenfolge je Person (`advisor_nav_prefs`), der Schnellzugriff je Person
 * und Organisation (`advisor_nav_org_pins`). So erscheint nach einem Wechsel der Organisation nie der Schnellzugriff einer anderen.
 * Beide Tabellen lesen nur die eigene Zeile (RLS).
 */
type Client = Awaited<ReturnType<typeof createClient>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function parseOrgPins(row: { pinned?: unknown; pinned_pages?: unknown } | null | undefined): OrgPins | null {
  if (!row) return null;
  return { pinned: Array.isArray(row.pinned) ? (row.pinned as string[]) : [], pinnedPages: Array.isArray(row.pinned_pages) ? (row.pinned_pages as PinPage[]) : [] };
}

export async function loadNavLayout(client: Client): Promise<Pick<NavPrefs, "hidden" | "order"> | null> {
  const { data } = await client.from("advisor_nav_prefs").select("hidden, item_order").maybeSingle();
  return data ? { hidden: (data.hidden as string[]) ?? [], order: (data.item_order as string[]) ?? [] } : null;
}

export async function loadOrgPins(client: Client, orgId: string | null): Promise<OrgPins | null> {
  if (!orgId || !UUID.test(orgId)) return null;
  const { data } = await client.from("advisor_nav_org_pins").select("pinned, pinned_pages").eq("org_id", orgId).maybeSingle();
  return parseOrgPins(data);
}

/** Alle eigenen Schnellzugriffe, je Organisation - die Leiste waehlt im Browser den der gewaehlten Organisation. */
export async function loadAllOrgPins(client: Client): Promise<Record<string, OrgPins>> {
  const { data } = await client.from("advisor_nav_org_pins").select("org_id, pinned, pinned_pages");
  const byOrg: Record<string, OrgPins> = {};
  for (const row of (data ?? []) as { org_id: string; pinned: unknown; pinned_pages: unknown }[]) {
    const pins = parseOrgPins(row);
    if (pins) byOrg[row.org_id] = pins;
  }
  return byOrg;
}

/** Die Leiste fuer genau eine Organisation (Einstellungsseite, Onboarding, Aktionen). */
export async function loadNavPrefsForOrg(client: Client, orgId: string | null): Promise<NavPrefs | null> {
  const [layout, pins] = await Promise.all([loadNavLayout(client), loadOrgPins(client, orgId)]);
  return withOrgPins(layout, pins);
}
