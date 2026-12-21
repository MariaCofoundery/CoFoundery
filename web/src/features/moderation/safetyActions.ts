"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { createClient, getRequestUser } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
/** Nur diese beiden Seiten schicken hierher; zurueck geht es dorthin, woher das Formular kam. */
const BACK = new Set(["/moderation", "/gesperrt"]);

async function signedIn(back: string) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(back));
  return createClient();
}

function backTo(formData: FormData) {
  const back = String(formData.get("back") ?? "");
  return BACK.has(back) ? back : "/moderation";
}

function done(back: string, result: string): never {
  revalidatePath(back);
  redirect(`${back}?ergebnis=${result}`);
}

/** Anhoerung: einmal die eigene Sicht, solange die Frist laeuft. */
export async function submitModerationStatementAction(formData: FormData) {
  const back = backTo(formData);
  const client = await signedIn(back);
  const id = String(formData.get("actionId") ?? "");
  const text = String(formData.get("statement") ?? "").trim();
  if (!UUID.test(id) || text.length < 1 || text.length > 2000) done(back, "error");
  const { error } = await client.rpc("submit_moderation_statement", { p_action: id, p_statement: text });
  if (error) done(back, /hearing_closed|statement_exists/.test(error.message) ? "closed" : "error");
  done(back, "statement");
}

/** Einspruch: einmal gegen eine wirksame Sperre oder einen Ausschluss. Geht auch gesperrt. */
export async function submitModerationAppealAction(formData: FormData) {
  const back = backTo(formData);
  const client = await signedIn(back);
  const id = String(formData.get("actionId") ?? "");
  const text = String(formData.get("appeal") ?? "").trim();
  if (!UUID.test(id) || text.length < 1 || text.length > 2000) done(back, "error");
  const { error } = await client.rpc("submit_moderation_appeal", { p_action: id, p_appeal: text });
  if (error) done(back, /appeal_exists|not_possible/.test(error.message) ? "closed" : "error");
  done(back, "appeal");
}
