import { getCachedAuthorArticles, getCachedAuthorBySlug } from "@/cache";
import { notFound, withApiErrors } from "@/http";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return withApiErrors(`author ${slug}`, async () => {
    const author = await getCachedAuthorBySlug(slug);
    if (!author) return notFound("Author");
    const articles = await getCachedAuthorArticles(slug, 50);
    return Response.json({ author, articles: articles.items });
  });
}
