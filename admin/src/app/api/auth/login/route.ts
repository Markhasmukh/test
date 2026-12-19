import {
  buildSessionCookieHeader,
  checkSameOrigin,
  createAdminSessionValue,
  getClientIp,
  isAdminAuthConfigured,
  loginRateLimitRemote,
  MAX_LOGIN_BODY_BYTES,
  verifyAdminToken,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) {
    return null;
  }
  const reader = request.body?.getReader();
  if (!reader) {
    const text = await request.text();
    return Buffer.byteLength(text, "utf8") <= maxBytes ? text : null;
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

export async function POST(request: Request) {
  const csrfError = checkSameOrigin(request);
  if (csrfError) return csrfError;

  if (!isAdminAuthConfigured()) {
    return Response.json(
      {
        error: {
          code: "NOT_CONFIGURED",
          message: "ADMIN_API_TOKEN / MEDIA_ADMIN_TOKEN is not configured on the admin server.",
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

  const clientKey = getClientIp(request);
  const check = await loginRateLimitRemote("check", clientKey);
  if (check.limited) {
    return Response.json(
      {
        error: {
          code: "TOO_MANY_ATTEMPTS",
          message: "Too many failed sign-in attempts. Please wait 15 minutes and try again.",
        },
      },
      { status: 429, headers: NO_STORE }
    );
  }

  let body: { token?: unknown };
  try {
    body = JSON.parse(rawBody) as { token?: unknown };
  } catch {
    return Response.json(
      { error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400, headers: NO_STORE }
    );
  }

  const candidate = typeof body?.token === "string" ? body.token : "";
  if (!verifyAdminToken(candidate)) {
    const failed = await loginRateLimitRemote("fail", clientKey);
    if (failed.limited) {
      return Response.json(
        {
          error: {
            code: "TOO_MANY_ATTEMPTS",
            message: "Too many failed sign-in attempts. Please wait 15 minutes and try again.",
          },
        },
        { status: 429, headers: NO_STORE }
      );
    }
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "Invalid admin access token." } },
      { status: 401, headers: NO_STORE }
    );
  }

  await loginRateLimitRemote("clear", clientKey);
  const session = createAdminSessionValue();
  return Response.json(
    {
      authenticated: true,
      role: "admin",
      expiresAt: session.expiresAt,
    },
    {
      status: 200,
      headers: {
        ...NO_STORE,
        "Set-Cookie": buildSessionCookieHeader(request, session.value, session.maxAgeSeconds),
      },
    }
  );
}
