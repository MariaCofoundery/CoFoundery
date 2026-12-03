/**
 * Eine persoenliche Zeile in der Einladungsmail (03.12.2026): Wer einlaedt, darf der Mail ein paar eigene Saetze mitgeben. Nur Text -
 * kein HTML, keine Formatierung -, hoechstens 500 Zeichen, nichts wird gespeichert. Die Mail nennt weiter die Organisation als Absender
 * und den Hinweis, was das Programm sehen darf; die eigenen Saetze ersetzen davon nichts.
 */
export const MAIL_NOTE_MAX = 500;

export function cleanMailNote(raw: unknown): string {
  return String(raw ?? "")
    .replace(/\r\n?/g, "\n")
    // Steuerzeichen raus (ausser Zeilenumbruch), mehr als eine Leerzeile wird eine.
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAIL_NOTE_MAX)
    .trim();
}
