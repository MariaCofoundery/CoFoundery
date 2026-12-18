/**
 * Bausteine der Stilregeln v2 (Designbefund 18.12.2026). Eine Stelle fuer Knopf, Feld, Karte, Chip und
 * Hinweis - Seiten setzen diese Klassen zusammen, statt eigene Ketten zu schreiben. Die Werte dahinter
 * (bg-action, rounded-control, text-body ...) stehen als Grundwerte in src/app/globals.css (@theme).
 *
 * Regeln, die hier eingebaut sind:
 * - Ein Haupt-Knopf je Flaeche, gedecktes Lila. Kein Verlauf auf Knoepfen.
 * - Drei Ecken: control 10px (Knopf, Feld), card 16px (Karte, Hinweis), panel 24px (Markenflaeche).
 * - Nichts unter 12px (text-micro).
 * - Es gibt bewusst keinen Baustein fuer das kleine gesperrte Label ueber einer Ueberschrift.
 */

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger" | "onNight";
export type ButtonSize = "md" | "sm";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-control font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

const BUTTON_SIZE: Record<ButtonSize, string> = {
  md: "min-h-11 px-4.5 text-body",
  sm: "min-h-9 px-3 text-small",
};

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-action text-white hover:bg-action-strong",
  secondary: "border border-line-strong bg-surface text-ink hover:border-action/40 hover:bg-action-soft/60",
  quiet: "text-action-ink hover:bg-action-soft",
  danger: "border border-alert/30 bg-surface text-alert hover:bg-alert-soft",
  onNight: "border border-white/25 bg-white/5 text-white hover:bg-white/12 focus-visible:ring-offset-night",
};

/** Klassen fuer einen Knopf oder einen Link, der wie ein Knopf aussieht. */
export function button(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra = ""): string {
  return [BUTTON_BASE, BUTTON_SIZE[size], BUTTON_VARIANT[variant], extra].filter(Boolean).join(" ");
}

export const FIELD =
  "w-full rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-body text-ink outline-none transition placeholder:text-muted/70 focus:border-action focus:ring-4 focus:ring-action/15";
export const FIELD_LABEL = "text-small font-semibold text-ink";
export const FIELD_HINT = "text-small text-muted";

/** Eine Karte nur dort, wo etwas eine Einheit ist. Kasten im Kasten vermeiden - innen Linien. */
export const CARD = "rounded-card border border-line bg-surface p-5 md:p-6";
/** Karte, die man anklickt: hebt sich leicht (ohne Bewegung, wenn weniger Bewegung eingestellt ist). */
export const CARD_LINK =
  "block rounded-card border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-action/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action motion-reduce:transition-none motion-reduce:hover:translate-y-0";
/** Die Markenflaeche: Nachtblau mit Lichtschein. Hoechstens eine je Seite. */
export const NIGHT_PANEL = "brand-panel rounded-panel p-6 md:p-8";

export type Tone = "neutral" | "action" | "glow" | "ok" | "wait" | "alert";

const CHIP_TONE: Record<Tone, string> = {
  neutral: "border border-line bg-page text-ink-soft",
  action: "bg-action-soft text-action-ink",
  glow: "bg-glow-soft text-glow-ink",
  ok: "bg-ok-soft text-ok",
  wait: "bg-wait-soft text-wait",
  alert: "bg-alert-soft text-alert",
};

/** Kleiner Zustand: erledigt, wartet, neu. Farbe nur fuer Zustaende, nie zur Zierde. */
export function chip(tone: Tone = "neutral"): string {
  return `inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-micro font-semibold ${CHIP_TONE[tone]}`;
}

const NOTICE_TONE: Record<Tone, string> = {
  neutral: "border-line bg-page text-ink-soft",
  action: "border-action/20 bg-action-soft text-ink",
  glow: "border-glow/30 bg-glow-soft text-ink",
  ok: "border-ok/20 bg-ok-soft text-ok",
  wait: "border-wait/20 bg-wait-soft text-wait",
  alert: "border-alert/20 bg-alert-soft text-alert",
};

/** Hinweis oder Fehlermeldung im Fluss der Seite. */
export function notice(tone: Tone = "neutral"): string {
  return `rounded-card border px-4 py-3 text-small ${NOTICE_TONE[tone]}`;
}
