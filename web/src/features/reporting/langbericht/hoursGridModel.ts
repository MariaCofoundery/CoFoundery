/**
 * Das Stundenbild (09.12.2026) ohne Darstellung: die gewaehlten Stufen je Person und wo eine Erwartung ueber dem liegt, was andere einbringen
 * koennen. Keine Rechnung, keine Summe, keine Wertung - nur ein Vergleich von Stufen fuer einen beschreibenden Satz.
 */
export type HoursGridData = { bands: string[]; people: { id: string; name: string; own: number | null; expected: number | null; future?: number | null; futureIsNow?: boolean }[] };

export function hoursGaps(grid: HoursGridData): { id: string; name: string; expected: number; below: { name: string; own: number }[] }[] {
  return grid.people.flatMap((person) => {
    if (person.expected === null) return [];
    const below = grid.people
      .filter((other) => other.id !== person.id && other.own !== null && other.own < person.expected!)
      .map((other) => ({ name: other.name, own: other.own! }));
    return below.length > 0 ? [{ id: person.id, name: person.name, expected: person.expected, below }] : [];
  });
}

