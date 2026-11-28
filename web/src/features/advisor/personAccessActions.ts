"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Zustimmen, ablehnen, zurücknehmen.
 *
 * DREI WEGE, EINE FUNKTION IN DER DATENBANK
 * (`decide_advisor_person_access`): Es soll nicht drei Stellen geben, an denen
 * `status` gesetzt wird - eine davon wäre irgendwann die, die das Zustimmen
 * überspringt.
 *
 * WIDERRUFEN GEHT IMMER UND SOFORT. Deshalb steht der Knopf neben jedem
 * aktiven Zugang und nicht in einer Einstellung zwei Ebenen tiefer.
 */

const PATH = "/account";
const ANCHOR = "#person-access";

function done(): never {
  revalidatePath(PATH);
  redirect(`${PATH}${ANCHOR}`);
}

/** Wortlaut-Stand der Zustimmung im Protokoll (`consent_events.text_version`). Bei neuem Text hochzählen. */
const CONSENT_TEXT_VERSION = "advisor-approve-2026-11-v1";
/** Die Fristen, die die Person wählen kann. 30 Tage sind die Voreinstellung. */
const ALLOWED_DAYS = [30, 90, 180, 365];

function daysFrom(formData: FormData) {
  const days = Number(formData.get("validDays"));
  return ALLOWED_DAYS.includes(days) ? days : 30;
}

async function decide(formData: FormData, decision: "approve" | "decline" | "revoke") {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(PATH)}`);

  const grantId = String(formData.get("grantId") ?? "");
  // Wem die Zeile gehört und wer was entscheiden darf, prüft die Datenbank -
  // eine zweite Kopie dieser Regel hier wäre die erste, die ausläuft.
  if (decision === "approve") {
    // Zustimmen mit Frist in einem Schritt; die Datenbank setzt die Frist vor der Zustimmung und protokolliert beides.
    await client.rpc("approve_advisor_person_access", {
      p_grant_id: grantId,
      p_valid_days: daysFrom(formData),
      p_text_version: CONSENT_TEXT_VERSION,
    });
    done();
  }
  await client.rpc("decide_advisor_person_access", {
    p_grant_id: grantId,
    p_decision: decision,
  });
  done();
}

export async function approvePersonAccessAction(formData: FormData) {
  return decide(formData, "approve");
}

export async function declinePersonAccessAction(formData: FormData) {
  return decide(formData, "decline");
}

export async function revokePersonAccessAction(formData: FormData) {
  return decide(formData, "revoke");
}

/** Die Person verlängert einen geltenden (auch abgelaufenen) Zugang. Nur sie darf das; die Datenbank prüft es. */
export async function extendPersonAccessAction(formData: FormData) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(PATH)}`);
  await client.rpc("set_advisor_person_access_period", {
    p_grant_id: String(formData.get("grantId") ?? ""),
    p_valid_days: daysFrom(formData),
    p_text_version: CONSENT_TEXT_VERSION,
  });
  done();
}
