import { getCachedCategoryArticles, getCachedCategoryBySlug } from "@/cache";
import { notFound, withApiErrors } from "@/http";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return withApiErrors(`category ${slug}`, async () => {
    const category = await getCachedCategoryBySlug(slug);
    if (!category) return notFound("Category");
    const articles = await getCachedCategoryArticles(slug, { limit: 50 });
    return Response.json({ category, articles: articles.items, hasMore: articles.hasMore });
  });
}
