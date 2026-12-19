import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { deleteAdminLiveUpdate, updateAdminLiveUpdate } from "@/admin/repository";
import { adminLiveUpdatePatchSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; updateId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  return withAdminRoute("live update edit", request, async () => {
    const { id, updateId } = await ctx.params;
    const patch = adminLiveUpdatePatchSchema.parse(await parseJsonBody(request));
    const update = await updateAdminLiveUpdate(id, updateId, patch);
    return adminJson({ update });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return withAdminRoute("live update delete", request, async () => {
    const { id, updateId } = await ctx.params;
    await deleteAdminLiveUpdate(id, updateId);
    return adminJson({ ok: true });
  });
}
