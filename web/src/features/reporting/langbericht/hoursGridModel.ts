/**
 * Das Stundenbild (09.12.2026) ohne Darstellung: die gewaehlten Stufen je Person und wo eine Erwartung ueber dem liegt, was andere einbringen
 * koennen. Keine Rechnung, keine Summe, keine Wertung - nur ein Vergleich von Stufen fuer einen beschreibenden Satz.
 */
export type HoursGridData = { bands: string[]; people: { name: string; own: number | null; expected: number | null }[] };

export function hoursGaps(grid: HoursGridData): { name: string; expected: number; below: { name: string; own: number }[] }[] {
  return grid.people.flatMap((person) => {
    if (person.expected === null) return [];
    const below = grid.people
      .filter((other) => other.name !== person.name && other.own !== null && other.own < person.expected!)
      .map((other) => ({ name: other.name, own: other.own! }));
    return below.length > 0 ? [{ name: person.name, expected: person.expected, below }] : [];
  });
}

