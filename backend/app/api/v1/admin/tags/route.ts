import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { createAdminTag, listAdminTags } from "@/admin/repository";
import { adminTagInputSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("tags list", request, async () => {
    const items = await listAdminTags();
    return adminJson({ items });
  });
}

export async function POST(request: Request) {
  return withAdminRoute("tag create", request, async () => {
    const input = adminTagInputSchema.parse(await parseJsonBody(request));
    const tag = await createAdminTag(input);
    return adminJson({ tag }, 201);
  });
}
