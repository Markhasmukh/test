import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { isAdminSessionRevoked, JTI_PATTERN } from "@/admin/auth-state";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withAdminRoute("admin auth session check", request, async () => {
    const body = (await parseJsonBody(request)) as { jti?: unknown };
    const jti = typeof body?.jti === "string" ? body.jti : "";
    if (!JTI_PATTERN.test(jti)) {
      return jsonError(400, "INVALID_JTI", "Invalid session identifier.", {
        "Cache-Control": "no-store",
      });
    }
    const revoked = await isAdminSessionRevoked(jti);
    return adminJson({ revoked });
  });
}
