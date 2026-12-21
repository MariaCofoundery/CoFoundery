import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/** Kurzsicht einer beteiligten Person (moderation_person_brief): Name, Rollen, Stufe, seit wann, wie oft gemeldet. */
export type PersonBrief = {
  userId: string;
  name: string;
  roles: string[];
  tier: number | null;
  memberSince: string | null;
  reportsAgainst: number;
  actions: number;
  restricted: boolean;
};

export type DeskReport = {
  source: "safety" | "legacy";
  id: string;
  targetKind: "profile" | "network_message" | "org_chat_message" | "package_feedback" | "conversation";
  targetId: string | null;
  category: string;
  comment: string | null;
  status: "open" | "closed";
  outcome: "no_action" | "action" | null;
  acute: boolean;
  createdAt: string;
  closedAt: string | null;
  content: string | null;
  contentHidden: boolean;
  reporter: PersonBrief | null;
  reported: PersonBrief | null;
};

export type DeskAction = {
  id: string;
  level: number;
  kind: string;
  status: "proposed" | "active" | "rejected" | "lifted";
  reason: string;
  message: string | null;
  acute: boolean;
  hearingUntil: string | null;
  endsAt: string | null;
  demoteTo: number | null;
  createdAt: string;
  decidedAt: string | null;
  createdByMe: boolean;
  createdByName: string;
  confirmedByName: string;
  statement: string | null;
  appeal: { appeal: string; createdAt: string; outcome: "upheld" | "lifted" | null; decisionMessage: string | null } | null;
  person: PersonBrief | null;
};

export type DeskModerator = { userId: string; name: string; email: string | null; since: string };

type Json = Record<string, unknown>;
const str = (value: unknown) => (typeof value === "string" ? value : null);
const num = (value: unknown) => (typeof value === "number" ? value : null);
const rows = (value: unknown): Json[] => (Array.isArray(value) ? value.filter((row): row is Json => !!row && typeof row === "object") : []);

export function parsePersonBrief(value: unknown): PersonBrief | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Json;
  const userId = str(raw.user_id);
  if (!userId) return null;
  return {
    userId,
    name: str(raw.name) ?? "",
    roles: Array.isArray(raw.roles) ? raw.roles.filter((role): role is string => typeof role === "string") : [],
    tier: num(raw.tier),
    memberSince: str(raw.member_since),
    reportsAgainst: num(raw.reports_against) ?? 0,
    actions: num(raw.actions) ?? 0,
    restricted: raw.restricted === true,
  };
}

export function parseDeskReports(value: unknown): DeskReport[] {
  return rows(value).flatMap((raw) => {
    const id = str(raw.id);
    const source = raw.source === "safety" || raw.source === "legacy" ? raw.source : null;
    if (!id || !source) return [];
    const targetKind = ["profile", "network_message", "org_chat_message", "package_feedback", "conversation"].includes(String(raw.target_kind))
      ? (raw.target_kind as DeskReport["targetKind"])
      : "conversation";
    return [{
      source,
      id,
      targetKind,
      targetId: str(raw.target_id),
      category: str(raw.category) ?? "other",
      comment: str(raw.comment),
      status: raw.status === "closed" ? "closed" : "open",
      outcome: raw.outcome === "no_action" || raw.outcome === "action" ? raw.outcome : null,
      acute: raw.acute === true,
      createdAt: str(raw.created_at) ?? "",
      closedAt: str(raw.closed_at),
      content: str(raw.content),
      contentHidden: raw.content_hidden === true,
      reporter: parsePersonBrief(raw.reporter),
      reported: parsePersonBrief(raw.reported),
    }];
  });
}

export function parseDeskActions(value: unknown): DeskAction[] {
  return rows(value).flatMap((raw) => {
    const id = str(raw.id);
    const status = ["proposed", "active", "rejected", "lifted"].includes(String(raw.status)) ? (raw.status as DeskAction["status"]) : null;
    if (!id || !status) return [];
    const appeal = raw.appeal && typeof raw.appeal === "object" ? (raw.appeal as Json) : null;
    return [{
      id,
      level: num(raw.level) ?? 0,
      kind: str(raw.kind) ?? "",
      status,
      reason: str(raw.reason) ?? "",
      message: str(raw.message),
      acute: raw.acute === true,
      hearingUntil: str(raw.hearing_until),
      endsAt: str(raw.ends_at),
      demoteTo: num(raw.demote_to),
      createdAt: str(raw.created_at) ?? "",
      decidedAt: str(raw.decided_at),
      createdByMe: raw.created_by_me === true,
      createdByName: str(raw.created_by_name) ?? "",
      confirmedByName: str(raw.confirmed_by_name) ?? "",
      statement: str(raw.statement),
      appeal: appeal
        ? {
            appeal: str(appeal.appeal) ?? "",
            createdAt: str(appeal.created_at) ?? "",
            outcome: appeal.outcome === "upheld" || appeal.outcome === "lifted" ? appeal.outcome : null,
            decisionMessage: str(appeal.decision_message),
          }
        : null,
      person: parsePersonBrief(raw.person),
    }];
  });
}

export async function loadDeskReports(client: SupabaseClient, status: "open" | "closed") {
  const { data, error } = await client.rpc("moderation_reports", { p_status: status });
  return error ? null : parseDeskReports(data);
}

export async function loadDeskActions(client: SupabaseClient) {
  const { data, error } = await client.rpc("moderation_actions_overview");
  return error ? null : parseDeskActions(data);
}

export async function loadModerators(client: SupabaseClient): Promise<DeskModerator[] | null> {
  const { data, error } = await client.rpc("admin_moderators");
  if (error) return null;
  return rows(data).flatMap((raw) => {
    const userId = str(raw.user_id);
    return userId ? [{ userId, name: str(raw.name) ?? "", email: str(raw.email), since: str(raw.since) ?? "" }] : [];
  });
}
