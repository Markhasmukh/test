import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { deleteSubscriber, updateSubscriber } from "@/admin/repository";
import { adminSubscriberPatchSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  return withAdminRoute("subscriber update", request, async () => {
    const { id } = await ctx.params;
    const patch = adminSubscriberPatchSchema.parse(await parseJsonBody(request));
    const subscriber = await updateSubscriber(id, patch);
    return adminJson({ subscriber });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return withAdminRoute("subscriber delete", request, async () => {
    const { id } = await ctx.params;
    await deleteSubscriber(id);
    return adminJson({ ok: true });
  });
}
