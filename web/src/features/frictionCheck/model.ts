import {
  GOAL_IDS, GOALS, MAP_GROUPS, NEED_IDS, NEEDS, PATTERNS, SKIP_OPTION, STAGE_IDS, STAGES, UNKNOWN_OPTION, WORLD_KEYS, WORLDS,
  type AnswerState, type GoalId, type MapState, type NeedId, type Pattern, type StageId, type World, type WorldKey,
} from "@/features/frictionCheck/content";
import { INSIGHTS, NEUTRAL_WENN, PLAN_PAIRS, type Insight, type Research } from "@/features/frictionCheck/insights";

/**
 * Founder Friction Check – Auswertung. Rein, deterministisch, ohne Netz: dieselben Regeln laufen im Browser (Ergebnis),
 * auf dem Server (Mail, aus den IDs neu aufgebaut) und in den Tests. Kein Score, keine Rangfolge: die Person waehlt ihr Thema
 * selbst; die Antworten in C (Fokus, Bedarf) haben Vorrang vor den Karten.
 */

export type CheckState = {
  stage: StageId | null;
  goal: GoalId | null;
  /** Welt -> gewaehlte Option (auch shared_skip / shared_unknown). Ausgeblendete Welten bleiben stehen, zaehlen aber nicht. */
  answers: Partial<Record<WorldKey, string>>;
  /** Freiwillig dazugenommene Welten (nur solche, die fuer die Phase optional sind, zaehlen). */
  extra: WorldKey[];
  focus: WorldKey | "neutral" | null;
  need: NeedId | null;
  q1: string | null;
  q2: string | null;
};

export const EMPTY_STATE: CheckState = { stage: null, goal: null, answers: {}, extra: [], focus: null, need: null, q1: null, q2: null };

export type Step = "stage" | "goal" | "extra" | "focus" | "need" | "q1" | "q2" | "result" | `card:${WorldKey}`;

export const worldByKey = (key: WorldKey): World => WORLDS.find((w) => w.key === key)!;
const isWorld = (v: unknown): v is WorldKey => typeof v === "string" && (WORLD_KEYS as readonly string[]).includes(v);
const order = (keys: WorldKey[]) => WORLD_KEYS.filter((k) => keys.includes(k));

export function stageWorlds(stage: StageId | null): { worlds: WorldKey[]; optional: WorldKey[] } {
  const s = STAGES.find((x) => x.id === stage);
  return s ? { worlds: s.worlds, optional: s.optional } : { worlds: [], optional: [] };
}

/** Sichtbar = Standardwelten der Phase + freiwillig dazugenommene, die fuer diese Phase optional sind. */
export function visibleWorlds(state: CheckState): WorldKey[] {
  const { worlds, optional } = stageWorlds(state.stage);
  return order([...worlds, ...state.extra.filter((k) => optional.includes(k))]);
}

export function answerState(world: WorldKey, optionId: string | undefined): AnswerState | null {
  if (!optionId) return null;
  if (optionId === SKIP_OPTION.id) return "uebersprungen";
  if (optionId === UNKNOWN_OPTION.id) return "weiss_nicht";
  return worldByKey(world).options.find((o) => o.id === optionId)?.state ?? null;
}

const interpretable = (s: AnswerState | null): s is MapState => s === "klar" || s === "reibung" || s === "rahmen" || s === "unklar";

/** Nur sichtbare, beantwortete Welten. Uebersprungen und "weiss nicht" bleiben drin, sind aber nie interpretierbar. */
export function effectiveAnswers(state: CheckState): { world: WorldKey; optionId: string; state: AnswerState }[] {
  return visibleWorlds(state).flatMap((world) => {
    const optionId = state.answers[world];
    const s = answerState(world, optionId);
    return optionId && s ? [{ world, optionId, state: s }] : [];
  });
}

function mapStateOf(state: CheckState, world: WorldKey): MapState | null {
  const found = effectiveAnswers(state).find((a) => a.world === world);
  return found && interpretable(found.state) ? found.state : null;
}

/** C1-Vorschlaege: nur Welten mit Reibung, fehlendem Rahmen oder Unklarheit - in fester Reihenfolge, nie nach "Schwere". */
export function focusCandidates(state: CheckState): { world: WorldKey; reason: string }[] {
  return effectiveAnswers(state).flatMap((a) => {
    if (a.state !== "reibung" && a.state !== "rahmen" && a.state !== "unklar") return [];
    const option = worldByKey(a.world).options.find((o) => o.id === a.optionId);
    return option ? [{ world: a.world, reason: option.mapLine }] : [];
  });
}

export type MapModel = { groups: { id: MapState; title: string; description: string; items: { world: WorldKey; title: string; line: string }[] }[]; skipped: number };

export function frictionMap(state: CheckState): MapModel {
  const answers = effectiveAnswers(state);
  const groups = MAP_GROUPS.map((g) => ({
    ...g,
    items: answers.flatMap((a) => {
      if (a.state !== g.id) return [];
      const w = worldByKey(a.world);
      return [{ world: a.world, title: w.title, line: w.options.find((o) => o.id === a.optionId)?.mapLine ?? "" }];
    }),
  }));
  return { groups, skipped: answers.filter((a) => !interpretable(a.state)).length };
}

export function isNeutral(state: CheckState): boolean {
  return state.focus === "neutral" || state.need === "kein_bedarf";
}

/** Hoechstens ein Hinweis, in der festgelegten Reihenfolge. */
export function findPattern(state: CheckState): Pattern | null {
  if (isNeutral(state)) return null;
  const focusState = isWorld(state.focus) ? mapStateOf(state, state.focus) : null;
  for (const p of PATTERNS) {
    if (p.kind === "together" && p.all.every((r) => { const s = mapStateOf(state, r.world); return s !== null && r.states.includes(s); })) return p;
    if (p.kind === "second_look" && focusState && p.focusStates.includes(focusState) && state.need && p.needs.includes(state.need)) return p;
  }
  return null;
}

/** Sicherheitsanker in "Im Team klaeren": keine gemeinsame Uebung, kein Konflikt-Workshop. */
export function safetyOverride(state: CheckState): boolean {
  if (state.focus !== "team" || !state.q2) return false;
  return worldByKey("team").q2.options.some((o) => o.id === state.q2 && o.safety === true);
}

/** "Wenn ..., dann ..." - die Bausteine sind kleingeschrieben und ohne Satzzeichen am Ende. */
export function planSentence(wenn: string, dann: string): string {
  return `Wenn ${wenn.trim()}, dann ${dann.trim()}.`;
}

/**
 * Zustand, an dem sich die Kernaussage messen muss. Der gewaehlte Bedarf hat Vorrang vor der Karte: Wer "mir fehlen Zeit,
 * Geld, Zugang" waehlt, bekommt nie einen Satz, der Ausweichen unterstellt - auch wenn die Karte Reibung zeigt.
 */
export function insightState(state: CheckState): MapState | null {
  if (state.need === "ressourcen") return "rahmen";
  if (state.need === "orientierung") return "unklar";
  return isWorld(state.focus) ? mapStateOf(state, state.focus) : null;
}

/** Kernaussage: Ursache vor Rueckfall; passt sie nicht zum Zustand, die Fassung fuer Rahmen/offen - sonst keine (dann traegt die Ueberschrift des Themas). */
export function insightFor(state: CheckState): Insight | null {
  if (isNeutral(state) || !isWorld(state.focus)) return null;
  const set = INSIGHTS[state.focus];
  const cause = state.q1 && !state.q1.endsWith("_offen") ? set.causes[state.q1] : undefined;
  const candidate = cause ?? set.general;
  const s = insightState(state);
  if (!candidate.fits || (s !== null && candidate.fits.includes(s))) return { head: candidate.head, body: candidate.body };
  if (s === "rahmen" || s === "unklar") return set[s];
  return null;
}

/** Wenn-Teil: passt die Ursache nicht zum gewaehlten Schritt, nimmt ein neutraler Ausloeser ihren Platz ein. */
export function planWenn(world: WorldKey, q1Id: string, q1Wenn: string, q2Id: string): string {
  const pairs = PLAN_PAIRS[q2Id];
  return !pairs || pairs.includes(q1Id) ? q1Wenn : NEUTRAL_WENN[world];
}

export type ResultModel = {
  world: WorldKey;
  title: string;
  headline: string;
  /** Die Kernaussage (Kopf in der Schreibschrift, darunter ein, zwei Saetze) - oder null, dann traegt headline. */
  kern: Insight | null;
  research: Research;
  /** Erklaerung unter dem naechsten Schritt: bei einer Uebung die Ursache, sonst der Bedarf. */
  explain: string | null;
  goalLead: string | null;
  mirror: string | null;
  insight: string | null;
  needCopy: string | null;
  main: { kind: "need" | "exercise"; text: string };
  optionalExercise: string | null;
  plan: { wenn: string; dann: string; sentence: string; check: string } | null;
  safety: boolean;
  pattern: Pattern | null;
};

export function composeResult(state: CheckState): ResultModel | null {
  if (isNeutral(state) || !isWorld(state.focus) || !state.need) return null;
  const world = worldByKey(state.focus);
  const need = NEEDS.find((n) => n.id === state.need)!;
  const answer = effectiveAnswers(state).find((a) => a.world === world.key);
  const option = answer ? world.options.find((o) => o.id === answer.optionId) : undefined;
  const q1 = world.q1.options.find((o) => o.id === state.q1) ?? null;
  const q2 = world.q2.options.find((o) => o.id === state.q2) ?? null;
  const exercise = q2?.text ?? null;
  const main = need.mode === "exercise" || !need.action
    ? { kind: "exercise" as const, text: exercise ?? need.copy ?? "" }
    : { kind: "need" as const, text: need.action };
  const wenn = q1 && q2 ? planWenn(world.key, q1.id, q1.wenn, q2.id) : null;
  return {
    world: world.key,
    title: world.title,
    headline: world.headline,
    kern: insightFor(state),
    research: (state.q1 ? INSIGHTS[world.key].causes[state.q1]?.research : undefined) ?? INSIGHTS[world.key].research,
    explain: main.kind === "exercise" ? (q1?.text ?? need.copy) : need.copy,
    goalLead: GOALS.find((g) => g.id === state.goal)?.lead ?? null,
    mirror: option?.mirror ?? null,
    insight: q1?.text ?? null,
    needCopy: need.copy,
    main,
    optionalExercise: main.kind === "need" ? exercise : null,
    plan: q1 && q2 && wenn ? { wenn, dann: q2.dann, sentence: planSentence(wenn, q2.dann), check: q2.check } : null,
    safety: safetyOverride(state),
    pattern: findPattern(state),
  };
}

/** Ablauf, aus dem Zustand neu berechnet: Phasenwechsel aendert nur die passenden Karten. */
export function stepsFor(state: CheckState): Step[] {
  const { worlds, optional } = stageWorlds(state.stage);
  const extras = order(state.extra.filter((k) => optional.includes(k)));
  const steps: Step[] = ["stage", "goal", ...worlds.map((w) => `card:${w}` as Step)];
  if (optional.length > 0) steps.push("extra", ...extras.map((w) => `card:${w}` as Step));
  steps.push("focus");
  if (state.focus !== "neutral") steps.push("need");
  if (!isNeutral(state)) steps.push("q1", "q2");
  steps.push("result");
  return steps;
}

export function canContinue(state: CheckState, step: Step): boolean {
  if (step === "stage") return state.stage !== null;
  if (step === "goal") return state.goal !== null;
  if (step === "extra" || step === "result") return true;
  if (step === "focus") return state.focus !== null;
  if (step === "need") return state.need !== null;
  if (step === "q1") return state.q1 !== null;
  if (step === "q2") return state.q2 !== null;
  const world = step.slice(5) as WorldKey;
  return Boolean(state.answers[world]);
}

/** Fokuswechsel verwirft die Vertiefung; ein anderer Fokus ist ein anderes Gespraech. */
export function withFocus(state: CheckState, focus: WorldKey | "neutral"): CheckState {
  return state.focus === focus ? state : { ...state, focus, q1: null, q2: null };
}

// ---------------------------------------------------------------------------
// Weiterfuehrende Links: nur, was es wirklich gibt; nie aus Ressourcenmangel ein Kaufangebot.
// ---------------------------------------------------------------------------

export type CheckResources = {
  loggedIn: boolean;
  /** Veroeffentlichte Workshops (nur wenn die Workshop-Seite offen ist). */
  workshops: { area: WorldKey | null; title: string; href: string }[];
  /** Blog-Kategorien, in denen etwas veroeffentlicht ist. */
  articleCategories: string[];
};

export const NO_RESOURCES: CheckResources = { loggedIn: false, workshops: [], articleCategories: [] };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]+/g, " ").trim();

export function nextLinks(state: CheckState, resources: CheckResources): { platform: string | null; article: string | null; workshop: { title: string; href: string } | null } {
  if (isNeutral(state) || !isWorld(state.focus)) return { platform: null, article: null, workshop: null };
  const world = worldByKey(state.focus);
  const need = NEEDS.find((n) => n.id === state.need);
  const article = resources.articleCategories.includes(world.blogCategory) ? `/blog/kategorie/${world.blogCategory}` : null;
  const platform = resources.loggedIn ? world.platformPath : null;
  let workshop: { title: string; href: string } | null = null;
  if (!need?.quietSelling && !safetyOverride(state)) {
    const inArea = resources.workshops.filter((w) => w.area === world.key);
    const wanted = world.workshops.filter((h) => !h.onlyIfQ1 || h.onlyIfQ1 === state.q1);
    const byTitle = wanted.map((h) => inArea.find((w) => norm(w.title) === norm(h.title))).find(Boolean);
    const fallback = world.workshops.some((h) => h.excludedOnSafety) ? null : inArea[0];
    const hit = byTitle ?? fallback ?? null;
    workshop = hit ? { title: hit.title, href: hit.href } : null;
  }
  return { platform, article, workshop };
}

// ---------------------------------------------------------------------------
// Eingaben von aussen (Mail, Statistik): nur bekannte IDs, alles andere faellt weg.
// ---------------------------------------------------------------------------

export function parseCheckState(value: unknown): CheckState | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const stage = (STAGE_IDS as readonly string[]).includes(String(v.stage)) ? (v.stage as StageId) : null;
  if (!stage) return null;
  const goal = (GOAL_IDS as readonly string[]).includes(String(v.goal)) ? (v.goal as GoalId) : null;
  const answers: Partial<Record<WorldKey, string>> = {};
  const rawAnswers = v.answers && typeof v.answers === "object" ? (v.answers as Record<string, unknown>) : {};
  for (const key of WORLD_KEYS) {
    const id = rawAnswers[key];
    if (typeof id === "string" && answerState(key, id) !== null) answers[key] = id;
  }
  const extra = Array.isArray(v.extra) ? order(v.extra.filter(isWorld)) : [];
  const focus = v.focus === "neutral" ? "neutral" : isWorld(v.focus) ? v.focus : null;
  const need = (NEED_IDS as readonly string[]).includes(String(v.need)) ? (v.need as NeedId) : null;
  const world = isWorld(focus) ? worldByKey(focus) : null;
  const q1 = world && world.q1.options.some((o) => o.id === v.q1) ? String(v.q1) : null;
  const q2 = world && world.q2.options.some((o) => o.id === v.q2) ? String(v.q2) : null;
  return { stage, goal, answers, extra, focus, need, q1, q2 };
}

/** Was mit "Ja, anonym mitzaehlen" gespeichert wird: nur IDs, nur sichtbare Welten, nichts Freies. */
export function statsRecord(state: CheckState) {
  const answers: Partial<Record<WorldKey, string>> = {};
  for (const a of effectiveAnswers(state)) answers[a.world] = a.optionId;
  return {
    stage: state.stage,
    goal: state.goal,
    answers,
    focus: state.focus,
    need: isNeutral(state) && state.focus === "neutral" ? null : state.need,
    q1: isNeutral(state) ? null : state.q1,
    q2: isNeutral(state) ? null : state.q2,
    pattern: findPattern(state)?.id ?? null,
  };
}

/** Anonyme Zaehler: nur diese Namen, nie ein Inhalt. */
export const CHECK_EVENTS = [
  "view", "start", "goal", "cards", "extra_added", "focus", "need", "deep", "result", "result_neutral",
  "print", "change_topic", "restart", "mail_result", "mail_newsletter", "workshop_click", "article_click", "platform_click",
  "stats_yes", "stats_no",
] as const;
export type CheckEvent = (typeof CHECK_EVENTS)[number];
export const isCheckEvent = (v: unknown): v is CheckEvent => typeof v === "string" && (CHECK_EVENTS as readonly string[]).includes(v);
