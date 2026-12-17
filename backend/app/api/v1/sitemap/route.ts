import { getCachedCategories, getCachedSitemapArticles } from "@/cache";
import { withApiErrors } from "@/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return withApiErrors("sitemap", async () => {
    const [categories, articles] = await Promise.all([getCachedCategories(), getCachedSitemapArticles()]);
    return Response.json({ categories, articles });
  });
}
