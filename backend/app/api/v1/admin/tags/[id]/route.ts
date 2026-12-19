import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { deleteAdminTag, updateAdminTag } from "@/admin/repository";
import { adminTagPatchSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  return withAdminRoute("tag update", request, async () => {
    const { id } = await ctx.params;
    const patch = adminTagPatchSchema.parse(await parseJsonBody(request));
    const tag = await updateAdminTag(id, patch);
    return adminJson({ tag });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return withAdminRoute("tag delete", request, async () => {
    const { id } = await ctx.params;
    await deleteAdminTag(id);
    return adminJson({ ok: true });
  });
}
