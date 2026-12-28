import type { TeamCapabilityReadout } from "@/features/capability/capabilityTeamData";
import { buildCapabilityTeamReadout, type TeamMemberSides } from "@/features/capability/capabilityTeamReadout";
import type { AreaSourcing, CapabilityArea, CapabilityFamily } from "@/features/capability/capabilityTypes";

/**
 * Beispieldaten fuer die Vorschau der Gruppenauswertung unter /advisor/beispiel?tab=group.
 *
 * Drei erfundene Personen, so wie die echte Seite sie zeigen wuerde: die Rollenlage wird mit derselben reinen
 * Funktion gerechnet (`buildCapabilityTeamReadout`) und mit demselben Bauteil gezeichnet, die Selbstbilder mit
 * demselben Bauteil wie unter /advisor/review/<id>. Nichts davon liegt in der Datenbank. Die Werte sind so
 * gewaehlt, dass mehrere Zustaende vorkommen (doppelter Anspruch, Luecke, offene Stelle, Einigkeit) - das ist
 * eine Anschauung, keine Aussage ueber echte Menschen.
 */
const FAMILIES: CapabilityFamily[] = [
  ["customer_market", 1],
  ["product_value", 2],
  ["strategy_business_model", 3],
  ["technology_delivery", 4],
  ["commercial_growth", 5],
  ["finance_funding", 6],
].map(([family_id, sort_order]) => ({ family_id: family_id as string, sort_order: sort_order as number }));

const AREAS: [string, string, AreaSourcing][] = [
  ["customer_discovery", "customer_market", "internal_only"],
  ["market_analysis", "customer_market", "component"],
  ["business_model", "strategy_business_model", "internal_only"],
  ["software_engineering", "technology_delivery", "depends"],
  ["technical_architecture", "technology_delivery", "depends"],
  ["marketing_brand", "commercial_growth", "component"],
  ["b2b_sales", "commercial_growth", "depends"],
  ["accounting_controlling", "finance_funding", "component"],
  ["fundraising", "finance_funding", "depends"],
];

const AREA_ROWS: CapabilityArea[] = AREAS.map(([area_id, family_id, sourcing], index) => ({ area_id, family_id, sourcing, sort_order: index + 1 }));

type Entry = [string, number | null, string | null];

const entries = (rows: Entry[]) => rows.map(([areaId, applicationLevel, ownershipWish]) => ({ areaId, applicationLevel, ownershipWish }));

export function buildExampleGroup(names: string[]) {
  const [anna, ben, carla] = [names[0] ?? "A", names[1] ?? "B", names[2] ?? "C"];
  const members: TeamMemberSides[] = [
    {
      userId: "ex-anna",
      name: anna,
      entries: entries([
        ["customer_discovery", 4, "own"],
        ["business_model", 4, "own"],
        ["b2b_sales", 3, "own"],
        ["software_engineering", 1, "prefer_other"],
        ["fundraising", 2, "prefer_other"],
        ["accounting_controlling", 1, "prefer_external"],
      ]),
    },
    {
      userId: "ex-ben",
      name: ben,
      entries: entries([
        ["software_engineering", 5, "own"],
        ["technical_architecture", 4, "own"],
        ["customer_discovery", 2, "contribute"],
        ["fundraising", 1, "prefer_external"],
        ["accounting_controlling", 4, "prefer_external"],
        ["marketing_brand", 2, "prefer_other"],
      ]),
    },
    {
      userId: "ex-carla",
      name: carla,
      entries: entries([
        ["customer_discovery", 3, "own"],
        ["marketing_brand", 2, "own"],
        ["technical_architecture", 1, "prefer_other"],
        ["b2b_sales", 4, "contribute"],
        ["accounting_controlling", 2, "prefer_other"],
      ]),
    },
  ];
  const readout = buildCapabilityTeamReadout(members, AREA_ROWS, FAMILIES);
  const group: TeamCapabilityReadout = { readout, contributing: members.length, withDepth: members.length, memberCount: members.length };

  return { group, included: [anna, ben, carla] };
}
