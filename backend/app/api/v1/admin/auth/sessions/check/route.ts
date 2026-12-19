import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { isAdminSessionRevoked, JTI_PATTERN } from "@/admin/auth-state";
import { checkAdminUserSession, UUID_PATTERN } from "@/admin/users";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withAdminRoute("admin auth session check", request, async () => {
    const body = (await parseJsonBody(request)) as {
      jti?: unknown;
      userId?: unknown;
      sessionVersion?: unknown;
    };
    const jti = typeof body?.jti === "string" ? body.jti : "";
    if (!JTI_PATTERN.test(jti)) {
      return jsonError(400, "INVALID_JTI", "Invalid session identifier.", {
        "Cache-Control": "no-store",
      });
    }

    if (body?.userId !== undefined) {
      const userId = typeof body.userId === "string" ? body.userId : "";
      const sessionVersion = Number(body.sessionVersion);
      if (!UUID_PATTERN.test(userId) || !Number.isInteger(sessionVersion) || sessionVersion < 1) {
        return adminJson({ revoked: true });
      }
      const checked = await checkAdminUserSession(jti, userId, sessionVersion);
      return adminJson(checked);
    }

    const revoked = await isAdminSessionRevoked(jti);
    return adminJson({ revoked });
  });
}
