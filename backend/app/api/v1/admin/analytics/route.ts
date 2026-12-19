import { adminJson, withAdminRoute } from "@/admin/http";
import { getAdminAnalytics } from "@/admin/repository";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("analytics", request, async () => {
    const url = new URL(request.url);
    const data = await getAdminAnalytics({
      range: url.searchParams.get("range"),
      start: url.searchParams.get("start"),
      end: url.searchParams.get("end"),
    });
    return adminJson(data);
  });
}
