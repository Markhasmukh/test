import { AdminApiError, adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import {
  deleteAdminAuthor,
  getAdminAuthorById,
  updateAdminAuthor,
} from "@/admin/repository";
import { adminAuthorPatchSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  return withAdminRoute("author get", request, async () => {
    const { id } = await ctx.params;
    const author = await getAdminAuthorById(id);
    if (!author) throw new AdminApiError(404, "NOT_FOUND", "Author not found.");
    return adminJson({ author });
  });
}

export async function PATCH(request: Request, ctx: Ctx) {
  return withAdminRoute("author update", request, async () => {
    const { id } = await ctx.params;
    const patch = adminAuthorPatchSchema.parse(await parseJsonBody(request));
    const author = await updateAdminAuthor(id, patch);
    return adminJson({ author });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return withAdminRoute("author delete", request, async () => {
    const { id } = await ctx.params;
    await deleteAdminAuthor(id);
    return adminJson({ ok: true });
  });
}
