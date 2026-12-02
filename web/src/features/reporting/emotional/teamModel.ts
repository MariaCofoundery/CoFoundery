import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_FAMILIES, type EcFamily } from "@/features/reporting/emotional/families";
import { ecAreaTop, ecFamilyStates, type EcFamilyState, type EcRefGroup, type EcTop } from "@/features/reporting/emotional/model";

/**
 * Teamvergleich „Emotionale Kompetenzen“ (02.12.2026). Rechnet nur aus dem, was get_ec_team liefert: je Person nur
 * die Bereiche, die beide freigegeben haben. Liefert Zustaende; die Saetze stehen unter `report.team.*`.
 * Vergleicht Vorgehensweisen, nicht Personen: kein Gesamtwert, keine Rangfolge, kein „passt“ oder „passt nicht“.
 */
export const EC_SHAREABLE_AREAS = ["WAHR", "REG", "KON", "FB", "REF", "UNS"] as const;
export type EcShareableArea = (typeof EC_SHAREABLE_AREAS)[number];
export const EC_TEAM_TALK_TOPIC: Readonly<Record<EcShareableArea, string>> = Object.freeze({
  WAHR: "communication", REG: "communication", KON: "conflict_deadlock", FB: "communication", REF: "communication", UNS: "communication",
});

export type EcTeamPerson = { personId: string; name: string; isViewer: boolean; hasResult: boolean; visibleAreas: string[]; answers: EcStoredAnswer[] };
export type EcTeamArea = {
  area: EcShareableArea;
  people: { personId: string; name: string; isViewer: boolean; top: EcTop | EcRefGroup | null; uns?: { caught: boolean; spreading: boolean; sharing: boolean; steadying: boolean } }[];
  pattern: "same" | "different" | "mixed";
  /** Kombination aus „alle lassen sich anstecken“ und „wer faengt auf“ (niemand, einige, alle). */
  uns?: EcTeamUns;
  steadyCount?: number;
};
export const EC_TEAM_UNS = ["allCaughtNoSteady", "allCaughtSomeSteady", "allCaughtAllSteady", "noSteady", "someSteady", "allSteady"] as const;
export type EcTeamUns = (typeof EC_TEAM_UNS)[number];
export type EcTeamModel = {
  /** Mindestens zwei Personen mit einem gemeinsam sichtbaren Bereich; sonst gibt es noch nichts zu vergleichen. */
  ready: boolean;
  count: number;
  people: { personId: string; name: string; isViewer: boolean; initial: string; states: Record<EcFamily, EcFamilyState> | null }[];
  strengths: EcFamily[];
  practice: EcFamily[];
  differences: { family: EcFamily; often: string[]; rarely: string[] }[];
  areas: EcTeamArea[];
};

const agrees = (a: EcStoredAnswer | undefined) => ((a?.scale_value ?? 0) >= 4);
const initialOf = (name: string) => (name.trim()[0] ?? "?").toUpperCase();

export function buildEcTeam(people: EcTeamPerson[]): EcTeamModel {
  const withData = people.filter(p => p.hasResult && p.visibleAreas.length > 0);
  const scenarioPeople = withData.filter(p => p.answers.some(a => a.most_option));
  const states = new Map(scenarioPeople.map(p => [p.personId, ecFamilyStates(p.answers)]));
  const everyone = (pred: (s: Record<EcFamily, EcFamilyState>) => boolean) => scenarioPeople.length >= 2 && scenarioPeople.every(p => pred(states.get(p.personId)!));

  const strengths = EC_FAMILIES.filter(f => everyone(s => s[f] === "oft"));
  const practice = EC_FAMILIES.filter(f => everyone(s => s[f] === "selten"));
  const differences = scenarioPeople.length < 2 ? [] : EC_FAMILIES.flatMap(f => {
    const often = scenarioPeople.filter(p => states.get(p.personId)![f] === "oft").map(p => p.name);
    const rarely = scenarioPeople.filter(p => states.get(p.personId)![f] === "selten").map(p => p.name);
    return often.length > 0 && rarely.length > 0 ? [{ family: f, often, rarely }] : [];
  });

  const areas: EcTeamArea[] = EC_SHAREABLE_AREAS.flatMap((area): EcTeamArea[] => {
    const inArea = withData.filter(p => p.visibleAreas.includes(area));
    if (inArea.length < 2) return [];
    if (area === "UNS") {
      const rows = inArea.map(p => {
        const by = new Map(p.answers.map(a => [a.item_key, a]));
        return { personId: p.personId, name: p.name, isViewer: p.isViewer, top: null,
          uns: { caught: agrees(by.get("UNS-01")), spreading: agrees(by.get("UNS-04")), sharing: agrees(by.get("UNS-02")), steadying: agrees(by.get("UNS-03")) } };
      });
      const steadyCount = rows.filter(r => r.uns.steadying).length;
      const steady = steadyCount === 0 ? "NoSteady" : steadyCount === rows.length ? "AllSteady" : "SomeSteady";
      const uns = (rows.every(r => r.uns.caught) ? `allCaught${steady}` : steady[0].toLowerCase() + steady.slice(1)) as EcTeamUns;
      return [{ area, people: rows, pattern: "mixed" as const, uns, steadyCount }];
    }
    const rows = inArea.map(p => ({ personId: p.personId, name: p.name, isViewer: p.isViewer, top: ecAreaTop(p.answers, area) }));
    const clear = rows.map(r => r.top).filter(t => t !== "mixed");
    const pattern = clear.length < 2 ? "mixed" as const : new Set(clear).size === 1 && clear.length === rows.length ? "same" as const : new Set(clear).size > 1 ? "different" as const : "mixed" as const;
    return [{ area, people: rows, pattern }];
  });

  return {
    ready: areas.length > 0,
    count: withData.length,
    people: withData.map(p => ({ personId: p.personId, name: p.name, isViewer: p.isViewer, initial: initialOf(p.name), states: states.get(p.personId) ?? null })),
    strengths, practice, differences, areas,
  };
}
