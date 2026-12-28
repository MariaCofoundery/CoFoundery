import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExpertStory } from "@/features/experts/story";

/**
 * Profil und Pakete der Fachleute (20270630120000): Lesen ueber get_my_expert_profile (eigener Stand) und
 * get_expert_profile (Ansicht; null, wenn fuer die betrachtende Person nicht sichtbar).
 */

export type HiddenReason = "no_profile" | "no_role" | "tier" | "pledge" | "paused" | "restricted" | "gate";
const HIDDEN_REASONS: HiddenReason[] = ["no_profile", "no_role", "tier", "pledge", "paused", "restricted", "gate"];

export type PackageVersion = {
  id: string;
  packageId: string | null;
  versionNo: number;
  state: "draft" | "review" | "approved" | "returned" | "superseded";
  title: string | null;
  outcome: string | null;
  audience: string | null;
  process: string | null;
  duration: string | null;
  priceNetCents: number | null;
  vatMode: "plus_vat" | "small_business" | null;
  limits: string | null;
  topics: string[];
  reviewNote: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
};

export type MyPackage = { id: string; offline: boolean; live: PackageVersion | null; open: PackageVersion | null };

export type ExpertProfileFields = {
  topics: string[];
  helpsWith: string;
  languages: string[];
  officeHours: boolean;
  officeMinutes: number | null;
  officeRhythm: "weekly" | "biweekly" | "monthly" | null;
  calendarUrl: string | null;
  pausedAt: string | null;
  pauseUntil: string | null;
  pauseKind: "self" | "auto" | null;
} & ExpertStory;

export type MyExpertProfile = {
  tier: number;
  termsOk: boolean;
  hiddenReasons: HiddenReason[];
  paused: boolean;
  profile: ExpertProfileFields | null;
  packages: MyPackage[];
};

export type ExpertProfileView = {
  userId: string;
  name: string;
  tier: number;
  topics: string[];
  helpsWith: string;
  languages: string[];
  officeHours: { minutes: number; rhythm: "weekly" | "biweekly" | "monthly"; calendarUrl: string } | null;
  paused: boolean;
  preview: boolean;
  hiddenReasons: HiddenReason[];
  packages: PackageVersion[];
  /** Gehoert zum Team von Made2Found (platform_admins) - steht offen am Profil. */
  platformTeam: boolean;
} & ExpertStory;

type Json = Record<string, unknown>;
const str = (value: unknown) => (typeof value === "string" ? value : null);
const num = (value: unknown) => (typeof value === "number" ? value : null);
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const reasons = (value: unknown) => strings(value).filter((item): item is HiddenReason => (HIDDEN_REASONS as string[]).includes(item));
const rhythm = (value: unknown) => (value === "weekly" || value === "biweekly" || value === "monthly" ? value : null);

export function parsePackageVersion(value: unknown): PackageVersion | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Json;
  const id = str(raw.id);
  if (!id) return null;
  const state = ["draft", "review", "approved", "returned", "superseded"].includes(String(raw.state))
    ? (raw.state as PackageVersion["state"])
    : "approved";
  return {
    id,
    packageId: str(raw.package_id),
    versionNo: num(raw.version_no) ?? 1,
    state,
    title: str(raw.title),
    outcome: str(raw.outcome),
    audience: str(raw.audience),
    process: str(raw.process),
    duration: str(raw.duration),
    priceNetCents: num(raw.price_net_cents),
    vatMode: raw.vat_mode === "plus_vat" || raw.vat_mode === "small_business" ? raw.vat_mode : null,
    limits: str(raw.limits),
    topics: strings(raw.topics),
    reviewNote: str(raw.review_note),
    submittedAt: str(raw.submitted_at),
    reviewedAt: str(raw.reviewed_at),
  };
}

function parseMyExpertProfile(value: unknown): MyExpertProfile | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Json;
  const profile = raw.profile && typeof raw.profile === "object" ? (raw.profile as Json) : null;
  return {
    tier: num(raw.tier) ?? 1,
    termsOk: raw.terms_ok === true,
    hiddenReasons: reasons(raw.hidden_reasons),
    paused: raw.paused === true,
    profile: profile
      ? {
          topics: strings(profile.topics),
          helpsWith: str(profile.helps_with) ?? "",
          languages: strings(profile.languages),
          officeHours: profile.office_hours === true,
          officeMinutes: num(profile.office_minutes),
          officeRhythm: rhythm(profile.office_rhythm),
          calendarUrl: str(profile.calendar_url),
          pausedAt: str(profile.paused_at),
          pauseUntil: str(profile.pause_until),
          pauseKind: profile.pause_kind === "self" || profile.pause_kind === "auto" ? profile.pause_kind : null,
          headline: str(profile.headline),
          intro: str(profile.intro),
          about: str(profile.about),
          education: str(profile.background_education),
          training: str(profile.background_training),
          experience: str(profile.background_experience),
          approach: str(profile.background_approach),
          quote: str(profile.quote),
        }
      : null,
    packages: (Array.isArray(raw.packages) ? raw.packages : []).flatMap((item) => {
      const pkg = item && typeof item === "object" ? (item as Json) : null;
      const id = pkg ? str(pkg.id) : null;
      return pkg && id ? [{ id, offline: pkg.offline === true, live: parsePackageVersion(pkg.live), open: parsePackageVersion(pkg.open) }] : [];
    }),
  };
}

function parseExpertProfileView(value: unknown): ExpertProfileView | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Json;
  const userId = str(raw.user_id);
  if (!userId) return null;
  const office = raw.office_hours && typeof raw.office_hours === "object" ? (raw.office_hours as Json) : null;
  const officeRhythm = office ? rhythm(office.rhythm) : null;
  const officeMinutes = office ? num(office.minutes) : null;
  const officeUrl = office ? str(office.calendar_url) : null;
  const background = raw.background && typeof raw.background === "object" ? (raw.background as Json) : {};
  return {
    userId,
    name: str(raw.name) ?? "",
    tier: num(raw.tier) ?? 1,
    topics: strings(raw.topics),
    helpsWith: str(raw.helps_with) ?? "",
    languages: strings(raw.languages),
    officeHours: officeRhythm && officeMinutes && officeUrl?.startsWith("https://") ? { minutes: officeMinutes, rhythm: officeRhythm, calendarUrl: officeUrl } : null,
    headline: str(raw.headline),
    intro: str(raw.intro),
    about: str(raw.about),
    education: str(background.education),
    training: str(background.training),
    experience: str(background.experience),
    approach: str(background.approach),
    quote: str(raw.quote),
    platformTeam: raw.platform_team === true,
    paused: raw.paused === true,
    preview: raw.preview === true,
    hiddenReasons: reasons(raw.hidden_reasons),
    packages: (Array.isArray(raw.packages) ? raw.packages : []).flatMap((item) => {
      const version = parsePackageVersion(item);
      return version ? [version] : [];
    }),
  };
}

export async function getMyExpertProfile(client: SupabaseClient) {
  const { data, error } = await client.rpc("get_my_expert_profile");
  return error ? null : parseMyExpertProfile(data);
}

/**
 * Ist die Person fuer die betrachtende Person als Fachperson sichtbar? Dieselbe Regel wie beim Anfragen: keine Gruende
 * ausser dem Tor (das sehen nur Admins im Probelauf). Fuer das Abzeichen in Connect (25.12.2026) - das Profil selbst
 * entscheidet weiter get_expert_profile.
 */
export function isVisibleExpert(view: ExpertProfileView | null): view is ExpertProfileView {
  return view !== null && view.hiddenReasons.every((reason) => reason === "gate");
}

export async function getExpertProfileView(client: SupabaseClient, userId: string) {
  const { data, error } = await client.rpc("get_expert_profile", { p_user: userId });
  return error ? null : parseExpertProfileView(data);
}
