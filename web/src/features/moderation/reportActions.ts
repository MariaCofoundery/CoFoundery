"use server";

import { redirect } from "next/navigation";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { safeReturnPath } from "@/features/moderation/accessGate";
import { isReportCategory, parseReportTarget } from "@/features/moderation/reportTarget";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Melden (Etappe 2, Schritt 2): eine Meldung anlegen. Die Datenbank prueft, dass die Person den Inhalt sehen darf,
 * nicht sich selbst meldet und nicht mehr als 20 Meldungen am Tag schickt. Wer gemeldet hat, erfaehrt die gemeldete
 * Person nie.
 */
export async function submitReportAction(formData: FormData) {
  const art = String(formData.get("art") ?? "");
  const id = String(formData.get("id") ?? "");
  const back = safeReturnPath(formData.get("zurueck"));
  const query = new URLSearchParams({ art, id });
  if (back) query.set("zurueck", back);
  const here = `/melden?${query.toString()}`;

  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/melden", { art, id, ...(back ? { zurueck: back } : {}) }));

  const target = parseReportTarget(art, id);
  const category = formData.get("category");
  if (!target) redirect(here);
  if (!isReportCategory(category)) redirect(`${here}&fehler=invalid`);
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 1000);

  const client = await createClient();
  const { error } = await client.rpc("report_content", {
    p_target_kind: target.kind,
    p_target_id: target.id,
    p_category: category,
    p_comment: comment || null,
  });
  if (error) {
    const code = /report_daily_limit/.test(error.message)
      ? "limit"
      : /report_target_unavailable/.test(error.message)
        ? "unavailable"
        : /report_invalid/.test(error.message)
          ? "invalid"
          : "error";
    redirect(`${here}&fehler=${code}`);
  }
  redirect(`${here}&gemeldet=1`);
}
