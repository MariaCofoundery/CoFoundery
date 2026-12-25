/**
 * Der Steckbrief der Fachleute (Etappe B, 20270708120000): Titelzeile, ein Satz, "Ueber mich", "Was ich mitbringe"
 * und ein eigener Satz. Alles freiwillig, leere Felder erscheinen nicht. Keine Angaben zu Geschlecht, Herkunft oder
 * Alter, keine Noten. Ohne "server-only", weil die Live-Vorschau im Editor dieselben Grenzen braucht.
 */

export type ExpertStory = {
  headline: string | null;
  intro: string | null;
  about: string | null;
  education: string | null;
  training: string | null;
  experience: string | null;
  approach: string | null;
  quote: string | null;
};

/** Dieselben Grenzen wie advisor_public_profiles_story_lengths. */
export const STORY_LIMITS = {
  headline: 90,
  intro: 220,
  about: 1500,
  education: 400,
  training: 400,
  experience: 400,
  approach: 400,
  quote: 280,
} as const satisfies Record<keyof ExpertStory, number>;

export const STORY_KEYS = Object.keys(STORY_LIMITS) as (keyof ExpertStory)[];

export const BACKGROUND_KEYS = ["education", "training", "experience", "approach"] as const;
export type BackgroundKey = (typeof BACKGROUND_KEYS)[number];

export type ChecklistItem = "photo" | "headline" | "intro" | "about" | "background" | "officeHours" | "packages";

/**
 * Was dem Profil noch fehlt, damit es vertraut wirkt. Eine Liste offener Punkte - bewusst ohne Prozent oder Balken.
 * Pakete zaehlen erst ab Stufe 3, vorher gibt es sie nicht.
 */
export function storyChecklist(input: {
  story: ExpertStory | null;
  photo: boolean;
  officeHours: boolean;
  tier: number;
  hasLivePackage: boolean;
}): { item: ChecklistItem; done: boolean }[] {
  const story = input.story;
  const items: { item: ChecklistItem; done: boolean }[] = [
    { item: "photo", done: input.photo },
    { item: "headline", done: Boolean(story?.headline) },
    { item: "intro", done: Boolean(story?.intro) },
    { item: "about", done: Boolean(story?.about) },
    { item: "background", done: BACKGROUND_KEYS.some((key) => Boolean(story?.[key])) },
    { item: "officeHours", done: input.officeHours },
  ];
  if (input.tier >= 3) items.push({ item: "packages", done: input.hasLivePackage });
  return items;
}
