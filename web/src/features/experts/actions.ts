"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { isExpertTopic, MAX_EXPERT_TOPICS } from "@/features/experts/topics";
import { getProfileBasicsRow, upsertProfileBasicsRow } from "@/features/profile/profileData";
import { normalizeProfileRoles } from "@/features/profile/profileRoles";
import { createClient, getRequestUser } from "@/lib/supabase/server";

const PAGE = "/advisor/anbieten";

async function signedInClient() {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(PAGE));
  return createClient();
}

function back(result: string): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?ergebnis=${result}`);
}

/**
 * Die Advisor-Rolle einschalten, damit man sich als Fachperson vorstellen kann (Weg von /fuer-fachleute, wenn man im
 * Einstieg nicht "Begleiten" gewaehlt hat). Die Rolle ist eine Einstellung im eigenen Profil und gibt keinen Einblick
 * in fremde Daten; die bestehenden Rollen bleiben. Ohne Profil (nur Connect) geht es ueber den Einstieg. Fuer Konten,
 * die ueber ein Programm beigetreten sind, nimmt die Datenbank die Rolle wieder heraus (guard_founder_only_roles).
 */
export async function enableAdvisorRoleAction() {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(PAGE));
  const client = await createClient();
  const existing = await getProfileBasicsRow(client, user.id).catch(() => null);
  if (!existing) redirect("/welcome/reise");
  const roles = normalizeProfileRoles([...normalizeProfileRoles(existing.roles), "advisor"]);
  const { error } = await upsertProfileBasicsRow(client, { ...existing, user_id: user.id, roles, updated_at: new Date().toISOString() });
  back(error ? "error" : "roleOn");
}

/** Den Steckbrief schicken. Die Datenbank prueft alles noch einmal (Kodex, Rolle, Wartezeit, Laengen). */
export async function requestAdmissionAction(formData: FormData) {
  const client = await signedInClient();
  const topics = [...new Set(formData.getAll("topics").map(String))].filter(isExpertTopic);
  const experience = String(formData.get("experience") ?? "").trim();
  const howIWork = String(formData.get("howIWork") ?? "").trim();
  const link = String(formData.get("link") ?? "").trim();

  if (topics.length < 1 || topics.length > MAX_EXPERT_TOPICS) back("topics");
  if ([experience, howIWork].some((text) => text.length < 20 || text.length > 1200)) back("length");
  if (link && (!/^https?:\/\/\S+$/i.test(link) || link.length > 300)) back("link");

  const { error } = await client.rpc("request_advisor_admission", {
    p_topics: topics,
    p_experience: experience,
    p_how_i_work: howIWork,
    p_link: link || null,
  });
  if (error) back(error.message?.startsWith("admission_") ? "blocked" : "error");
  back("sent");
}

export async function withdrawAdmissionAction() {
  const client = await signedInClient();
  const { error } = await client.rpc("withdraw_my_advisor_admission");
  back(error ? "error" : "withdrawn");
}

/** Die Zusage zur Erreichbarkeit. Nur mit Haken; die Datenbank laesst sie erst ab Stufe 2 zu. */
export async function acceptPledgeAction(formData: FormData) {
  const client = await signedInClient();
  if (String(formData.get("agree") ?? "") !== "yes") back("agree");
  const { error } = await client.rpc("accept_expert_pledge");
  back(error ? "error" : "pledged");
}
