import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import s from "@/components/site/site.module.css";
import { instrumentSerif } from "@/components/site/siteFonts";
import b from "@/features/blog/blog.module.css";
import { BlogArticleView } from "@/features/blog/BlogArticleView";
import { blogPostFromRow, blogTone } from "@/features/blog/blogModel";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type CategoryRow = { id: string; slug: string; name_de: string; name_en: string };

/**
 * Vorschau eines Beitrags, auch vor dem Veroeffentlichen - nur fuer Admins, nicht indexierbar. Dieselbe Ansicht wie im Blog
 * (BlogArticleView), nur ohne Kopfzeile, Fuss und "Mehr aus", damit nichts auf noch unveroeffentlichte Seiten fuehrt.
 */
export default async function BlogPreviewPage({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(postId)) notFound();
  const client = await requirePlatformAdmin();
  const t = await getTranslations("admin.blog");
  const [{ data }, categories] = await Promise.all([client.rpc("admin_get_blog_post", { p_id: postId }), client.rpc("admin_list_blog_categories")]);
  const row = ((data ?? []) as Record<string, unknown>[])[0];
  if (!row) notFound();
  const post = blogPostFromRow(row);
  const category = ((categories.data ?? []) as CategoryRow[]).find((c) => c.id === post.categoryId);
  const categoryName = category ? (post.language === "en" && category.name_en ? category.name_en : category.name_de) : "";
  return (
    <div className={`${s.site} ${instrumentSerif.variable}`}>
      <p role="status" className={b.preview}>{t("previewBanner")}</p>
      <BlogArticleView
        post={{ ...post, categorySlug: category?.slug ?? "", categoryName, translations: [] }}
        tone={blogTone(category?.slug ?? "")} appOrigin={getPublicAppOrigin()}
      />
    </div>
  );
}
