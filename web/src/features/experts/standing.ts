import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { isExpertTopic, type ExpertTopic } from "@/features/experts/topics";

export type AdvisorTier = 1 | 2 | 3;

export type AdmissionStatus = "open" | "later" | "admitted" | "direct_expert" | "declined";

/** Warum jemand gerade nicht anfragen kann (null = kann). Kommt aus public.advisor_admission_blocker. */
export type AdmissionBlocker = "not_advisor" | "founder_only" | "already_admitted" | "kodex" | "open" | "wait" | "closed" | null;

export type AdvisorStanding = {
  isAdvisor: boolean;
  tier: AdvisorTier;
  tierSince: string | null;
  blocker: AdmissionBlocker;
  kodexOk: boolean;
  pledgeOk: boolean;
  admission: {
    id: string;
    status: AdmissionStatus;
    topics: ExpertTopic[];
    createdAt: string;
    decidedAt: string | null;
    declineReason: "not_yet" | "stance" | null;
    message: string | null;
    retryAfter: string | null;
  } | null;
};

const BLOCKERS = new Set(["not_advisor", "founder_only", "already_admitted", "kodex", "open", "wait", "closed"]);
const STATUSES = new Set(["open", "later", "admitted", "direct_expert", "declined"]);

type Raw = {
  is_advisor?: boolean;
  tier?: number;
  tier_since?: string | null;
  blocker?: string | null;
  kodex_ok?: boolean;
  pledge_ok?: boolean;
  admission?: {
    id: string;
    status: string;
    topics: unknown;
    created_at: string;
    decided_at: string | null;
    decline_reason: string | null;
    message: string | null;
    retry_after: string | null;
  } | null;
};

export function parseAdvisorStanding(raw: unknown): AdvisorStanding | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Raw;
  const tier = value.tier === 2 || value.tier === 3 ? value.tier : 1;
  const admission = value.admission && STATUSES.has(value.admission.status) ? value.admission : null;
  return {
    isAdvisor: value.is_advisor === true,
    tier,
    tierSince: value.tier_since ?? null,
    blocker: value.blocker && BLOCKERS.has(value.blocker) ? (value.blocker as AdmissionBlocker) : null,
    kodexOk: value.kodex_ok === true,
    pledgeOk: value.pledge_ok === true,
    admission: admission
      ? {
          id: admission.id,
          status: admission.status as AdmissionStatus,
          topics: Array.isArray(admission.topics) ? admission.topics.filter(isExpertTopic) : [],
          createdAt: admission.created_at,
          decidedAt: admission.decided_at,
          declineReason: admission.decline_reason === "not_yet" || admission.decline_reason === "stance" ? admission.decline_reason : null,
          message: admission.message,
          retryAfter: admission.retry_after,
        }
      : null,
  };
}

/** Der eigene Stand. null bei einem Lesefehler - die Seite sagt dann ehrlich, dass es gerade nicht geht. */
export async function getMyAdvisorStanding(client: SupabaseClient): Promise<AdvisorStanding | null> {
  const { data, error } = await client.rpc("get_my_advisor_standing");
  if (error) return null;
  return parseAdvisorStanding(data);
}
