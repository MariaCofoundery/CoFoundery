import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components/site/SiteShell";
import { BlogArticleView, isFounderAuthor } from "@/features/blog/BlogArticleView";
import { BlogNewsletterSection } from "@/features/blog/BlogNewsletterSection";
import { blogImageUrl, getPublishedBlogPost, listPublishedBlogPosts } from "@/features/blog/blogData";
import { blogCopy, blogTone, searchDescription, searchTitle } from "@/features/blog/blogModel";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";
import { FOUNDER_NAME, founderId, orgId } from "@/features/seo/structuredData";
import { BRAND_NAME } from "@/features/brand";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = await getPublishedBlogPost((await params).slug);
  if (!post) return { title: "Blog", robots: { index: false, follow: false } };
  const origin = getPublicAppOrigin();
  const url = `${origin}/blog/${post.slug}`;
  const copy = blogCopy(post.language);
  const languages: Record<string, string> = { [post.language]: url };
  for (const t of post.translations) languages[t.language] = `${origin}/blog/${t.slug}`;
  // Vorschaubild: das Titelbild; ohne eines das Logo, damit auch dann etwas in der Vorschau steht.
  const image = post.coverPath ? [{ url: blogImageUrl(post.coverPath), alt: post.coverAlt }] : [{ url: `${origin}/brand/made2found-logo-on-light.png`, alt: "Made2Found" }];
  const title = searchTitle(post);
  const description = searchDescription(post);
  return {
    title, description, authors: [{ name: post.authorName }],
    alternates: { canonical: url, languages, types: { "application/rss+xml": "/blog/feed.xml" } },
    openGraph: { type: "article", title, description, url, locale: copy.ogLocale, publishedTime: post.publishedAt, modifiedTime: post.updatedAt, authors: [post.authorName], images: image },
    twitter: { card: post.coverPath ? "summary_large_image" : "summary", title, description, images: image.map((i) => i.url) },
  };
}

export default async function BlogPostPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ nl?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const post = await getPublishedBlogPost(slug);
  if (!post) notFound();
  const origin = getPublicAppOrigin();
  const more = post.categorySlug ? await listPublishedBlogPosts(post.language, post.categorySlug) : [];
  const isFounder = isFounderAuthor(post.authorName);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description: post.excerpt, inLanguage: post.language,
    datePublished: post.publishedAt, dateModified: post.updatedAt,
    // Schreibt Maria, verweist der Beitrag auf dieselbe Person wie Startseite und Impressum (SEO/GEO: erkennbare Autorin).
    author: isFounder ? { "@id": founderId(origin), "@type": "Person", name: FOUNDER_NAME } : { "@type": "Person", name: post.authorName },
    publisher: { "@id": orgId(origin), "@type": "Organization", name: BRAND_NAME, logo: { "@type": "ImageObject", url: `${origin}/brand/made2found-logo-on-light.png` } },
    mainEntityOfPage: `${origin}/blog/${post.slug}`, ...(post.coverPath ? { image: blogImageUrl(post.coverPath) } : {}),
  };
  return (
    <SiteShell stage={0.1} lang={post.language}>
      <BlogArticleView
        post={post} tone={blogTone(post.categorySlug)} appOrigin={origin} newsletterStatus={query.nl ?? null}
        more={more.filter((p) => p.slug !== post.slug).slice(0, 3)}
      />
      {/* Hat der Beitrag selbst keinen Newsletter-Kasten, steht die Anmeldung am Ende der Seite. */}
      {post.blocks.some((block) => block.type === "newsletter") ? null : <BlogNewsletterSection language={post.language} returnTo={`/blog/${post.slug}`} status={query.nl ?? null} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </SiteShell>
  );
}
