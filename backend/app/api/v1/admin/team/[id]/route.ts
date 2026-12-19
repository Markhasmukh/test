import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { deleteTeamMember, updateTeamMember } from "@/admin/repository";
import { adminTeamPatchSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  return withAdminRoute("team update", request, async () => {
    const { id } = await ctx.params;
    const patch = adminTeamPatchSchema.parse(await parseJsonBody(request));
    const member = await updateTeamMember(id, patch);
    return adminJson({ member });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return withAdminRoute("team delete", request, async () => {
    const { id } = await ctx.params;
    await deleteTeamMember(id);
    return adminJson({ ok: true });
  });
}
