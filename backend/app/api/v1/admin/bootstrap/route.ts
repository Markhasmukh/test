import { adminJson, withAdminRoute } from "@/admin/http";
import { getAdminBootstrap } from "@/admin/repository";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("bootstrap", request, async () => {
    const data = await getAdminBootstrap();
    return adminJson(data);
  });
}
