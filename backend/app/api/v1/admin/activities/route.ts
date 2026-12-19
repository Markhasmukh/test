import { adminJson, withAdminRoute } from "@/admin/http";
import { listActivities } from "@/admin/repository";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("activities list", request, async () => {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") ?? "30");
    const items = await listActivities(Number.isFinite(limit) ? limit : 30);
    return adminJson({ items });
  });
}
