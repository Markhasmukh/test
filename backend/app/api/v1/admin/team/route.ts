import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { createTeamMember, listTeamMembers } from "@/admin/repository";
import { adminTeamInputSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("team list", request, async () => {
    const items = await listTeamMembers();
    return adminJson({ items });
  });
}

export async function POST(request: Request) {
  return withAdminRoute("team create", request, async () => {
    const input = adminTeamInputSchema.parse(await parseJsonBody(request));
    const member = await createTeamMember(input);
    return adminJson({ member }, 201);
  });
}
