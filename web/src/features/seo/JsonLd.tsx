import { serializeJsonLd } from "@/features/seo/structuredData";

/** Strukturierte Daten in die Seite schreiben (unsichtbar, nur fuer Suchmaschinen und KI-Suchen). */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
