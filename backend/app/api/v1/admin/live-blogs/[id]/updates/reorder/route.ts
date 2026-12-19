import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { reorderAdminLiveUpdate } from "@/admin/repository";
import { adminLiveReorderSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  return withAdminRoute("live updates reorder", request, async () => {
    const { id } = await ctx.params;
    const input = adminLiveReorderSchema.parse(await parseJsonBody(request));
    const updates = await reorderAdminLiveUpdate(id, input.updateId, input.direction);
    return adminJson({ updates });
  });
}
