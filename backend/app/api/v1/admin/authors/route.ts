import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { createAdminAuthor, listAdminAuthors } from "@/admin/repository";
import { adminAuthorInputSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("authors list", request, async () => {
    const items = await listAdminAuthors();
    return adminJson({ items });
  });
}

export async function POST(request: Request) {
  return withAdminRoute("author create", request, async () => {
    const input = adminAuthorInputSchema.parse(await parseJsonBody(request));
    const author = await createAdminAuthor(input);
    return adminJson({ author }, 201);
  });
}
