import {
  ADMIN_SESSION_COOKIE,
  buildClearMfaCookieHeader,
  buildClearSessionCookieHeader,
  checkSameOrigin,
  parseCookieValue,
  revokeSessionRemote,
  verifyAdminSessionValue,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrfError = checkSameOrigin(request);
  if (csrfError) return csrfError;

  const headers = new Headers({ "Cache-Control": "no-store" });
  headers.append("Set-Cookie", buildClearSessionCookieHeader(request));
  headers.append("Set-Cookie", buildClearMfaCookieHeader(request));

  const cookieVal = parseCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  const parsed = verifyAdminSessionValue(cookieVal);

  if (parsed.ok && parsed.jti) {
    try {
      await revokeSessionRemote(parsed.jti, parsed.expiresAtMs ?? undefined);
      return Response.json({ authenticated: false, revoked: true }, { status: 200, headers });
    } catch {
      return Response.json(
        {
          authenticated: false,
          revoked: false,
          error: {
            code: "REVOCATION_UNAVAILABLE",
            message: "Browser cookie cleared, but server-side session revocation failed. Please try again.",
          },
        },
        { status: 503, headers }
      );
    }
  }

  return Response.json({ authenticated: false, revoked: false }, { status: 200, headers });
}
