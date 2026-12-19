import { adminJson, withAdminRoute } from "@/admin/http";
import { listAdminCategories } from "@/admin/repository";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("categories list", request, async () => {
    const items = await listAdminCategories();
    return adminJson({ items });
  });
}
