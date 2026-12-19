import {
  ADMIN_MFA_COOKIE,
  buildClearMfaCookieHeader,
  buildSessionCookieHeader,
  callBackendAuthEndpoint,
  checkSameOrigin,
  createAdminSessionValue,
  getClientIp,
  isAdminAuthConfigured,
  MAX_LOGIN_BODY_BYTES,
  parseCookieValue,
  readBoundedText,
  verifyMfaChallengeValue,
  type AdminUserSummary,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const csrfError = checkSameOrigin(request);
  if (csrfError) return csrfError;

  if (!isAdminAuthConfigured()) {
    return Response.json(
      { error: { code: "NOT_CONFIGURED", message: "Admin auth backend secret is not configured." } },
      { status: 503, headers: NO_STORE }
    );
  }

  const mfaRaw = parseCookieValue(request.headers.get("cookie"), ADMIN_MFA_COOKIE);
  const challenge = verifyMfaChallengeValue(mfaRaw);
  if (!challenge) {
    return Response.json(
      { error: { code: "INVALID_CHALLENGE", message: "Verification expired. Sign in again." } },
      {
        status: 401,
        headers: { ...NO_STORE, "Set-Cookie": buildClearMfaCookieHeader(request) },
      }
    );
  }

  const rawBody = await readBoundedText(request, MAX_LOGIN_BODY_BYTES);
  if (rawBody === null) {
    return Response.json(
      { error: { code: "TOO_LARGE", message: "Request payload is too large." } },
      { status: 413, headers: NO_STORE }
    );
  }

  let body: { code?: unknown };
  try {
    body = JSON.parse(rawBody) as { code?: unknown };
  } catch {
    return Response.json(
      { error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400, headers: NO_STORE }
    );
  }

  const code = typeof body?.code === "string" ? body.code.replace(/\s+/g, "") : "";
  if (!/^\d{6}$/.test(code)) {
    return Response.json(
      { error: { code: "INVALID_CODE", message: "Enter a 6-digit code." } },
      { status: 400, headers: NO_STORE }
    );
  }

  let backendRes: Response;
  try {
    backendRes = await callBackendAuthEndpoint("/api/v1/admin/auth/2fa/verify", {
      userId: challenge.userId,
      challengeJti: challenge.jti,
      challengeExpiresAtMs: challenge.expiresAtMs,
      purpose: challenge.purpose,
      code,
      clientKey: getClientIp(request),
    });
  } catch {
    return Response.json(
      { error: { code: "UNAVAILABLE", message: "Auth service unavailable. Check backend." } },
      { status: 503, headers: NO_STORE }
    );
  }

  const data = (await backendRes.json().catch(() => ({}))) as {
    verified?: boolean;
    user?: AdminUserSummary;
    sessionVersion?: number;
    error?: { code?: string; message?: string };
  };

  if (!backendRes.ok || !data.verified || !data.user || !data.sessionVersion) {
    const clearMfa = data.error?.code === "INVALID_CHALLENGE";
    const headers = new Headers(NO_STORE);
    if (clearMfa) {
      headers.append("Set-Cookie", buildClearMfaCookieHeader(request));
    }
    return Response.json(
      {
        error: {
          code: data.error?.code ?? "INVALID_CODE",
          message: data.error?.message ?? "Invalid 6-digit code.",
        },
      },
      { status: backendRes.status === 200 ? 502 : backendRes.status, headers }
    );
  }

  const session = createAdminSessionValue({
    userId: data.user.id,
    sessionVersion: data.sessionVersion,
    rememberMe: challenge.rememberMe,
  });

  const headers = new Headers(NO_STORE);
  headers.append("Set-Cookie", buildClearMfaCookieHeader(request));
  headers.append(
    "Set-Cookie",
    buildSessionCookieHeader(request, session.value, session.maxAgeSeconds)
  );

  return Response.json(
    {
      authenticated: true,
      role: data.user.role,
      user: data.user,
      expiresAt: session.expiresAt,
    },
    { status: 200, headers }
  );
}
