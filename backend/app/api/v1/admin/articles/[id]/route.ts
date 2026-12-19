import { AdminApiError, adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import {
  deleteAdminArticle,
  getAdminArticleById,
  updateAdminArticle,
} from "@/admin/repository";
import { adminArticlePatchSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  return withAdminRoute("article get", request, async () => {
    const { id } = await ctx.params;
    const article = await getAdminArticleById(id);
    if (!article) throw new AdminApiError(404, "NOT_FOUND", "Article not found.");
    return adminJson({ article });
  });
}

export async function PATCH(request: Request, ctx: Ctx) {
  return withAdminRoute("article update", request, async () => {
    const { id } = await ctx.params;
    const patch = adminArticlePatchSchema.parse(await parseJsonBody(request));
    const article = await updateAdminArticle(id, patch);
    return adminJson({ article });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return withAdminRoute("article delete", request, async () => {
    const { id } = await ctx.params;
    await deleteAdminArticle(id);
    return adminJson({ ok: true });
  });
}
