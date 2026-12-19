import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { updateAdminCategory } from "@/admin/repository";
import { adminCategoryPatchSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ slug: string }> }
) {
  return withAdminRoute("category update", request, async () => {
    const { slug } = await ctx.params;
    const patch = adminCategoryPatchSchema.parse(await parseJsonBody(request));
    const category = await updateAdminCategory(slug, patch);
    return adminJson({ category });
  });
}
