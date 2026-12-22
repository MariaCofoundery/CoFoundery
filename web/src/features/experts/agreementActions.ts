"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { agreementErrorResult, readPercent } from "@/features/experts/agreementModel";
import { notifyExpertFlow } from "@/features/experts/expertNotify";
import { isUuid, readDate } from "@/features/experts/requestModel";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Vereinbarung pro Fachperson (20270703120000). Maria traegt im Admin ein, beendet oder zieht zurueck; die Fachperson
 * bestaetigt. Wer was darf, prueft die Datenbank. Beim Eintragen geht die Pflicht-Mail ohne Inhalt an die Fachperson.
 */

const ADMIN = "/admin/vereinbarungen";
const OFFER = "/advisor/anbieten";

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function back(path: string, result: string, anchor = ""): never {
  revalidatePath(path);
  redirect(`${path}?ergebnis=${result}${anchor}`);
}

const personAnchor = (userId: string) => (isUuid(userId) ? `#person-${userId}` : "");

export async function adminSaveExpertAgreementAction(formData: FormData) {
  await requirePlatformAdmin();
  const client = await createClient();
  const userId = text(formData, "userId");
  const percent = readPercent(text(formData, "percent"));
  const validFrom = readDate(text(formData, "validFrom"));
  const untilRaw = text(formData, "validUntil");
  const validUntil = untilRaw ? readDate(untilRaw) : null;
  const agreedOn = readDate(text(formData, "agreedOn"));
  if (!isUuid(userId) || percent === null || !validFrom || !agreedOn || (untilRaw && !validUntil)) {
    back(ADMIN, "invalid", personAnchor(userId));
  }
  const { error } = await client.rpc("admin_save_expert_agreement", {
    p_user: userId,
    p_percent: percent,
    p_valid_from: validFrom,
    p_valid_until: validUntil,
    p_agreed_on: agreedOn,
    p_note: text(formData, "note").slice(0, 500) || null,
  });
  if (error) back(ADMIN, agreementErrorResult(error.message), personAnchor(userId));
  await notifyExpertFlow(userId, "expert_agreement_new", "expert");
  back(ADMIN, "saved", personAnchor(userId));
}

/** Beenden (letzter Tag) oder, wenn sie noch nicht begonnen hat, zurueckziehen. */
export async function adminEndExpertAgreementAction(formData: FormData) {
  await requirePlatformAdmin();
  const client = await createClient();
  const userId = text(formData, "userId");
  const lastDayRaw = text(formData, "lastDay");
  const { data, error } = await client.rpc("admin_end_expert_agreement", {
    p_agreement: text(formData, "agreementId"),
    p_last_day: lastDayRaw ? readDate(lastDayRaw) : null,
  });
  if (error) back(ADMIN, agreementErrorResult(error.message), personAnchor(userId));
  const outcome = data && typeof data === "object" && (data as { outcome?: unknown }).outcome === "withdrawn" ? "withdrawn" : "ended";
  back(ADMIN, outcome, personAnchor(userId));
}

export async function confirmExpertAgreementAction(formData: FormData) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(OFFER));
  const client = await createClient();
  const { error } = await client.rpc("confirm_expert_agreement", { p_agreement: text(formData, "agreementId") });
  back(OFFER, error ? "agreementError" : "agreementConfirmed", "#vereinbarung");
}
