import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { handleAdminLoginRateLimit } from "@/admin/auth-state";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withAdminRoute("admin auth rate limit", request, async () => {
    const body = (await parseJsonBody(request)) as { action?: unknown; clientKey?: unknown };
    const action = body?.action;
    if (action !== "check" && action !== "fail" && action !== "clear") {
      return jsonError(400, "INVALID_ACTION", "Action must be check, fail, or clear.", {
        "Cache-Control": "no-store",
      });
    }
    const clientKey = typeof body?.clientKey === "string" ? body.clientKey : "direct";
    const result = await handleAdminLoginRateLimit(action, clientKey);
    return adminJson(result);
  });
}
