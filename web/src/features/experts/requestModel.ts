/**
 * Tuer Fachleute (Etappe 2, Schritt 4, Migration 20270701120000): Typen und Leser fuer Uebersicht, Vorschlaege,
 * Anfragen, Buchungen und Rueckmeldungen. Ohne Serverteile, damit die Tests sie direkt pruefen koennen.
 */

import { EXPERT_TOPICS, isExpertTopic, type ExpertTopic } from "@/features/experts/topics";

export { isExpertTopic };

type Json = Record<string, unknown>;
const obj = (value: unknown): Json | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null);
const str = (value: unknown) => (typeof value === "string" ? value : null);
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const list = (value: unknown) => (Array.isArray(value) ? value : []);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

// ---------------------------------------------------------------------------
// Uebersicht
// ---------------------------------------------------------------------------

export type DirectoryEntry = {
  userId: string;
  name: string;
  tier: number;
  topics: ExpertTopic[];
  helpsWith: string;
  /** Titelzeile und Satz aus dem Steckbrief (20270708120000), beide freiwillig. */
  headline: string | null;
  intro: string | null;
  officeHours: boolean;
  hasPackages: boolean;
};

export function parseDirectory(value: unknown): DirectoryEntry[] {
  return list(value).flatMap((item) => {
    const raw = obj(item);
    const userId = raw ? str(raw.user_id) : null;
    if (!raw || !userId) return [];
    return [{
      userId,
      name: str(raw.name) ?? "",
      tier: num(raw.tier) ?? 2,
      topics: strings(raw.topics).filter(isExpertTopic),
      helpsWith: str(raw.helps_with) ?? "",
      headline: str(raw.headline),
      intro: str(raw.intro),
      officeHours: raw.office_hours === true,
      hasPackages: raw.has_packages === true,
    }];
  });
}

/**
 * Nach Themenfeld gruppiert, in der Reihenfolge der festen Liste, innerhalb alphabetisch. Leere Felder fallen weg
 * (Bauplan: "Leere Felder erscheinen erst, wenn sie besetzt sind, ohne Hinweis 'bald'").
 */
export function groupDirectory(entries: DirectoryEntry[], locale: string): { topic: ExpertTopic; people: DirectoryEntry[] }[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  return EXPERT_TOPICS.flatMap((topic) => {
    const people = entries.filter((entry) => entry.topics.includes(topic)).sort((a, b) => collator.compare(a.name, b.name));
    return people.length > 0 ? [{ topic, people }] : [];
  });
}

/** Themenfelder, in denen gerade mindestens eine Person sichtbar ist - nur die bietet die Frage an. */
export function activeTopics(entries: DirectoryEntry[]): ExpertTopic[] {
  return EXPERT_TOPICS.filter((topic) => entries.some((entry) => entry.topics.includes(topic)));
}

// ---------------------------------------------------------------------------
// Vorschlaege (in der Adresse: ?thema=…&sprechstunde=<person>&paket=<person>.<paket>)
// ---------------------------------------------------------------------------

export type Suggestion = { topic: ExpertTopic; officeUserId: string | null; packageUserId: string | null; packageId: string | null };

export function parseSuggestionResult(value: unknown): Suggestion | null {
  const raw = obj(value);
  if (!raw || !isExpertTopic(raw.topic)) return null;
  const office = obj(raw.office);
  const pkg = obj(raw.package);
  const officeUserId = office && isUuid(office.user_id) ? office.user_id : null;
  const packageUserId = pkg && isUuid(pkg.user_id) ? pkg.user_id : null;
  const packageId = pkg && isUuid(pkg.package_id) ? pkg.package_id : null;
  return { topic: raw.topic, officeUserId, packageUserId: packageId ? packageUserId : null, packageId: packageUserId ? packageId : null };
}

export function suggestionSearch(suggestion: Suggestion, sentence: string | null): string {
  const params = new URLSearchParams({ thema: suggestion.topic });
  if (suggestion.officeUserId) params.set("sprechstunde", suggestion.officeUserId);
  if (suggestion.packageUserId && suggestion.packageId) params.set("paket", `${suggestion.packageUserId}.${suggestion.packageId}`);
  if (sentence) params.set("satz", sentence);
  params.set("gefragt", "1");
  return `?${params.toString()}`;
}

export function readSuggestionSearch(query: Record<string, string | string[] | undefined>): Suggestion | null {
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : null);
  const topic = one("thema");
  if (!isExpertTopic(topic) || one("gefragt") !== "1") return null;
  const office = one("sprechstunde");
  const [packageUserId, packageId] = (one("paket") ?? "").split(".");
  return {
    topic,
    officeUserId: isUuid(office) ? office : null,
    packageUserId: isUuid(packageUserId) && isUuid(packageId) ? packageUserId : null,
    packageId: isUuid(packageUserId) && isUuid(packageId) ? packageId : null,
  };
}

/** Der freiwillige Satz aus der Frage: kurz, ohne Steuerzeichen. */
export function cleanSentence(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]+/gu, " ").replace(/\s+/gu, " ").trim().slice(0, 200);
  return cleaned.length > 0 ? cleaned : null;
}

// ---------------------------------------------------------------------------
// Anfragen und Buchungen
// ---------------------------------------------------------------------------

export type RequestStatus = "open" | "accepted" | "declined" | "withdrawn" | "expired";
export type BookingStatus = "booked" | "paid" | "cancelled" | "refunded";

export type Booking = {
  id: string;
  netCents: number;
  sessionDate: string;
  status: BookingStatus;
  changeReason: string | null;
  teamConfirmation: "ok" | "disputed" | null;
  commissionPercent: number | null;
  feedback: { id: string; body: string; showName: boolean; createdAt: string; hidden: boolean } | null;
};

export type ExpertRequest = {
  id: string;
  role: "sent" | "received";
  requester: { userId: string; name: string } | null;
  expert: { userId: string; name: string } | null;
  teamName: string | null;
  kind: "package" | "office_hours";
  packageId: string | null;
  packageTitle: string | null;
  packagePriceCents: number | null;
  topic: ExpertTopic | null;
  message: string | null;
  wantedBy: string | null;
  status: RequestStatus;
  declineReason: string | null;
  createdAt: string;
  answeredAt: string | null;
  closedAt: string | null;
  conversationId: string | null;
  booking: Booking | null;
};

const REQUEST_STATUSES: RequestStatus[] = ["open", "accepted", "declined", "withdrawn", "expired"];
const BOOKING_STATUSES: BookingStatus[] = ["booked", "paid", "cancelled", "refunded"];

function person(value: unknown) {
  const raw = obj(value);
  const userId = raw ? str(raw.user_id) : null;
  return raw && userId ? { userId, name: str(raw.name) ?? "" } : null;
}

function parseBooking(value: unknown): Booking | null {
  const raw = obj(value);
  const id = raw ? str(raw.id) : null;
  if (!raw || !id || !BOOKING_STATUSES.includes(raw.status as BookingStatus)) return null;
  const feedback = obj(raw.feedback);
  const feedbackId = feedback ? str(feedback.id) : null;
  return {
    id,
    netCents: num(raw.net_cents) ?? 0,
    sessionDate: str(raw.session_date) ?? "",
    status: raw.status as BookingStatus,
    changeReason: str(raw.change_reason),
    teamConfirmation: raw.team_confirmation === "ok" || raw.team_confirmation === "disputed" ? raw.team_confirmation : null,
    commissionPercent: num(raw.commission_percent),
    feedback: feedback && feedbackId
      ? { id: feedbackId, body: str(feedback.body) ?? "", showName: feedback.show_name === true, createdAt: str(feedback.created_at) ?? "", hidden: feedback.hidden === true }
      : null,
  };
}

export function parseRequest(value: unknown): ExpertRequest | null {
  const raw = obj(value);
  const id = raw ? str(raw.id) : null;
  if (!raw || !id || !REQUEST_STATUSES.includes(raw.status as RequestStatus)) return null;
  return {
    id,
    role: raw.role === "sent" ? "sent" : "received",
    requester: person(raw.requester),
    expert: person(raw.expert),
    teamName: str(raw.team_name),
    kind: raw.kind === "package" ? "package" : "office_hours",
    packageId: str(raw.package_id),
    packageTitle: str(raw.package_title),
    packagePriceCents: num(raw.package_price_cents),
    topic: isExpertTopic(raw.topic) ? raw.topic : null,
    message: str(raw.message),
    wantedBy: str(raw.wanted_by),
    status: raw.status as RequestStatus,
    declineReason: str(raw.decline_reason),
    createdAt: str(raw.created_at) ?? "",
    answeredAt: str(raw.answered_at),
    closedAt: str(raw.closed_at),
    conversationId: str(raw.conversation_id),
    booking: parseBooking(raw.booking),
  };
}

export function parseMyRequests(value: unknown): { sent: ExpertRequest[]; received: ExpertRequest[] } {
  const raw = obj(value);
  const parse = (items: unknown) => list(items).flatMap((item) => {
    const request = parseRequest(item);
    return request ? [request] : [];
  });
  return { sent: parse(raw?.sent), received: parse(raw?.received) };
}

// ---------------------------------------------------------------------------
// Rueckmeldungen am Paket
// ---------------------------------------------------------------------------

export type PackageFeedback = { id: string; packageId: string; body: string; authorName: string | null; createdAt: string };

export function parseFeedback(value: unknown): PackageFeedback[] {
  return list(value).flatMap((item) => {
    const raw = obj(item);
    const id = raw ? str(raw.id) : null;
    const packageId = raw ? str(raw.package_id) : null;
    return raw && id && packageId
      ? [{ id, packageId, body: str(raw.body) ?? "", authorName: str(raw.author_name), createdAt: str(raw.created_at) ?? "" }]
      : [];
  });
}

// ---------------------------------------------------------------------------
// Fehler der Datenbank -> Rueckmeldung auf der Seite
// ---------------------------------------------------------------------------

const REQUEST_ERRORS: [string, string][] = [
  ["expert_request_duplicate", "duplicate"],
  ["expert_request_limit", "limit"],
  ["expert_request_invalid", "invalid"],
  ["expert_request_not_open", "notOpen"],
  ["expert_unavailable", "unavailable"],
  ["expert_decline_reason_required", "reasonRequired"],
  ["expert_booking_reason_required", "reasonRequired"],
  ["expert_booking_exists", "bookingExists"],
  ["expert_booking_invalid", "bookingInvalid"],
  ["expert_booking_not_possible", "bookingInvalid"],
  ["expert_booking_step_invalid", "stepInvalid"],
  ["expert_feedback_invalid", "feedbackInvalid"],
  ["expert_feedback_exists", "feedbackExists"],
  ["expert_feedback_not_possible", "feedbackInvalid"],
  ["expert_topic_invalid", "invalid"],
  ["account_restricted", "restricted"],
  ["terms_required", "termsRequired"],
  ["terms_version_mismatch", "termsRequired"],
];

export const REQUEST_RESULT_KEYS = [...new Set(REQUEST_ERRORS.map(([, key]) => key)), "error"];

export function requestErrorResult(message: string | undefined): string {
  if (!message) return "error";
  return REQUEST_ERRORS.find(([code]) => message.includes(code))?.[1] ?? "error";
}

/** Ein Datum aus dem Formular (yyyy-mm-dd) oder null. */
export function readDate(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) ? value : null;
}

/** Datum ohne Uhrzeit in Berlin anzeigen ("21. Dezember 2026"). */
export function formatDay(value: string, locale: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(date);
}
