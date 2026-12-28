import { GOALS, MAP_GROUPS, NEEDS, PATTERNS, STAGES, WORLDS, type MapState, type WorldKey } from "@/features/frictionCheck/content";

/**
 * Auswertung fuer die Admin-Seite: nur Summen, kleine Zahlen (unter 5) werden nicht gezeigt, damit niemand aus einer
 * einzelnen Antwort auf eine Person schliessen kann. Keine Rangliste von Menschen - nur, was gewaehlt wurde.
 */
export const MIN_CELL = 5;

export type RawStats = {
  events: Record<string, number>;
  days: { day: string; start: number | null; result: number | null }[];
  responses: number;
  stage: Record<string, number>;
  goal: Record<string, number>;
  focus: Record<string, number>;
  need: Record<string, number>;
  pattern: Record<string, number>;
  options: Record<string, number>;
  option_world: Record<string, number>;
  deep: Record<string, number>;
};

export const EMPTY_STATS: RawStats = { events: {}, days: [], responses: 0, stage: {}, goal: {}, focus: {}, need: {}, pattern: {}, options: {}, option_world: {}, deep: {} };

const obj = (v: unknown): Record<string, number> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, n]) => typeof n === "number" && Number.isFinite(n)).map(([k, n]) => [k, n as number]));
};

export function parseStats(value: unknown): RawStats {
  if (!value || typeof value !== "object") return EMPTY_STATS;
  const v = value as Record<string, unknown>;
  const days = Array.isArray(v.days)
    ? v.days.flatMap((d) => (d && typeof d === "object" && typeof (d as { day?: unknown }).day === "string"
      ? [{ day: (d as { day: string }).day, start: Number((d as { start?: unknown }).start ?? 0) || 0, result: Number((d as { result?: unknown }).result ?? 0) || 0 }]
      : []))
    : [];
  return {
    events: obj(v.events), days, responses: typeof v.responses === "number" ? v.responses : 0,
    stage: obj(v.stage), goal: obj(v.goal), focus: obj(v.focus), need: obj(v.need), pattern: obj(v.pattern),
    options: obj(v.options), option_world: obj(v.option_world), deep: obj(v.deep),
  };
}

export type Bar = { id: string; label: string; count: number; hidden: boolean };

const bars = (entries: { id: string; label: string }[], counts: Record<string, number>): Bar[] =>
  entries.map((e) => { const count = counts[e.id] ?? 0; return { ...e, count, hidden: count > 0 && count < MIN_CELL }; });

export const stageBars = (s: RawStats) => bars(STAGES.map((x) => ({ id: x.id, label: x.label })), s.stage);
export const goalBars = (s: RawStats) => bars(GOALS.map((x) => ({ id: x.id, label: x.label })), s.goal);
export const focusBars = (s: RawStats) => bars([...WORLDS.map((w) => ({ id: w.key, label: w.title })), { id: "neutral", label: "Im Moment nichts" }], s.focus);
export const needBars = (s: RawStats) => bars(NEEDS.map((n) => ({ id: n.id, label: n.label })), s.need);
export const patternBars = (s: RawStats) => bars(PATTERNS.map((p) => ({ id: p.id, label: p.text })), s.pattern);

export type WorldSplit = { world: WorldKey; title: string; total: number; enough: boolean; parts: { id: MapState | "skip"; label: string; count: number }[] };

/** Je Situation: wie viele Antworten in welche der vier Gruppen fielen, plus uebersprungen/weiss nicht. */
export function worldSplits(s: RawStats): WorldSplit[] {
  return WORLDS.map((w) => {
    const parts = MAP_GROUPS.map((g) => ({ id: g.id as MapState | "skip", label: g.title, count: w.options.filter((o) => o.state === g.id).reduce((sum, o) => sum + (s.options[o.id] ?? 0), 0) }));
    const skip = (s.option_world[`${w.key}:shared_skip`] ?? 0) + (s.option_world[`${w.key}:shared_unknown`] ?? 0);
    parts.push({ id: "skip", label: "Übersprungen / weiß nicht", count: skip });
    const total = parts.reduce((sum, p) => sum + p.count, 0);
    return { world: w.key, title: w.title, total, enough: total >= MIN_CELL, parts };
  });
}

/** Der Weg durch den Check: aus den anonymen Zaehlern. */
export function funnel(s: RawStats): Bar[] {
  const e = s.events;
  const steps = [
    { id: "view", label: "Seite geöffnet" },
    { id: "start", label: "Check gestartet" },
    { id: "cards", label: "Situationen erreicht" },
    { id: "focus", label: "Thema gewählt" },
    { id: "results", label: "Ergebnis gesehen" },
    { id: "mail_result", label: "Ergebnis per Mail" },
    { id: "mail_newsletter", label: "Newsletter angefragt" },
  ];
  const counts: Record<string, number> = { ...e, results: (e.result ?? 0) + (e.result_neutral ?? 0) };
  return steps.map((x) => ({ ...x, count: counts[x.id] ?? 0, hidden: false }));
}

export const CLICK_LABELS: Record<string, string> = {
  print: "Als PDF / gedruckt", change_topic: "Anderes Thema gewählt", restart: "Neu gestartet", workshop_click: "Workshop geöffnet",
  article_click: "Artikel geöffnet", platform_click: "In Made2Found vertiefen", stats_yes: "Statistik: Ja", stats_no: "Statistik: Nein", extra_added: "Weitere Situationen dazugenommen",
};
