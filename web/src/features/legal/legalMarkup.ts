/**
 * Auszeichnung fuer Rechtstexte - als Daten, nie als HTML: Die Seite baut daraus React-Elemente, eingefuegtes HTML
 * kommt nie durch.
 *   "# " "## " "### "  Ueberschriften (auf der Seite h2, h3, h4; h1 ist der Titel)
 *   "- "               Aufzaehlung
 *   "1. "              nummerierte Liste (die erste Zahl zaehlt)
 *   **fett**  *kursiv*  [Text](https://adresse) oder [Text](/pfad-in-der-app)
 *   "%% "              interne Notiz (Pruefhinweise): nur in der Admin-Vorschau, nie oeffentlich. Die Datenbank
 *                      liefert sie gar nicht erst aus (get_legal_text, 20270705120000).
 * Zeilen eines Absatzes bleiben Zeilen (Anschrift im Impressum); eine Leerzeile beginnt einen neuen Absatz.
 */
export type LegalInline =
  | { kind: "text"; text: string }
  | { kind: "strong"; text: string }
  | { kind: "em"; text: string }
  | { kind: "link"; text: string; href: string }
  | { kind: "break" };
export type LegalBlock =
  | { kind: "heading"; level: 2 | 3 | 4; inline: LegalInline[] }
  | { kind: "paragraph"; inline: LegalInline[] }
  | { kind: "bullets"; items: LegalInline[][] }
  | { kind: "numbered"; start: number; items: LegalInline[][] }
  | { kind: "note"; lines: string[] };

export const LEGAL_NOTE = /^%%( |$)/;

const TOKEN = /\[([^\]\n]+)\]\((https:\/\/[^\s)]+|\/(?!\/)[^\s)]*)\)|\*\*([^*\n]+?)\*\*|(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?![*\w])/g;

export function parseLegalInline(text: string): LegalInline[] {
  const out: LegalInline[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const start = (m.index ?? 0) + (m[4] ? m[4].length : 0);
    if (start > last) out.push({ kind: "text", text: text.slice(last, start) });
    if (m[1] !== undefined) out.push({ kind: "link", text: m[1], href: m[2] });
    else if (m[3] !== undefined) out.push({ kind: "strong", text: m[3] });
    else out.push({ kind: "em", text: m[5] });
    last = (m.index ?? 0) + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

export function parseLegal(text: string, { notes = false }: { notes?: boolean } = {}): LegalBlock[] {
  const out: LegalBlock[] = [];
  let paragraph: string[] = [];
  let bullets: string[] = [];
  let numbered: { start: number; items: string[] } | null = null;
  let note: { kind: "note"; lines: string[] } | null = null;
  const flushParagraph = () => {
    if (paragraph.length) {
      out.push({ kind: "paragraph", inline: paragraph.flatMap((line, index) => [...(index ? [{ kind: "break" } as const] : []), ...parseLegalInline(line)]) });
    }
    paragraph = [];
  };
  const flushLists = () => {
    if (bullets.length) out.push({ kind: "bullets", items: bullets.map(parseLegalInline) });
    if (numbered) out.push({ kind: "numbered", start: numbered.start, items: numbered.items.map(parseLegalInline) });
    bullets = [];
    numbered = null;
  };
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (LEGAL_NOTE.test(line)) {
      // Ohne Notizen so, als staende die Zeile nicht da - genau das liefert die Datenbank oeffentlich aus.
      if (!notes) continue;
      flushParagraph();
      flushLists();
      // Direkt aufeinanderfolgende Notizzeilen sind eine Notiz.
      if (note) note.lines.push(line.slice(3));
      else out.push((note = { kind: "note", lines: [line.slice(3)] }));
      continue;
    }
    note = null;
    if (line.trim() === "") {
      flushParagraph();
      flushLists();
      continue;
    }
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushLists();
      out.push({ kind: "heading", level: (heading[1].length + 1) as 2 | 3 | 4, inline: parseLegalInline(heading[2]) });
      continue;
    }
    if (line.startsWith("- ")) {
      flushParagraph();
      if (numbered) flushLists();
      bullets.push(line.slice(2));
      continue;
    }
    const number = /^(\d{1,3})\. (.+)$/.exec(line);
    if (number) {
      flushParagraph();
      if (bullets.length) flushLists();
      if (!numbered) numbered = { start: Number(number[1]), items: [] };
      numbered.items.push(number[2]);
      continue;
    }
    flushLists();
    paragraph.push(line);
  }
  flushParagraph();
  flushLists();
  return out;
}
