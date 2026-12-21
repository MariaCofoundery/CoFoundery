import "server-only";

import { createClient } from "@supabase/supabase-js";
import { EXPERT_MAIL_KINDS, notifyExpertFlow, type ExpertMailKind } from "@/features/experts/expertNotify";

/**
 * Taeglicher Lauf der Tuer Fachleute (20270701120000): Erinnerung nach zwei Werktagen ohne Antwort, Ablauf und
 * Auto-Pause nach fuenf. Die Regeln stehen in der Datenbank (run_expert_request_maintenance); hier gehen danach die
 * Pflicht-Mails ohne Inhalt raus. Laeuft im bestehenden Morgenlauf mit (Vercel Hobby erlaubt nur zwei Zeitplaene).
 * Die Antwort nennt nur Zahlen.
 */
export type ExpertMaintenanceResult = { ok: true; mails: number } | { ok: false; reason: "missing_service_role" | "prepare_failed" };

const TEAM_KINDS: ExpertMailKind[] = ["expert_request_expired"];

export function parseMaintenance(value: unknown): { userId: string; kind: ExpertMailKind }[] {
  return (Array.isArray(value) ? value : []).flatMap((item) => {
    const raw = item && typeof item === "object" ? (item as Record<string, unknown>) : null;
    const kind = raw?.kind;
    return raw && typeof raw.user_id === "string" && (EXPERT_MAIL_KINDS as readonly string[]).includes(String(kind))
      ? [{ userId: raw.user_id, kind: kind as ExpertMailKind }]
      : [];
  });
}

export async function runExpertRequestMaintenance(): Promise<ExpertMaintenanceResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { ok: false, reason: "missing_service_role" };
  const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await client.rpc("run_expert_request_maintenance");
  if (error) return { ok: false, reason: "prepare_failed" };
  const mails = parseMaintenance(data);
  for (const mail of mails) await notifyExpertFlow(mail.userId, mail.kind, TEAM_KINDS.includes(mail.kind) ? "team" : "expert");
  return { ok: true, mails: mails.length };
}
