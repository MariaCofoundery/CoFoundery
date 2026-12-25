import { CONNECT_TOPICS } from "@/features/connect/connectFilterCatalog";
import type { ExpertTopic } from "@/features/experts/topics";

/**
 * Themen-Bruecke (Etappe D, 25.12.2026 mit Maria): Connect kennt 44 Themen als Freitext-Vorschlaege, die Fachleute zehn
 * feste Felder. Diese Zuordnung verbindet beide, ohne die Listen zu vermischen: Sucht jemand in Connect nach einem Thema,
 * fuer das es Fachleute gibt, zeigt Connect einen Weg dorthin. Branchen (Energie, Handwerk ...) haben bewusst kein Feld -
 * dort hilft das Netzwerk, nicht eine Fachperson. Ein Test haelt fest, dass jedes Connect-Thema hier eingeordnet ist.
 */
export const CONNECT_TO_EXPERT_TOPIC: Readonly<Record<string, ExpertTopic | null>> = {
  "Strategie & Geschäftsmodell": "strategy",
  Vertrieb: "sales",
  "Marketing & Marke": "brand",
  Kundengewinnung: "sales",
  Produktentwicklung: "product",
  "Software & Technik": "product",
  "KI & Daten": "data_ai",
  "Design & UX": "product",
  "Recht & Verträge": "legal",
  Datenschutz: "legal",
  "Patente & Schutzrechte": "legal",
  "Steuern & Buchhaltung": "finance",
  "Finanzierung & Investoren": "finance",
  "Förderung & Zuschüsse": "finance",
  "Gründung & Anteile": "founding",
  "Team & Personal": "team",
  Führung: "leadership",
  "Operations & Prozesse": "founding",
  "Einkauf & Lieferketten": null,
  "Produktion & Hardware": null,
  Logistik: null,
  "E-Commerce & Handel": "sales",
  "Pitch & Präsentation": "brand",
  "Netzwerk & Kontakte": null,
  "Mentoring & Coaching": "leadership",
  "Community-Aufbau": "brand",
  Internationalisierung: "strategy",
  "Nachfolge & Übernahme": "founding",
  "Forschung & Wissenschaft": null,
  "Nachhaltigkeit & Klima": null,
  Energie: null,
  Mobilität: null,
  "Gesundheit & Pflege": null,
  "Bildung & Weiterbildung": null,
  Handwerk: null,
  "Industrie & Mittelstand": null,
  "Immobilien & Bau": null,
  "Landwirtschaft & Ernährung": null,
  "Tourismus & Gastronomie": null,
  Finanzdienstleistungen: null,
  "Medien & Inhalte": null,
  "Soziales & Gemeinwohl": null,
  "Öffentliche Hand & Verwaltung": null,
  "Freelancing & Selbstständigkeit": "founding",
};

/**
 * Welches Fachleute-Feld zu einem Suchtext in Connect passt: erst der genaue Name eines Connect-Themas, dann dessen
 * Suchbegriffe ("enthaelt", wie der Connect-Filter selbst). Kurze Texte (unter drei Zeichen) bleiben ohne Treffer.
 */
export function expertTopicForSearch(text: string | null | undefined): ExpertTopic | null {
  const value = (text ?? "").trim().toLowerCase();
  if (value.length < 3) return null;
  const exact = CONNECT_TOPICS.find((entry) => entry.label.toLowerCase() === value);
  if (exact) return CONNECT_TO_EXPERT_TOPIC[exact.label] ?? null;
  // Der laengste passende Begriff gewinnt: "Datenschutzbeauftragte" gehoert zu Datenschutz, nicht zu "daten" bei KI.
  // Passt der laengste Begriff zu einer Branche (ohne Feld), gibt es keinen Hinweis.
  const padded = ` ${value} `;
  let best: { length: number; topic: ExpertTopic | null } | null = null;
  for (const entry of CONNECT_TOPICS) {
    for (const term of entry.terms) {
      const hit = term.endsWith(" ") ? padded.includes(` ${term}`) : value.includes(term);
      if (hit && (!best || term.trim().length > best.length)) best = { length: term.trim().length, topic: CONNECT_TO_EXPERT_TOPIC[entry.label] ?? null };
    }
  }
  return best?.topic ?? null;
}
