import { psychologyPage } from "@/data/psychologyPage";
import type { PublicFormat } from "@/features/offers/publicOfferModel";
import { orgId } from "@/features/seo/structuredData";

/** Strukturierte Daten fuer die Workshops: ein Angebot (Service) mit den Formaten und - wo gesetzt - ihren Ab-Preisen. */
export function workshopServiceLd(origin: string, path: string, name: string, description: string, formats: readonly PublicFormat[]) {
  return {
    "@type": "Service",
    "@id": `${origin}${path}#service`,
    name,
    description,
    serviceType: "Workshop",
    url: `${origin}${path}`,
    provider: { "@id": orgId(origin) },
    areaServed: "DE",
    availableLanguage: "de",
    offers: formats.map((format) => ({
      "@type": "Offer",
      name: `${format.title}: ${format.durationNote}`,
      ...(format.priceFromCents !== null
        ? { priceSpecification: { "@type": "PriceSpecification", minPrice: format.priceFromCents / 100, priceCurrency: "EUR", valueAddedTaxIncluded: false } }
        : {}),
    })),
  };
}

export const PUBLIC_DESCRIPTION = psychologyPage.seoDescription;
