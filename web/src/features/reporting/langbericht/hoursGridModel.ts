/**
 * Das Stundenbild (09.12.2026) ohne Darstellung: die gewaehlten Stufen je Person und wo eine Erwartung ueber dem liegt, was andere einbringen
 * koennen. Keine Rechnung, keine Summe, keine Wertung - nur ein Vergleich von Stufen fuer einen beschreibenden Satz.
 */
export type HoursGridData = { bands: string[]; people: { id: string; name: string; own: number | null; expected: number | null; future?: number | null; futureIsNow?: boolean; futureExpected?: number | null }[] };

export function hoursGaps(grid: HoursGridData, when: "now" | "later" = "now"): { id: string; name: string; expected: number; below: { name: string; own: number }[] }[] {
  // Jetzt: erwartet (C09) gegen bringt ein (C07). Spaeter: erwartet (C12) gegen bringt als Haupttaetigkeit ein (C08 bzw. jetzt, wenn schon Haupttaetigkeit).
  const expectedOf = (person: HoursGridData["people"][number]) => (when === "now" ? person.expected : person.futureExpected ?? null);
  const ownOf = (person: HoursGridData["people"][number]) => (when === "now" ? person.own : person.future ?? null);
  return grid.people.flatMap((person) => {
    const expected = expectedOf(person);
    if (expected === null) return [];
    const below = grid.people
      .filter((other) => other.id !== person.id && ownOf(other) !== null && ownOf(other)! < expected)
      .map((other) => ({ name: other.name, own: ownOf(other)! }));
    return below.length > 0 ? [{ id: person.id, name: person.name, expected, below }] : [];
  });
}
