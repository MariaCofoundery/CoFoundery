import { listPublishedBlogPosts } from "@/features/blog/blogData";
import { getPublicCatalog } from "@/features/offers/publicOfferData";
import { buildLlmsTxt } from "@/features/seo/llmsTxt";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

// Neue Blogbeitraege sollen ohne neuen Build drinstehen; eine Stunde Zwischenspeicher reicht.
export const revalidate = 3600;

export async function GET() {
  const [posts, catalog] = await Promise.all([listPublishedBlogPosts(null).catch(() => []), getPublicCatalog().catch(() => ({ open: false as const }))]);
  const workshops = catalog.open ? catalog.offers.map((o) => ({ slug: o.slug, title: o.title, focus: o.focus })) : null;
  const body = buildLlmsTxt({ origin: getPublicAppOrigin(), posts, workshops });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
