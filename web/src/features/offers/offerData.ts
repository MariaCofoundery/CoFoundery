import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseAdminOffer,
  parseAdminOfferRequests,
  parseAdminOffers,
  parseMyOfferRequests,
  parseOfferDetail,
  parseOffers,
} from "@/features/offers/offerModel";
import { parseAdminFormats, parseAdminPublicRequests } from "@/features/offers/publicOfferModel";

/** Lesen fuer die Angebote von Made2Found (20270709120000). Fehler fuehren zu leeren Listen, nie zu fremden Daten. */

export async function getOffersDoorOpen(client: SupabaseClient): Promise<boolean> {
  const { data, error } = await client.rpc("get_offers_door_open");
  return !error && data === true;
}

export async function getOffers(client: SupabaseClient) {
  const { data, error } = await client.rpc("get_m2f_offers");
  return error ? [] : parseOffers(data);
}

export async function getOffer(client: SupabaseClient, slug: string) {
  const { data, error } = await client.rpc("get_m2f_offer", { p_slug: slug });
  return error ? null : parseOfferDetail(data);
}

/** Fuer das Fachleute-Profil: welche Angebote die Person leitet. */
export async function getOffersLedBy(client: SupabaseClient, userId: string): Promise<{ slug: string; title: string }[]> {
  const { data, error } = await client.rpc("get_m2f_offers_led_by", { p_user: userId });
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((item) =>
    item && typeof item === "object" && typeof item.slug === "string" && typeof item.title === "string" ? [{ slug: item.slug, title: item.title }] : [],
  );
}

export async function getMyOfferRequests(client: SupabaseClient) {
  const { data, error } = await client.rpc("get_my_m2f_offer_requests");
  return error ? [] : parseMyOfferRequests(data);
}

/** Programme, fuer die die Person anfragen darf (Koordination oder Leitung, aktiv). */
export async function getMyCoordinatedOrgs(client: SupabaseClient, userId: string): Promise<{ id: string; name: string }[]> {
  const { data: rows, error } = await client
    .from("advisor_org_members")
    .select("org_id, role, status")
    .eq("user_id", userId)
    .eq("status", "active")
    .in("role", ["owner", "coordinator"]);
  if (error || !rows?.length) return [];
  const { data: orgs } = await client.from("advisor_orgs").select("id, name").in("id", rows.map((row) => row.org_id as string));
  return (orgs ?? [])
    .filter((org) => typeof org.name === "string")
    .map((org) => ({ id: org.id as string, name: org.name as string }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function adminGetOffers(client: SupabaseClient) {
  const { data, error } = await client.rpc("admin_m2f_offers");
  return error ? null : parseAdminOffers(data);
}

export async function adminGetOffer(client: SupabaseClient, id: string) {
  const { data, error } = await client.rpc("admin_get_m2f_offer", { p_id: id });
  return error ? null : parseAdminOffer(data);
}

export async function adminGetLeadCandidates(client: SupabaseClient): Promise<{ userId: string; name: string }[]> {
  const { data, error } = await client.rpc("admin_m2f_lead_candidates");
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((item) => (item && typeof item.user_id === "string" ? [{ userId: item.user_id as string, name: typeof item.name === "string" ? item.name : "" }] : []));
}

export async function adminGetOfferRequests(client: SupabaseClient, view: "open" | "all") {
  const { data, error } = await client.rpc("admin_m2f_offer_requests", { p_view: view });
  return error ? null : parseAdminOfferRequests(data);
}

/** Formate mit Ab-Preisen fuer die oeffentliche Seite (20270710120000). */
export async function adminGetFormats(client: SupabaseClient) {
  const { data, error } = await client.rpc("admin_m2f_formats");
  return error ? null : parseAdminFormats(data);
}

/** Anfragen ohne Konto: offen (offen, im Gespraech) oder erledigt (erledigt, abgesagt). */
export async function adminGetPublicRequests(client: SupabaseClient, view: "open" | "done") {
  const { data, error } = await client.rpc("admin_m2f_public_requests", { p_view: view });
  return error ? null : parseAdminPublicRequests(data);
}
