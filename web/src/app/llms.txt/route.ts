import { listPublishedBlogPosts } from "@/features/blog/blogData";
import { buildLlmsTxt } from "@/features/seo/llmsTxt";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

// Neue Blogbeitraege sollen ohne neuen Build drinstehen; eine Stunde Zwischenspeicher reicht.
export const revalidate = 3600;

export async function GET() {
  const posts = await listPublishedBlogPosts(null).catch(() => []);
  const body = buildLlmsTxt({ origin: getPublicAppOrigin(), posts });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
