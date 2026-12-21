import { getTranslations } from "next-intl/server";
import { BrandLogo } from "@/components/brand/BrandLogo";

/**
 * Rahmen fuer die Eingangsseiten ohne Leiste - Login, Einladung, Beitritt (Stilregeln v2, 18.12.2026).
 * Damit der erste Eindruck schon nach Made2Found aussieht: links (am Handy oben) dieselbe Nachtblau-Flaeche
 * wie die Leiste, rechts der Inhalt auf hellem Grund. Die Seiten bringen nur ihren Inhalt mit.
 */
export async function EntryFrame({
  children,
  corner,
  asideText,
}: {
  children: React.ReactNode;
  corner?: React.ReactNode;
  /** Eigener Satz auf der Nachtblau-Flaeche statt des Claims (etwa auf der Seite fuer gesperrte Konten). */
  asideText?: string;
}) {
  const t = await getTranslations("auth.entry");
  return (
    <main className="min-h-screen bg-page lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="brand-panel flex items-center justify-between gap-6 px-5 py-5 sm:px-8 lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:items-start lg:px-12 lg:py-12">
        <BrandLogo tone="onDark" className="h-7 sm:h-8 lg:h-10" priority sizes="200px" />
        <div className="hidden max-w-sm lg:block">
          {asideText ? (
            <p className="text-lead text-night-text">{asideText}</p>
          ) : (
            <>
              <p className="text-title font-bold text-balance text-white">{t("claim")}</p>
              <p className="mt-4 text-lead text-night-text">{t("text")}</p>
            </>
          )}
        </div>
        <p className="hidden text-micro text-night-label lg:block">{t("footer")}</p>
      </aside>
      <div className="flex flex-col px-5 py-8 sm:px-8 lg:min-h-screen lg:px-16 lg:py-12">
        {corner ? <div className="flex justify-end">{corner}</div> : null}
        <div className="mx-auto my-auto w-full max-w-md py-6 lg:py-10">{children}</div>
      </div>
    </main>
  );
}
