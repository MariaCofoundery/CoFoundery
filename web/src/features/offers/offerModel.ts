/**
 * Angebote von Made2Found (Etappe C, 20270709120000): Workshops jetzt, spaeter Event-Formate, Zirkel und Kurse - eine
 * Liste mit einer Art. Reine Typen und Parser, ohne Server-Bezug, damit Seiten und Tests sie teilen.
 */

export const OFFER_KINDS = ["workshop", "event_format", "circle", "course"] as const;
export type OfferKind = (typeof OFFER_KINDS)[number];

/** Die acht Themenwelten (Portfolio 2027, 20270712120000); dieselbe Reihenfolge wie m2f_offer_area_keys(). */
export const OFFER_AREAS = ["identity", "courage", "action", "cofounder", "team", "decision", "resilience", "leadership"] as const;
export type OfferArea = (typeof OFFER_AREAS)[number];

export const OFFER_AUDIENCES = ["founders", "teams", "programs"] as const;
export type OfferAudience = (typeof OFFER_AUDIENCES)[number];

export const OFFER_FORMATS = ["online", "onsite"] as const;
export type OfferFormat = (typeof OFFER_FORMATS)[number];

export const OFFER_STATUSES = ["draft", "published", "archived"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const REQUEST_FOR = ["self", "team", "program"] as const;
export type RequestFor = (typeof REQUEST_FOR)[number];

export const PREFERRED_FORMATS = ["either", "online", "onsite"] as const;
export type PreferredFormat = (typeof PREFERRED_FORMATS)[number];

export const REQUEST_STATUSES = ["open", "in_contact", "agreed", "declined", "withdrawn", "closed"] as const;
export type OfferRequestStatus = (typeof REQUEST_STATUSES)[number];
/** Was das Team setzen kann ("zurueckgezogen" setzt nur die Person selbst). */
export const ADMIN_REQUEST_STATUSES = ["open", "in_contact", "agreed", "declined", "closed"] as const;

export const OFFER_LIMITS = { slug: 80, title: 140, focus: 160, summary: 600, body: 4000, duration: 80, priceNote: 200, internalNote: 2000, message: 1500, reply: 1500, note: 2000 } as const;

export type OfferLead = { userId: string; name: string; photo: boolean; expert: boolean };

export type Offer = {
  id: string;
  kind: OfferKind;
  slug: string;
  number: number | null;
  area: OfferArea | null;
  title: string;
  focus: string | null;
  summary: string;
  audience: OfferAudience[];
  formats: OfferFormat[];
  duration: string | null;
  priceNote: string | null;
  status: OfferStatus;
  leads: OfferLead[];
};

export type OfferDetail = Offer & { body: string | null; preview: boolean; myOpenRequest: string | null };

export type AdminOffer = Offer & { body: string | null; internalNote: string | null; openRequests: number; updatedAt: string | null; featured: boolean };

export type MyOfferRequest = {
  id: string;
  offerSlug: string;
  offerPublished: boolean;
  title: string;
  forKind: RequestFor;
  teamName: string | null;
  orgName: string | null;
  message: string;
  preferredFormat: PreferredFormat;
  groupSize: number | null;
  status: OfferRequestStatus;
  reply: string | null;
  answeredAt: string | null;
  createdAt: string;
};

export type AdminOfferRequest = MyOfferRequest & { offerId: string; userId: string; name: string; email: string | null; note: string | null };

type Json = Record<string, unknown>;
const obj = (value: unknown): Json | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown) => (typeof value === "string" ? value : null);
const num = (value: unknown) => (typeof value === "number" ? value : null);
const pick = <T extends string>(allowed: readonly T[], value: unknown): T | null => (allowed.includes(value as T) ? (value as T) : null);
const picks = <T extends string>(allowed: readonly T[], value: unknown): T[] => list(value).filter((item): item is T => allowed.includes(item as T));

export function isOfferArea(value: unknown): value is OfferArea {
  return pick(OFFER_AREAS, value) !== null;
}

function parseLeads(value: unknown): OfferLead[] {
  return list(value).flatMap((item) => {
    const raw = obj(item);
    const userId = raw ? str(raw.user_id) : null;
    return raw && userId ? [{ userId, name: str(raw.name) ?? "", photo: raw.photo === true, expert: raw.expert === true }] : [];
  });
}

export function parseOffer(value: unknown): Offer | null {
  const raw = obj(value);
  const id = raw ? str(raw.id) : null;
  const slug = raw ? str(raw.slug) : null;
  if (!raw || !id || !slug) return null;
  return {
    id,
    kind: pick(OFFER_KINDS, raw.kind) ?? "workshop",
    slug,
    number: num(raw.number),
    area: pick(OFFER_AREAS, raw.area),
    title: str(raw.title) ?? "",
    focus: str(raw.focus),
    summary: str(raw.summary) ?? "",
    audience: picks(OFFER_AUDIENCES, raw.audience),
    formats: picks(OFFER_FORMATS, raw.formats),
    duration: str(raw.duration),
    priceNote: str(raw.price_note),
    status: pick(OFFER_STATUSES, raw.status) ?? "draft",
    leads: parseLeads(raw.leads),
  };
}

export function parseOffers(value: unknown): Offer[] {
  return list(value).flatMap((item) => {
    const offer = parseOffer(item);
    return offer ? [offer] : [];
  });
}

export function parseOfferDetail(value: unknown): OfferDetail | null {
  const offer = parseOffer(value);
  const raw = obj(value);
  if (!offer || !raw) return null;
  return { ...offer, body: str(raw.body), preview: raw.preview === true, myOpenRequest: str(raw.my_open_request) };
}

export function parseAdminOffers(value: unknown): AdminOffer[] {
  return list(value).flatMap((item) => {
    const offer = parseOffer(item);
    const raw = obj(item);
    return offer && raw
      ? [{ ...offer, body: str(raw.body), internalNote: str(raw.internal_note), openRequests: num(raw.open_requests) ?? 0, updatedAt: str(raw.updated_at), featured: raw.featured === true }]
      : [];
  });
}

export function parseAdminOffer(value: unknown): AdminOffer | null {
  return parseAdminOffers(value ? [value] : [])[0] ?? null;
}

function parseRequestBase(raw: Json): MyOfferRequest | null {
  const id = str(raw.id);
  if (!id) return null;
  return {
    id,
    offerSlug: str(raw.offer_slug) ?? "",
    offerPublished: raw.offer_published !== false,
    title: str(raw.title) ?? "",
    forKind: pick(REQUEST_FOR, raw.for_kind) ?? "self",
    teamName: str(raw.team_name),
    orgName: str(raw.org_name),
    message: str(raw.message) ?? "",
    preferredFormat: pick(PREFERRED_FORMATS, raw.preferred_format) ?? "either",
    groupSize: num(raw.group_size),
    status: pick(REQUEST_STATUSES, raw.status) ?? "open",
    reply: str(raw.reply),
    answeredAt: str(raw.answered_at),
    createdAt: str(raw.created_at) ?? "",
  };
}

export function parseMyOfferRequests(value: unknown): MyOfferRequest[] {
  return list(value).flatMap((item) => {
    const raw = obj(item);
    const request = raw ? parseRequestBase(raw) : null;
    return request ? [request] : [];
  });
}

export function parseAdminOfferRequests(value: unknown): AdminOfferRequest[] {
  return list(value).flatMap((item) => {
    const raw = obj(item);
    const base = raw ? parseRequestBase(raw) : null;
    const userId = raw ? str(raw.user_id) : null;
    if (!raw || !base || !userId) return [];
    return [{ ...base, offerId: str(raw.offer_id) ?? "", userId, name: str(raw.name) ?? "", email: str(raw.email), note: str(raw.note) }];
  });
}

/** Nach Bereich gruppiert, in der festen Reihenfolge; Angebote ohne Bereich am Ende. Leere Bereiche fallen weg. */
export function groupOffers(offers: Offer[]): { area: OfferArea | null; offers: Offer[] }[] {
  const groups: { area: OfferArea | null; offers: Offer[] }[] = OFFER_AREAS.map((area) => ({ area, offers: offers.filter((offer) => offer.area === area) }));
  groups.push({ area: null, offers: offers.filter((offer) => offer.area === null) });
  return groups.filter((group) => group.offers.length > 0);
}

/** Laufend = das Team hat noch etwas zu tun oder ist im Gespraech. */
export function isOpenRequest(status: OfferRequestStatus) {
  return status === "open" || status === "in_contact";
}

export const OFFER_RESULT_KEYS = ["sent", "withdrawn", "invalid", "duplicate", "limit", "unavailable", "termsRequired", "restricted", "error"] as const;

export function offerErrorResult(message: string | undefined): (typeof OFFER_RESULT_KEYS)[number] {
  const value = message ?? "";
  const map: Array<[string, (typeof OFFER_RESULT_KEYS)[number]]> = [
    ["offer_request_duplicate", "duplicate"],
    ["offer_request_limit", "limit"],
    ["offer_request_invalid", "invalid"],
    ["offer_unavailable", "unavailable"],
    ["terms_required", "termsRequired"],
    ["account_restricted", "restricted"],
  ];
  return map.find(([code]) => value.includes(code))?.[1] ?? "error";
}

export const ADMIN_OFFER_RESULT_KEYS = ["saved", "status", "leads", "answered", "noted", "gate", "publicGate", "featured", "format", "publicRequest", "invalid", "slugTaken", "leadInvalid", "error"] as const;

export function adminOfferErrorResult(message: string | undefined): (typeof ADMIN_OFFER_RESULT_KEYS)[number] {
  const value = message ?? "";
  if (value.includes("offer_slug_taken")) return "slugTaken";
  if (value.includes("offer_lead_invalid")) return "leadInvalid";
  if (value.includes("offer_invalid") || value.includes("offer_request_invalid")) return "invalid";
  return "error";
}

/** Kurzname aus dem Titel: klein, Umlaute ausgeschrieben, Bindestriche. Dieselbe Regel wie der Check in der Datenbank. */
export function slugFromTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, OFFER_LIMITS.slug)
    .replace(/-+$/g, "");
}

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
