import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/** Was die Moderation der Person mitteilt (get_my_moderation). Ohne internen Grund und ohne Meldung. */
export type MyModerationAction = {
  id: string;
  level: number;
  kind: "notice" | "hide" | "warning" | "suspension" | "demotion" | "exclusion";
  status: "proposed" | "active" | "lifted";
  message: string | null;
  hearingUntil: string | null;
  endsAt: string | null;
  createdAt: string;
  decidedAt: string | null;
  statement: string | null;
  appeal: { createdAt: string; outcome: "upheld" | "lifted" | null; decisionMessage: string | null } | null;
  canState: boolean;
  canAppeal: boolean;
};

export type MyModeration = {
  restriction: { kind: "suspended" | "excluded"; until: string | null; actionId: string } | null;
  actions: MyModerationAction[];
  reports: { id: string; status: "open" | "closed"; createdAt: string }[];
};

const KINDS = new Set(["notice", "hide", "warning", "suspension", "demotion", "exclusion"]);
const STATUSES = new Set(["proposed", "active", "lifted"]);

type RawAction = {
  id: string; level: number; kind: string; status: string; message: string | null; hearing_until: string | null;
  ends_at: string | null; created_at: string; decided_at: string | null; statement: string | null;
  appeal: { created_at: string; outcome: string | null; decision_message: string | null } | null;
  can_state: boolean; can_appeal: boolean;
};

export function parseMyModeration(raw: unknown): MyModeration | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as {
    restriction?: { kind: string; until: string | null; action_id: string } | null;
    actions?: RawAction[];
    reports?: { id: string; status: string; created_at: string }[];
  };
  const restriction = value.restriction && (value.restriction.kind === "suspended" || value.restriction.kind === "excluded")
    ? { kind: value.restriction.kind as "suspended" | "excluded", until: value.restriction.until, actionId: value.restriction.action_id }
    : null;
  return {
    restriction,
    actions: (Array.isArray(value.actions) ? value.actions : [])
      .filter((a) => KINDS.has(a.kind) && STATUSES.has(a.status))
      .map((a) => ({
        id: a.id,
        level: a.level,
        kind: a.kind as MyModerationAction["kind"],
        status: a.status as MyModerationAction["status"],
        message: a.message,
        hearingUntil: a.hearing_until,
        endsAt: a.ends_at,
        createdAt: a.created_at,
        decidedAt: a.decided_at,
        statement: a.statement,
        appeal: a.appeal
          ? {
              createdAt: a.appeal.created_at,
              outcome: a.appeal.outcome === "upheld" || a.appeal.outcome === "lifted" ? a.appeal.outcome : null,
              decisionMessage: a.appeal.decision_message,
            }
          : null,
        canState: a.can_state === true,
        canAppeal: a.can_appeal === true,
      })),
    reports: (Array.isArray(value.reports) ? value.reports : []).map((r) => ({
      id: r.id,
      status: r.status === "closed" ? "closed" : "open",
      createdAt: r.created_at,
    })),
  };
}

export async function getMyModeration(client: SupabaseClient): Promise<MyModeration | null> {
  const { data, error } = await client.rpc("get_my_moderation");
  if (error) return null;
  return parseMyModeration(data);
}

/** Kontaktadresse ausserhalb der Plattform (Vertrauensperson, bis die zweite Person benannt ist: das allgemeine Postfach). */
export const TRUST_CONTACT_EMAIL = "hello@cofoundery.de";
