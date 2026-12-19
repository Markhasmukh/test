import {
  buildMfaCookieHeader,
  callBackendAuthEndpoint,
  checkSameOrigin,
  createMfaChallengeValue,
  getClientIp,
  isAdminAuthConfigured,
  MAX_LOGIN_BODY_BYTES,
  readBoundedText,
  type AdminUserSummary,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const csrfError = checkSameOrigin(request);
  if (csrfError) return csrfError;

  if (!isAdminAuthConfigured()) {
    return Response.json(
      {
        error: {
          code: "NOT_CONFIGURED",
          message: "Admin auth backend secret is not configured on the server.",
        },
      },
      { status: 503, headers: NO_STORE }
    );
  }

  const rawBody = await readBoundedText(request, MAX_LOGIN_BODY_BYTES);
  if (rawBody === null) {
    return Response.json(
      { error: { code: "TOO_LARGE", message: "Login request payload is too large." } },
      { status: 413, headers: NO_STORE }
    );
  }

  let body: { email?: unknown; password?: unknown; rememberMe?: unknown };
  try {
    body = JSON.parse(rawBody) as typeof body;
  } catch {
    return Response.json(
      { error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400, headers: NO_STORE }
    );
  }

  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const rememberMe = body?.rememberMe === true;

  if (!email || !password) {
    return Response.json(
      { error: { code: "INVALID_CREDENTIALS", message: "Enter email and password." } },
      { status: 401, headers: NO_STORE }
    );
  }

  let backendRes: Response;
  try {
    backendRes = await callBackendAuthEndpoint("/api/v1/admin/auth/login", {
      email,
      password,
      clientKey: getClientIp(request),
    });
  } catch {
    return Response.json(
      { error: { code: "UNAVAILABLE", message: "Auth service unavailable. Check backend." } },
      { status: 503, headers: NO_STORE }
    );
  }

  const data = (await backendRes.json().catch(() => ({}))) as {
    status?: "totp_required" | "totp_setup_required";
    user?: AdminUserSummary;
    secretBase32?: string;
    secretFormatted?: string;
    otpauthUri?: string;
    issuer?: string;
    error?: { code?: string; message?: string };
  };

  if (!backendRes.ok || !data.status || !data.user) {
    return Response.json(
      {
        error: {
          code: data.error?.code ?? "INVALID_CREDENTIALS",
          message: data.error?.message ?? "Invalid email or password.",
        },
      },
      { status: backendRes.status === 200 ? 502 : backendRes.status, headers: NO_STORE }
    );
  }

  const challenge = createMfaChallengeValue({
    userId: data.user.id,
    email: data.user.email,
    role: data.user.role,
    rememberMe,
    purpose: data.status === "totp_setup_required" ? "totp_setup" : "totp_verify",
  });

  const headers = {
    ...NO_STORE,
    "Set-Cookie": buildMfaCookieHeader(request, challenge.value, challenge.maxAgeSeconds),
  };

  if (data.status === "totp_setup_required") {
    return Response.json(
      {
        status: "totp_setup_required",
        email: data.user.email,
        secretBase32: data.secretBase32,
        secretFormatted: data.secretFormatted,
        otpauthUri: data.otpauthUri,
        issuer: data.issuer,
      },
      { status: 200, headers }
    );
  }

  return Response.json(
    {
      status: "totp_required",
      email: data.user.email,
    },
    { status: 200, headers }
  );
}
