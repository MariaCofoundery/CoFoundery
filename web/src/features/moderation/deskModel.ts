/** Die Moderationsseite (/admin/moderation): Ansichten, Massnahmenarten, Rueckmeldungen. Ohne Serverteile, damit testbar. */

export const DESK_VIEWS = ["offen", "erledigt", "massnahmen", "team"] as const;
export type DeskView = (typeof DESK_VIEWS)[number];

export function deskView(value: unknown, isAdmin: boolean): DeskView {
  const view = DESK_VIEWS.find((item) => item === value) ?? "offen";
  return view === "team" && !isAdmin ? "offen" : view;
}

/** Art -> Stufe. Stufe 1 und 2 duerfen Moderator:innen, ab 3 nur Admins (Sperre und Ausschluss mit vier Augen). */
export const ACTION_LEVELS = {
  notice: 1,
  hide: 2,
  warning: 3,
  suspension: 4,
  demotion: 4,
  exclusion: 5,
} as const;
export type ActionKind = keyof typeof ACTION_LEVELS;
export const MODERATOR_KINDS: ActionKind[] = ["notice", "hide"];

export function isActionKind(value: unknown): value is ActionKind {
  return typeof value === "string" && Object.hasOwn(ACTION_LEVELS, value);
}

export const DESK_RESULTS = [
  "closed",
  "created",
  "proposed",
  "confirmed",
  "rejected",
  "lifted",
  "appeal",
  "moderator",
  "invalid",
  "error",
  "hearing_running",
  "second_person",
  "admin_only",
  "message_required",
  "reason_required",
  "ends_invalid",
  "demote_invalid",
  "target_missing",
  "appeal_involved",
  "not_found_email",
] as const;
export type DeskResult = (typeof DESK_RESULTS)[number];

export function isDeskResult(value: unknown): value is DeskResult {
  return typeof value === "string" && (DESK_RESULTS as readonly string[]).includes(value);
}

/** Fehlermeldung der Datenbank -> Rueckmeldung auf der Seite. Unbekanntes bleibt allgemein. */
export function deskErrorResult(message: string | undefined): DeskResult {
  const text = message ?? "";
  if (text.includes("moderation_hearing_running")) return "hearing_running";
  if (text.includes("moderation_second_person_required")) return "second_person";
  if (text.includes("moderation_level_admin_only") || text.includes("not_platform_admin")) return "admin_only";
  if (text.includes("moderation_message_required")) return "message_required";
  if (text.includes("moderation_reason_required")) return "reason_required";
  if (text.includes("moderation_ends_invalid")) return "ends_invalid";
  if (text.includes("moderation_demote_invalid")) return "demote_invalid";
  if (text.includes("moderation_target_missing")) return "target_missing";
  if (text.includes("moderation_appeal_involved")) return "appeal_involved";
  return "error";
}

export function deskUrl(view: DeskView, result?: DeskResult): string {
  const params = new URLSearchParams();
  if (view !== "offen") params.set("ansicht", view);
  if (result) params.set("ergebnis", result);
  return `/admin/moderation${params.size ? `?${params}` : ""}`;
}

/** Ende einer Sperre aus dem Datumsfeld: Ende des Tages in Berlin (23:59), als ISO-Zeit. Null bei Unsinn. */
export function suspensionEnd(value: unknown, now = new Date()): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  // 21:59 UTC ist im Winter 22:59 und im Sommer 23:59 in Berlin - beides der Abend dieses Tages.
  const end = new Date(Date.UTC(year, month - 1, day, 21, 59));
  if (Number.isNaN(end.getTime()) || end.getUTCDate() !== day || end <= now) return null;
  return end.toISOString();
}
