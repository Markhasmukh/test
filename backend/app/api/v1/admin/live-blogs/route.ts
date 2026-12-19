import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { createAdminLiveBlog, listAdminLiveBlogs } from "@/admin/repository";
import { adminLiveBlogInputSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("live-blogs list", request, async () => {
    const items = await listAdminLiveBlogs();
    return adminJson({ items });
  });
}

export async function POST(request: Request) {
  return withAdminRoute("live-blog create", request, async () => {
    const input = adminLiveBlogInputSchema.parse(await parseJsonBody(request));
    const liveBlog = await createAdminLiveBlog(input);
    return adminJson({ liveBlog }, 201);
  });
}
