import {
  ADMIN_SESSION_COOKIE,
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

  const clearCookie = buildClearSessionCookieHeader(request);
  const cookieVal = parseCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  const parsed = verifyAdminSessionValue(cookieVal);

  if (parsed.ok && parsed.jti) {
    try {
      await revokeSessionRemote(parsed.jti);
      return Response.json(
        { authenticated: false, revoked: true },
        {
          status: 200,
          headers: {
            "Cache-Control": "no-store",
            "Set-Cookie": clearCookie,
          },
        }
      );
    } catch {
      return Response.json(
        {
          authenticated: false,
          revoked: false,
          error: {
            code: "REVOCATION_UNAVAILABLE",
            message: "Browser cookie cleared, but server-side session revocation failed. Please try again or rotate the admin token.",
          },
        },
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
            "Set-Cookie": clearCookie,
          },
        }
      );
    }
  }

  return Response.json(
    { authenticated: false, revoked: false },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Set-Cookie": clearCookie,
      },
    }
  );
}
