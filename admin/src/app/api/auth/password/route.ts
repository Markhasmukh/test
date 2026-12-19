import {
  ADMIN_SESSION_COOKIE,
  buildSessionCookieHeader,
  callBackendAuthEndpoint,
  checkSameOrigin,
  createAdminSessionValue,
  MAX_LOGIN_BODY_BYTES,
  parseCookieValue,
  readBoundedText,
  revokeSessionRemote,
  verifyAdminSessionAsync,
  type AdminUserSummary,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const csrfError = checkSameOrigin(request);
  if (csrfError) return csrfError;

  const cookieVal = parseCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  const session = await verifyAdminSessionAsync(cookieVal);
  if (!session.ok || !session.userId || !session.jti) {
    return Response.json(
      {
        error: {
          code: session.ok ? "UNAUTHORIZED" : session.code,
          message: session.ok ? "Sign in required." : session.message,
        },
      },
      { status: session.ok ? 401 : session.status, headers: NO_STORE }
    );
  }

  const rawBody = await readBoundedText(request, MAX_LOGIN_BODY_BYTES);
  if (rawBody === null) {
    return Response.json(
      { error: { code: "TOO_LARGE", message: "Request payload is too large." } },
      { status: 413, headers: NO_STORE }
    );
  }

  let body: { currentPassword?: unknown; newPassword?: unknown };
  try {
    body = JSON.parse(rawBody) as typeof body;
  } catch {
    return Response.json(
      { error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400, headers: NO_STORE }
    );
  }

  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (!currentPassword || newPassword.length < 10 || newPassword.length > 128) {
    return Response.json(
      { error: { code: "WEAK_PASSWORD", message: "New password must be 10-128 characters." } },
      { status: 400, headers: NO_STORE }
    );
  }

  let backendRes: Response;
  try {
    backendRes = await callBackendAuthEndpoint("/api/v1/admin/auth/password", {
      userId: session.userId,
      currentPassword,
      newPassword,
    });
  } catch {
    return Response.json(
      { error: { code: "UNAVAILABLE", message: "Auth service unavailable. Check backend." } },
      { status: 503, headers: NO_STORE }
    );
  }

  const data = (await backendRes.json().catch(() => ({}))) as {
    updated?: boolean;
    user?: AdminUserSummary;
    sessionVersion?: number;
    error?: { code?: string; message?: string };
  };

  if (!backendRes.ok || !data.updated || !data.user || !data.sessionVersion) {
    return Response.json(
      {
        error: {
          code: data.error?.code ?? "PASSWORD_UPDATE_FAILED",
          message: data.error?.message ?? "Could not update password.",
        },
      },
      { status: backendRes.status === 200 ? 502 : backendRes.status, headers: NO_STORE }
    );
  }

  // Revoke previous JTI and keep current browser signed in on the new session_version.
  await revokeSessionRemote(session.jti, session.expiresAtMs ?? undefined).catch(() => undefined);

  const remainingMs = session.expiresAtMs ? session.expiresAtMs - Date.now() : 0;
  const rememberMe = remainingMs > 12 * 60 * 60 * 1000;
  const nextSession = createAdminSessionValue({
    userId: data.user.id,
    sessionVersion: data.sessionVersion,
    rememberMe,
  });

  return Response.json(
    { updated: true, user: data.user },
    {
      status: 200,
      headers: {
        ...NO_STORE,
        "Set-Cookie": buildSessionCookieHeader(request, nextSession.value, nextSession.maxAgeSeconds),
      },
    }
  );
}
