import { createClient } from "@/lib/supabase/server";

/**
 * Die Einladungen einer Person fuer das Dashboard - nur lesen.
 *
 * Eine einzige Abfrage mit dem normalen angemeldeten Zugang (RLS). Frueher hing hier das alte v1-Modell dran:
 * Basis- und Werte-Boegen, Bindungen und Berichtslaeufe, teils mit privilegiertem Zugang und mit Schreibzugriffen
 * beim blossen Aufrufen der Seite. Seit dem 28.12.2026 ist das weg. Nach dem Annehmen legt die Datenbank das Team an,
 * ab da fuehren Team und Arbeitsweise weiter.
 */
export type InvitationDashboardRow = {
  id: string;
  direction: "sent" | "incoming";
  status: string;
  inviterDisplayName: string | null;
  inviterEmail: string | null;
  createdAt: string;
  expiresAt: string;
};

type InvitationSourceRow = {
  id: string;
  inviter_user_id: string;
  status: string;
  inviter_display_name: string | null;
  inviter_email: string | null;
  created_at: string;
  expires_at: string;
};

export async function getInvitationDashboardRows(): Promise<InvitationDashboardRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.id) return [];

  const email = (user.email ?? "").trim().toLowerCase();
  const filter = email
    ? `inviter_user_id.eq.${user.id},invitee_user_id.eq.${user.id},invitee_email.eq.${email}`
    : `inviter_user_id.eq.${user.id},invitee_user_id.eq.${user.id}`;
  const { data, error } = await supabase
    .from("invitations")
    .select("id, inviter_user_id, status, inviter_display_name, inviter_email, created_at, expires_at")
    .or(filter)
    .order("created_at", { ascending: false });
  if (error || !data) return [];

  return (data as InvitationSourceRow[]).map((row) => ({
    id: row.id,
    direction: row.inviter_user_id === user.id ? "sent" : "incoming",
    status: row.status,
    inviterDisplayName: row.inviter_display_name ?? null,
    inviterEmail: row.inviter_email ?? null,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  }));
}
