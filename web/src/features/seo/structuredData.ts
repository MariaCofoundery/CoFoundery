import { BRAND_NAME } from "@/features/brand";

/**
 * Strukturierte Daten (schema.org, JSON-LD) fuer die oeffentlichen Seiten - SEO/GEO-Grundlage vom 26.12.2026.
 *
 * Suchmaschinen und KI-Suchen lesen daraus, wer hinter Made2Found steht und worum es geht. Darin steht nur, was auch
 * sichtbar auf der Seite oder im Impressum steht: Name, Logo, die Gruenderin mit ihrer eigenen Beschreibung
 * (Newsletter-Begruessung), die Fragen und Antworten der FAQ. Keine Mitglieder, keine Teams, keine Zahlen.
 * Rein (kein Server-Code), damit Seiten und Tests dasselbe benutzen.
 */
export const FOUNDER_NAME = "Maria Schulz";
/** Die Autorinnen-Seite: Ziel fuer die Person in den strukturierten Daten und fuer Autorenlinks im Blog. */
export const AUTHOR_PATH = "/maria-schulz";

export type FaqItem = { q: string; a: string };
type Json = Record<string, unknown>;

export const orgId = (origin: string) => `${origin}/#organization`;
export const founderId = (origin: string) => `${origin}/#maria-schulz`;
export const websiteId = (origin: string) => `${origin}/#website`;

export function organizationLd(origin: string, language: "de" | "en" = "de"): Json {
  return {
    "@type": "Organization",
    "@id": orgId(origin),
    name: BRAND_NAME,
    url: `${origin}/`,
    logo: { "@type": "ImageObject", url: `${origin}/brand/made2found-logo-on-light.png` },
    description:
      language === "en"
        ? "Made2Found helps co-founders talk openly about how they work, what they expect and what they agree on - before friction becomes a problem. No scores, no types."
        : "Made2Found hilft Mitgründer:innen, früh offen über Arbeitsweise, Erwartungen und Absprachen zu sprechen, bevor aus Reibung ein Problem wird. Ohne Score, ohne Typen.",
    founder: { "@id": founderId(origin) },
    areaServed: "DE",
    knowsLanguage: ["de", "en"],
  };
}

export function founderLd(origin: string, language: "de" | "en" = "de"): Json {
  return {
    "@type": "Person",
    "@id": founderId(origin),
    name: FOUNDER_NAME,
    url: `${origin}${AUTHOR_PATH}`,
    jobTitle: language === "en" ? "Business psychologist, coach and founder" : "Wirtschaftspsychologin, Coachin und Gründerin",
    image: `${origin}/brand/maria.jpg`,
    worksFor: { "@id": orgId(origin) },
    knowsAbout:
      language === "en"
        ? ["Founding teams", "Co-founder conflicts", "Business psychology", "Coaching", "Mediation"]
        : ["Gründungsteams", "Konflikte im Gründungsteam", "Wirtschaftspsychologie", "Coaching", "Mediation"],
  };
}

export function websiteLd(origin: string, language: "de" | "en" = "de"): Json {
  return { "@type": "WebSite", "@id": websiteId(origin), url: `${origin}/`, name: BRAND_NAME, inLanguage: language, publisher: { "@id": orgId(origin) } };
}

/** FAQ als strukturierte Daten - nur Fragen, die genau so sichtbar auf der Seite stehen. Leere Eintraege fallen weg. */
export function faqLd(items: readonly FaqItem[]): Json | null {
  const usable = items.filter((item) => item.q.trim() && item.a.trim());
  if (!usable.length) return null;
  return {
    "@type": "FAQPage",
    mainEntity: usable.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
  };
}

/** Ein Graph fuer eine Seite: die festen Knoten (Organisation, Gruenderin, Website) plus, was die Seite selbst beitraegt. */
export function pageGraph(origin: string, language: "de" | "en", extra: Array<Json | null> = []): Json {
  return {
    "@context": "https://schema.org",
    "@graph": [organizationLd(origin, language), founderLd(origin, language), websiteLd(origin, language), ...extra.filter((node): node is Json => Boolean(node))],
  };
}

/** Fuer <script type="application/ld+json">: "<" maskiert, damit kein Text das Script-Element schliessen kann. */
export function serializeJsonLd(data: Json): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * Das allgemeine Vorschaubild (src/app/opengraph-image.tsx). Seiten mit eigener openGraph-Angabe ueberschreiben das
 * Bild aus der Datei - sie nennen es deshalb ausdruecklich.
 */
export const DEFAULT_OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Made2Found – Erst reden. Dann gründen." } as const;
