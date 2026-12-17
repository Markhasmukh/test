import {
  getCachedArticleBySlug, getCachedArticles, getCachedAuthorBySlug, getCachedCategoryBySlug,
  getCachedRecentLiveBlogs, getCachedRelatedArticles,
} from "@/cache";
import { notFound, withApiErrors } from "@/http";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return withApiErrors(`article ${slug}`, async () => {
    const article = await getCachedArticleBySlug(slug);
    if (!article) return notFound("Article");
    const [category, author, related, liveBlogs, latest] = await Promise.all([
      getCachedCategoryBySlug(article.categorySlug),
      getCachedAuthorBySlug(article.authorSlug),
      getCachedRelatedArticles(slug, 40),
      getCachedRecentLiveBlogs(5),
      getCachedArticles({ limit: 5, excludeSlug: slug }),
    ]);
    return Response.json({
      article, category, author, related, liveBlogs, latest: latest.items,
    });
  });
}
