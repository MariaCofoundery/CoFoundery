import { isOfferArea, OFFER_AREAS, type OfferArea } from "@/features/offers/offerModel";

/**
 * Die Psychologie des Gruendens - oeffentliche Workshop-Seiten (20270710120000). Rein, ohne Server-Code: Seiten,
 * Formular und Tests benutzen dasselbe. Oeffentlich kommt nur, was ein veroeffentlichter Workshop zeigt - keine
 * Leitungen, keine interne Notiz (die Datenbank gibt sie gar nicht erst heraus).
 */
export const PUBLIC_BASE = "/psychologie-des-gruendens";
export const PUBLIC_FOR = ["team", "program", "self"] as const;
export type PublicFor = (typeof PUBLIC_FOR)[number];
export const PUBLIC_REQUEST_LIMITS = { name: 80, email: 200, organization: 120, messageMin: 20, messageMax: 1500 } as const;
/** So viele Einstiege zeigt die Seite je Themenwelt. */
const ENTRIES_PER_AREA = 2;

export type PublicFormat = {
  key: "impuls" | "workshop" | "begleitung";
  title: string;
  durationNote: string;
  details: string[];
  priceFromCents: number | null;
  highlighted: boolean;
};
export type PublicOfferSummary = { id: string; slug: string; number: number | null; area: OfferArea | null; title: string; focus: string | null; featured: boolean; updatedAt: string | null };
export type PublicCatalog = { open: false } | { open: true; formats: PublicFormat[]; offers: PublicOfferSummary[] };
export type PublicOffer = PublicOfferSummary & {
  summary: string;
  body: string | null;
  audience: string[];
  formats: string[];
  duration: string | null;
  priceNote: string | null;
  formatList: PublicFormat[];
  related: Array<{ slug: string; number: number | null; title: string }>;
};

const str = (v: unknown) => (typeof v === "string" ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const record = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

function parseFormat(value: unknown): PublicFormat | null {
  const r = record(value);
  const key = str(r?.key);
  if (!r || (key !== "impuls" && key !== "workshop" && key !== "begleitung")) return null;
  return {
    key,
    title: str(r.title) ?? key,
    durationNote: str(r.duration_note) ?? "",
    details: strings(r.details),
    priceFromCents: num(r.price_from_cents),
    highlighted: r.highlighted === true,
  };
}

function parseSummary(value: unknown): PublicOfferSummary | null {
  const r = record(value);
  const slug = str(r?.slug);
  const title = str(r?.title);
  const id = str(r?.id);
  if (!r || !slug || !title || !id) return null;
  return { id, slug, title, number: num(r.number), area: isOfferArea(r.area) ? r.area : null, focus: str(r.focus), featured: r.featured === true, updatedAt: str(r.updated_at) };
}

export function parsePublicCatalog(value: unknown): PublicCatalog {
  const r = record(value);
  if (!r || r.open !== true) return { open: false };
  return {
    open: true,
    formats: (Array.isArray(r.formats) ? r.formats : []).map(parseFormat).filter((f): f is PublicFormat => f !== null),
    offers: (Array.isArray(r.offers) ? r.offers : []).map(parseSummary).filter((o): o is PublicOfferSummary => o !== null),
  };
}

export function parsePublicOffer(value: unknown): PublicOffer | null {
  const r = record(value);
  const base = parseSummary(value);
  if (!r || !base) return null;
  return {
    ...base,
    summary: str(r.summary) ?? "",
    body: str(r.body),
    audience: strings(r.audience),
    formats: strings(r.formats),
    duration: str(r.duration),
    priceNote: str(r.price_note),
    formatList: (Array.isArray(r.format_list) ? r.format_list : []).map(parseFormat).filter((f): f is PublicFormat => f !== null),
    related: (Array.isArray(r.related) ? r.related : []).flatMap((x) => {
      const rel = record(x);
      const slug = str(rel?.slug);
      const title = str(rel?.title);
      return rel && slug && title ? [{ slug, title, number: num(rel.number) }] : [];
    }),
  };
}

/**
 * Alle acht Themenwelten mit ihren veroeffentlichten Workshops und Einstiegen. Einstiege sind die markierten
 * (featured); hat eine Welt keine markierten, nimmt die Seite die ersten nach Nummer - damit nie eine Welt leer
 * aussieht, nur weil noch keiner ausgewaehlt ist. Die Startseite zeigt auch Welten ohne veroeffentlichten
 * Workshop (dann "auf Anfrage"), damit die acht Fragen vollstaendig dastehen.
 */
export function publicWorlds(offers: readonly PublicOfferSummary[]) {
  return OFFER_AREAS.map((area) => {
    const all = offers.filter((o) => o.area === area);
    const featured = all.filter((o) => o.featured);
    const entries = (featured.length ? featured : all).slice(0, ENTRIES_PER_AREA);
    return { area, all, entries };
  });
}

/** Nur die Welten mit mindestens einem veroeffentlichten Workshop (Seite "Alle Themen"). */
export function groupPublicOffers(offers: readonly PublicOfferSummary[]) {
  return publicWorlds(offers).filter((group) => group.all.length > 0);
}

/** "ab 490 €" - ganze Euro ohne Nachkommastellen, sonst mit. Ohne Preis: null (die Seite zeigt dann "auf Anfrage"). */
export function formatPriceFrom(cents: number | null): string | null {
  if (cents === null || cents < 0) return null;
  const euros = cents / 100;
  const text = new Intl.NumberFormat("de-DE", { minimumFractionDigits: Number.isInteger(euros) ? 0 : 2, maximumFractionDigits: 2 }).format(euros);
  return `ab ${text} €`;
}

export function offerPath(slug: string): string {
  return `${PUBLIC_BASE}/${slug}`;
}

/** Nur Rueckwege innerhalb der Workshop-Seiten - ein Formularfeld darf nicht irgendwohin umleiten. */
export function safePublicReturn(value: unknown): string {
  const v = typeof value === "string" ? value : "";
  return v === PUBLIC_BASE || /^\/psychologie-des-gruendens\/[a-z0-9]+(-[a-z0-9]+)*$/.test(v) ? v : PUBLIC_BASE;
}

export const PUBLIC_REQUEST_ERRORS = ["invalid", "limit", "busy", "closed", "privacy", "error"] as const;
export type PublicRequestError = (typeof PUBLIC_REQUEST_ERRORS)[number];

export function publicRequestErrorKey(message: string | null | undefined): PublicRequestError {
  if (!message) return "error";
  if (message.includes("offer_public_invalid")) return "invalid";
  if (message.includes("offer_public_limit")) return "limit";
  if (message.includes("offer_public_busy")) return "busy";
  if (message.includes("offers_closed")) return "closed";
  return "error";
}

// --- Admin: Formate und Anfragen ohne Konto ---------------------------------------------------------------------------
export const PUBLIC_REQUEST_STATUSES = ["open", "in_contact", "closed", "declined"] as const;
export type PublicRequestStatus = (typeof PUBLIC_REQUEST_STATUSES)[number];
export const FORMAT_KEYS = ["impuls", "workshop", "begleitung"] as const;

export type AdminPublicRequest = {
  id: string;
  offerTitle: string | null;
  offerSlug: string | null;
  name: string;
  email: string;
  forKind: PublicFor;
  organization: string | null;
  message: string;
  status: PublicRequestStatus;
  note: string | null;
  createdAt: string;
};

export function parseAdminFormats(value: unknown): PublicFormat[] {
  return (Array.isArray(value) ? value : []).map(parseFormat).filter((f): f is PublicFormat => f !== null);
}

export function parseAdminPublicRequests(value: unknown): AdminPublicRequest[] {
  return (Array.isArray(value) ? value : []).flatMap((item) => {
    const r = record(item);
    const id = str(r?.id);
    const email = str(r?.email);
    if (!r || !id || !email) return [];
    const forKind = PUBLIC_FOR.find((f) => f === r.for_kind) ?? "self";
    const status = PUBLIC_REQUEST_STATUSES.find((s) => s === r.status) ?? "open";
    return [{ id, email, forKind, status, offerTitle: str(r.offer_title), offerSlug: str(r.offer_slug), name: str(r.name) ?? "", organization: str(r.organization), message: str(r.message) ?? "", note: str(r.note), createdAt: str(r.created_at) ?? "" }];
  });
}

/** "490" oder "490,50" (Euro) -> Cent. Leer heisst "auf Anfrage" (null); Unsinn ist undefined. */
export function priceInputToCents(value: string): number | null | undefined {
  const v = value.trim().replace(/\s|€/g, "");
  if (!v) return null;
  if (!/^\d{1,6}([.,]\d{1,2})?$/.test(v)) return undefined;
  return Math.round(Number(v.replace(",", ".")) * 100);
}

/** Cent -> Eingabewert im Formular ("490" bzw. "490,50"). */
export function centsToPriceInput(cents: number | null): string {
  if (cents === null) return "";
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ",");
}
