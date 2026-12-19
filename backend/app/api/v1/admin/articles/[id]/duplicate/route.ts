import { adminJson, withAdminRoute } from "@/admin/http";
import { duplicateAdminArticle } from "@/admin/repository";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  return withAdminRoute("article duplicate", request, async () => {
    const { id } = await ctx.params;
    const article = await duplicateAdminArticle(id);
    return adminJson({ article }, 201);
  });
}
