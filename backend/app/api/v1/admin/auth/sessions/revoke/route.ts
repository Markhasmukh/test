import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { JTI_PATTERN, revokeAdminSession } from "@/admin/auth-state";
import { revokeUserSessionToken } from "@/admin/users";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withAdminRoute("admin auth session revoke", request, async () => {
    const body = (await parseJsonBody(request)) as {
      jti?: unknown;
      expiresAtMs?: unknown;
    };
    const jti = typeof body?.jti === "string" ? body.jti : "";
    if (!JTI_PATTERN.test(jti)) {
      return jsonError(400, "INVALID_JTI", "Invalid session identifier.", {
        "Cache-Control": "no-store",
      });
    }
    if (body?.expiresAtMs !== undefined) {
      const expiresAtMs = Number(body.expiresAtMs);
      await revokeUserSessionToken(jti, expiresAtMs);
      return adminJson({ revoked: true });
    }
    await revokeAdminSession(jti);
    return adminJson({ revoked: true });
  });
}
