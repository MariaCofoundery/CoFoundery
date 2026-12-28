import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { listBlogCategories } from "@/features/blog/blogData";
import { FrictionCheck } from "@/features/frictionCheck/FrictionCheck";
import type { CheckResources } from "@/features/frictionCheck/model";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { offerPath } from "@/features/offers/publicOfferModel";
import { getRequestUser } from "@/lib/supabase/server";

/**
 * Founder Friction Check (28.12.2026): oeffentlicher Reflexionscheck, der zum Newsletter fuehrt.
 * PRIVATE VORSCHAU: nirgends verlinkt, nicht in der Sitemap, fuer Suchmaschinen gesperrt. Erst nach dem Test mit
 * 5-10 Personen und Marias Freigabe kommen Startseite, Blog-Links und Willkommensmail dazu.
 *
 * Der Server liefert nur, was es WIRKLICH gibt (offene Workshops, Blog-Kategorien mit Beitraegen, angemeldet ja/nein).
 * Die Antworten selbst bleiben im Browser.
 */
export const metadata: Metadata = {
  title: "Founder Friction Check · Made2Found",
  description: "Was hält dich gerade wirklich auf? Ein kostenloser Reflexionscheck für Gründende – ohne Konto, Ergebnis direkt auf dem Bildschirm.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

async function loadResources(): Promise<CheckResources> {
  const [catalog, categories, loggedIn] = await Promise.all([
    getPublicCatalog().catch(() => ({ open: false as const })),
    listBlogCategories("de").catch(() => []),
    getRequestUser().then(({ data }) => Boolean(data.user)).catch(() => false),
  ]);
  return {
    loggedIn,
    workshops: catalog.open ? catalog.offers.map((o) => ({ area: o.area, title: o.title, href: offerPath(o.slug) })) : [],
    articleCategories: categories.map((c) => c.slug),
  };
}

export default async function FounderFrictionCheckPage() {
  const resources = await loadResources();
  return (
    <SiteShell stage={0.25} lang="de">
      <FrictionCheck resources={resources} preview />
    </SiteShell>
  );
}
