import type { AppLocale } from "@/i18n/config";
import type { componentRows } from "@/features/reporting/workstyle/componentsModel";

/**
 * Saetze fuer „Wer was übernimmt (Komponenten)“ (Paket 3 der ausfuehrlichen Berichte, abgenommen am 04.12.2026,
 * https://claude.ai/artifact/Kun7azg6pABmyvoVCz9jED). Die Regeln dahinter (`componentRows`, was als „zu klären“ gilt) bleiben;
 * hier stehen nur die Worte. Je Zeile ein Satz mit Namen, ohne das Etikett zu wiederholen; nur `own` heisst „verantworten“.
 */
type Row = ReturnType<typeof componentRows>[number];
type Audience = "team" | "staff";
type Loc = "de" | "en";
const loc = (locale: AppLocale | string): Loc => (locale === "en" ? "en" : "de");
const listOf = (l: Loc, items: string[]) => new Intl.ListFormat(l, { type: "conjunction" }).format(items);
const WORDS_DE = ["", "einen", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"];
const WORDS_EN = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** „beide“ / „alle drei“ - nur fuer zwei bis vier Personen (groesser wird ein Team hier nicht). */
const allOf = (l: Loc, n: number) => (l === "de" ? (n === 2 ? "beide" : `alle ${WORDS_DE[n] ?? n}`) : n === 2 ? "both" : `all ${WORDS_EN[n] ?? n}`);

/** Die Lage einer Zeile in einem oder zwei Saetzen. */
export function componentSituation(row: Row, locale: AppLocale | string, audience: Audience = "team"): string {
  const l = loc(locale);
  const staff = audience === "staff";
  const owners = row.owners.map((c) => c.name);
  // Fehlt bei jemandem die Angabe oder der Wunsch ganz: „nicht alle haben dazu etwas angegeben“. „Noch offen“ ist eine Angabe.
  const missing = row.cells.some((c) => !c.entry || !c.entry.ownership_wish);
  const sentences: string[] = [];
  if (owners.length > 1) {
    sentences.push(
      l === "de"
        ? `${listOf(l, owners)} möchten das ${allOf(l, owners.length)} verantworten. ${staff ? "Das Team sollte absprechen, wer was übernimmt." : "Sprecht ab, wer was übernimmt."}`
        : `${listOf(l, owners)} ${allOf(l, owners.length)} want to take responsibility for this. ${staff ? "The team should agree on who takes on what." : "Agree on who takes on what."}`,
    );
  } else if (owners.length === 1) {
    const [name] = owners;
    sentences.push(
      row.states.includes("SINGLE_POINT_OF_FAILURE")
        ? l === "de"
          ? `Nur ${name} möchte das verantworten. ${staff ? `Das Team sollte klären, wer einspringt, wenn ${name} mal ausfällt.` : `Klärt, wer einspringt, wenn ${name} mal ausfällt.`}`
          : `Only ${name} wants to take responsibility for this. ${staff ? `The team should work out who steps in if ${name} is ever unavailable.` : `Work out who steps in if ${name} is ever unavailable.`}`
        : l === "de"
          ? `${name} möchte das verantworten.`
          : `${name} wants to take responsibility for this.`,
    );
  } else {
    sentences.push(
      missing
        ? l === "de"
          ? "Bisher möchte das niemand verantworten, und nicht alle haben dazu etwas angegeben."
          : "Nobody wants to take responsibility for this yet, and not everyone has entered something for it."
        : l === "de"
          ? "Bisher möchte das niemand verantworten."
          : "Nobody wants to take responsibility for this yet.",
    );
  }
  const grow = row.cells.filter((c) => c.entry?.ownership_wish === "grow_into").map((c) => c.name);
  if (grow.length) sentences.push(l === "de" ? `${listOf(l, grow)} ${grow.length === 1 ? "möchte" : "möchten"} hineinwachsen.` : `${listOf(l, grow)} ${grow.length === 1 ? "wants" : "want"} to grow into it.`);
  if (row.externalPreference.length) {
    const names = listOf(l, row.externalPreference);
    sentences.push(l === "de" ? `${names} ${row.externalPreference.length === 1 ? "würde" : "würden"} den Bereich lieber extern vergeben.` : `${names} would rather hand the area to someone outside.`);
  }
  return sentences.join(" ");
}

/** „Wer was verantworten möchte“: eine Zeile je Person mit mindestens einem Bereich, dann je doppelt gewuenschtem Bereich eine Zeile. */
export function ownershipLines(rows: Row[], areaName: (areaId: string) => string, locale: AppLocale | string): { people: { name: string; areas: string }[]; shared: string[]; none: string | null } {
  const l = loc(locale);
  const order: string[] = [];
  const byPerson = new Map<string, { name: string; areas: string[] }>();
  for (const row of rows) {
    for (const cell of row.cells) {
      if (!order.includes(cell.personId)) order.push(cell.personId);
      if (cell.entry?.ownership_wish !== "own") continue;
      const entry = byPerson.get(cell.personId) ?? { name: cell.name, areas: [] };
      entry.areas.push(areaName(row.area.area_id));
      byPerson.set(cell.personId, entry);
    }
  }
  const people = order.flatMap((id) => {
    const entry = byPerson.get(id);
    if (!entry) return [];
    const shown = entry.areas.length > 4 ? [...entry.areas.slice(0, 4), l === "de" ? `${WORDS_DE[entry.areas.length - 4] ?? entry.areas.length - 4} weitere` : `${WORDS_EN[entry.areas.length - 4] ?? entry.areas.length - 4} more`] : entry.areas;
    return [{ name: entry.name, areas: listOf(l, shown) }];
  });
  const shared = rows
    .filter((row) => row.owners.length > 1)
    .map((row) => {
      const names = listOf(l, row.owners.map((c) => c.name));
      const area = areaName(row.area.area_id);
      return l === "de"
        ? `Für ${area} möchten ${names} ${allOf(l, row.owners.length)} Verantwortung übernehmen. Das lohnt ein Gespräch.`
        : `${names} ${allOf(l, row.owners.length)} want to take responsibility for ${area}. Worth a conversation.`;
    });
  const none = people.length === 0
    ? l === "de" ? "Bisher hat niemand angegeben, einen Bereich verantworten zu wollen." : "Nobody has said yet that they want to take responsibility for an area."
    : null;
  return { people, shared, none };
}

/** Die drei Arten von Bereichen mit ihren Wegen - einmal oben statt in jeder aufgeklappten Zeile. */
export function sourcingKinds(locale: AppLocale | string, audience: Audience = "team"): { sourcing: "internal_only" | "component" | "depends"; meaning: string; ways: string[] }[] {
  const staff = audience === "staff";
  if (loc(locale) === "en")
    return [
      { sourcing: "internal_only", meaning: staff ? "Core. Someone in the team should take responsibility for it." : "Core. One of you should take responsibility for it.", ways: ["build it up in the team, with training or coaching", "bring someone on early if nobody has the time", "an advisor or mentor for a while"] },
      { sourcing: "component", meaning: "Can come in as a service, a tool or software.", ways: ["freelancer, agency, law firm or software", "bring it into the team later if it grows or gets expensive", "prepare it with software and AI"] },
      { sourcing: "depends", meaning: staff ? "Depends on what the team is building." : "Depends on what you are building.", ways: ["work it out together", "hand over single tasks and keep the direction", "learn, if someone wants to take the area on"] },
    ];
  return [
    { sourcing: "internal_only", meaning: staff ? "Gehört zum Kern. Jemand im Team sollte ihn verantworten." : "Gehört zum Kern. Jemand von euch sollte ihn verantworten.", ways: ["im Team aufbauen, mit Training oder Coaching", "früh jemanden an Bord holen, wenn niemand Zeit hat", "eine Advisorin oder ein Mentor auf Zeit"] },
    { sourcing: "component", meaning: "Kann als Dienstleistung, Werkzeug oder Software dazukommen.", ways: ["Freelancer, Agentur, Kanzlei oder Software", "später ins Team holen, wenn der Bereich wächst oder teuer wird", "mit Software und KI vorbereiten"] },
    { sourcing: "depends", meaning: staff ? "Hängt davon ab, was das Team baut." : "Hängt davon ab, was ihr baut.", ways: ["gemeinsam klären", "einzelne Aufgaben abgeben und die Richtung behalten", "lernen, wenn jemand den Bereich übernehmen will"] },
  ];
}
