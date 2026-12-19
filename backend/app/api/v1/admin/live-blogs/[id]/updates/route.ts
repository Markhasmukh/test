import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { addAdminLiveUpdate } from "@/admin/repository";
import { adminLiveUpdateInputSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  return withAdminRoute("live update create", request, async () => {
    const { id } = await ctx.params;
    const input = adminLiveUpdateInputSchema.parse(await parseJsonBody(request));
    const update = await addAdminLiveUpdate(id, input);
    return adminJson({ update }, 201);
  });
}
