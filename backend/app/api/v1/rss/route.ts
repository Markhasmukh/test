import { getCachedArticles } from "@/cache";
import { withApiErrors } from "@/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return withApiErrors("rss", async () => {
    const articles = await getCachedArticles({ limit: 50 });
    return Response.json({ data: articles.items });
  });
}
