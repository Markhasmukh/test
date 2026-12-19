import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { deleteAdminLiveBlog, updateAdminLiveBlog } from "@/admin/repository";
import { adminLiveBlogPatchSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  return withAdminRoute("live-blog update", request, async () => {
    const { id } = await ctx.params;
    const patch = adminLiveBlogPatchSchema.parse(await parseJsonBody(request));
    const liveBlog = await updateAdminLiveBlog(id, patch);
    return adminJson({ liveBlog });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return withAdminRoute("live-blog delete", request, async () => {
    const { id } = await ctx.params;
    await deleteAdminLiveBlog(id);
    return adminJson({ ok: true });
  });
}
