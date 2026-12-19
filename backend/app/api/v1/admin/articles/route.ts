import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { createAdminArticle, listAdminArticles } from "@/admin/repository";
import { adminArticleInputSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("articles list", request, async () => {
    const url = new URL(request.url);
    const items = await listAdminArticles({
      status: url.searchParams.get("status") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
    });
    return adminJson({ items });
  });
}

export async function POST(request: Request) {
  return withAdminRoute("article create", request, async () => {
    const input = adminArticleInputSchema.parse(await parseJsonBody(request));
    const article = await createAdminArticle(input);
    return adminJson({ article }, 201);
  });
}
