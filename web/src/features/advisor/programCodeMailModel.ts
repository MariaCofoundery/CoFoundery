/**
 * Programmcode per E-Mail (03.12.2026): Adressen aus einem Feld lesen. Rein und testbar.
 *
 * Getrennt durch Komma, Semikolon, Leerzeichen oder Zeilenumbruch; doppelte fallen weg; hoechstens 20 je Versand. Eine einzige
 * ungueltige Adresse stoppt den ganzen Versand, damit niemand glaubt, alle haetten eine Mail bekommen.
 */
export const CODE_MAIL_MAX = 20;
const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

export type RecipientList = { emails: string[]; invalid: string[]; tooMany: boolean };

export function parseRecipientList(raw: string): RecipientList {
  const parts = raw.split(/[\s,;]+/).map((part) => part.trim().toLowerCase()).filter(Boolean);
  const unique = [...new Set(parts)];
  const invalid = unique.filter((email) => email.length > 200 || !EMAIL.test(email));
  const emails = unique.filter((email) => !invalid.includes(email));
  return { emails, invalid, tooMany: unique.length > CODE_MAIL_MAX };
}

/** Wohin die Mail fuehrt: zur veroeffentlichten Programmseite mit eingetragenem Code, sonst direkt zum Beitritt. */
export function codeMailUrl(origin: string, code: string, page: { slug: string | null; published: boolean }): string {
  return page.published && page.slug
    ? `${origin}/p/${encodeURIComponent(page.slug)}?code=${encodeURIComponent(code)}`
    : `${origin}/programm/code/${encodeURIComponent(code)}`;
}
