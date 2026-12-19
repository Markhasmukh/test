import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/*
 * Server-side admin authentication, CSRF protection, session revocation, and
 * login rate limiting for the single-tenant shared-admin Klientyora Studio app.
 *
 * Security model:
 * - Reuses ADMIN_API_TOKEN || MEDIA_ADMIN_TOKEN (min 32 chars). Fails closed
 *   (503 NOT_CONFIGURED) when unset or too short.
 * - Never stores the raw token in cookies or sends it to browser JS.
 * - Session cookie format: <13-digit-expiresAtMs>.<32-hex-jti>.<64-hex-hmac>
 *   signed with a domain-separated key derived from the configured admin token,
 *   so rotating the token immediately invalidates all sessions.
 * - Session revocation & login rate limiting are persisted through backend
 *   internal endpoints backed by PostgreSQL `rate_limits` (shared across all
 *   app instances and surviving restarts; zero schema migration required).
 * - Revocation checks fail closed (503) if the revocation store is unreachable.
 * - Forwarding headers (X-Forwarded-For / X-Real-IP / X-Forwarded-Host /
 *   X-Forwarded-Proto) are ignored unless TRUSTED_PROXY_HOPS >= 1 is configured.
 */

export const MIN_ADMIN_TOKEN_LENGTH = 32;
export const ADMIN_SESSION_COOKIE = "klientyora_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12h (< 24h revocation retention)
export const MAX_LOGIN_BODY_BYTES = 4096;

const NO_STORE = { "Cache-Control": "no-store" };
const SESSION_FORMAT = /^(\d{13})\.([0-9a-f]{32})\.([0-9a-f]{64})$/;
const JTI_FORMAT = /^[0-9a-f]{32}$/;
const SESSION_KEY_PREFIX = "klientyora-admin-session-v2:";
const BACKEND_AUTH_TIMEOUT_MS = 5000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_FAILURES = 10;
const RATE_LIMIT_MAX_ENTRIES = 1000;
const IP_PATTERN = /^[0-9a-fA-F:.]{2,45}$/;

export type EnvMap = Record<string, string | undefined>;

export type AdminAuthResult =
  | {
      ok: true;
      method: "cookie" | "bearer";
      role: "admin";
      expiresAt: string | null;
      jti: string | null;
    }
  | {
      ok: false;
      status: 401 | 503;
      code: "UNAUTHORIZED" | "NOT_CONFIGURED" | "REVOCATION_UNAVAILABLE";
      message: string;
    };

const fallbackFailedLogins = new Map<string, { count: number; resetAt: number }>();
let lastRateLimitWarningMs = 0;

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function deriveSessionKey(token: string): Buffer {
  return sha256(`${SESSION_KEY_PREFIX}${token}`);
}

export function getConfiguredAdminToken(env: EnvMap = process.env): string {
  return (env.ADMIN_API_TOKEN || env.MEDIA_ADMIN_TOKEN || "").trim();
}

export function isAdminAuthConfigured(env: EnvMap = process.env): boolean {
  return getConfiguredAdminToken(env).length >= MIN_ADMIN_TOKEN_LENGTH;
}

/**
 * Only trust forwarding headers when the operator explicitly configures how
 * many trusted reverse proxies sit in front of the admin server. Default: 0.
 */
export function parseTrustedProxyHops(env: EnvMap = process.env): number {
  const raw = (env.TRUSTED_PROXY_HOPS ?? "").trim();
  if (!/^\d+$/.test(raw)) return 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, 10) : 0;
}

export function verifyAdminToken(candidate: string, env: EnvMap = process.env): boolean {
  const expected = getConfiguredAdminToken(env);
  if (expected.length < MIN_ADMIN_TOKEN_LENGTH) return false;
  if (!candidate || candidate.trim() !== candidate) return false;
  return timingSafeEqual(sha256(candidate), sha256(expected));
}

export function createAdminSessionValue(
  nowMs: number = Date.now(),
  env: EnvMap = process.env
): { value: string; jti: string; expiresAt: string; maxAgeSeconds: number } {
  const token = getConfiguredAdminToken(env);
  if (token.length < MIN_ADMIN_TOKEN_LENGTH) {
    throw new Error("ADMIN_API_TOKEN / MEDIA_ADMIN_TOKEN is not configured.");
  }
  const expiresAtMs = nowMs + ADMIN_SESSION_TTL_SECONDS * 1000;
  const jti = randomBytes(16).toString("hex");
  const payload = `${expiresAtMs}.${jti}`;
  const signature = createHmac("sha256", deriveSessionKey(token))
    .update(payload)
    .digest("hex");
  return {
    value: `${payload}.${signature}`,
    jti,
    expiresAt: new Date(expiresAtMs).toISOString(),
    maxAgeSeconds: ADMIN_SESSION_TTL_SECONDS,
  };
}

/** Verifies session cookie format, HMAC signature, and expiry (strict: no trimming). */
export function verifyAdminSessionValue(
  raw: string | undefined | null,
  nowMs: number = Date.now(),
  env: EnvMap = process.env
): AdminAuthResult {
  const token = getConfiguredAdminToken(env);
  if (token.length < MIN_ADMIN_TOKEN_LENGTH) {
    return {
      ok: false,
      status: 503,
      code: "NOT_CONFIGURED",
      message: "ADMIN_API_TOKEN / MEDIA_ADMIN_TOKEN is not configured on the admin server.",
    };
  }
  if (!raw || typeof raw !== "string") {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    };
  }
  const match = SESSION_FORMAT.exec(raw);
  if (!match) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Invalid session.",
    };
  }
  const expiresPart = match[1]!;
  const jti = match[2]!;
  const providedSigHex = match[3]!;
  const expectedSigHex = createHmac("sha256", deriveSessionKey(token))
    .update(`${expiresPart}.${jti}`)
    .digest("hex");
  const providedBuf = Buffer.from(providedSigHex, "hex");
  const expectedBuf = Buffer.from(expectedSigHex, "hex");
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Invalid session.",
    };
  }
  const expiresAtMs = Number(expiresPart);
  if (
    !Number.isSafeInteger(expiresAtMs) ||
    expiresAtMs <= nowMs ||
    expiresAtMs > nowMs + ADMIN_SESSION_TTL_SECONDS * 1000 + 60_000
  ) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Session has expired. Please sign in again.",
    };
  }
  return {
    ok: true,
    method: "cookie",
    role: "admin",
    expiresAt: new Date(expiresAtMs).toISOString(),
    jti,
  };
}

/**
 * Extracts a single cookie value strictly. Rejects duplicate occurrences of the
 * cookie name and preserves raw whitespace so malformed/padded values fail validation.
 */
export function parseCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  let found: string | null = null;
  let count = 0;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key !== name) continue;
    count += 1;
    if (count > 1) return null; // Reject duplicate/shadowed session cookies.
    const rawVal = part.slice(eqIdx + 1);
    if (/[\u0000-\u0020\u007f]/.test(rawVal)) return null;
    try {
      const decoded = decodeURIComponent(rawVal);
      if (/[\u0000-\u0020\u007f]/.test(decoded)) return null;
      found = decoded;
    } catch {
      return null;
    }
  }
  return found;
}

function getBackendUrl(env: EnvMap = process.env): string {
  return (env.BACKEND_API_URL ?? "http://127.0.0.1:3001").trim();
}

async function callBackendAuthEndpoint(
  path: string,
  payload: Record<string, unknown>,
  env: EnvMap = process.env
): Promise<Response> {
  const token = getConfiguredAdminToken(env);
  if (token.length < MIN_ADMIN_TOKEN_LENGTH) {
    throw new Error("ADMIN_API_TOKEN / MEDIA_ADMIN_TOKEN is not configured.");
  }
  return fetch(new URL(path, getBackendUrl(env)), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(BACKEND_AUTH_TIMEOUT_MS),
  });
}

export async function isSessionRevokedRemote(
  jti: string,
  env: EnvMap = process.env
): Promise<boolean> {
  if (!JTI_FORMAT.test(jti)) return true;
  const res = await callBackendAuthEndpoint("/api/v1/admin/auth/sessions/check", { jti }, env);
  if (!res.ok) {
    throw new Error(`Revocation check failed (${res.status}).`);
  }
  const data = (await res.json()) as { revoked?: unknown };
  if (typeof data.revoked !== "boolean") {
    throw new Error("Invalid revocation check response.");
  }
  return data.revoked;
}

export async function revokeSessionRemote(
  jti: string,
  env: EnvMap = process.env
): Promise<void> {
  if (!JTI_FORMAT.test(jti)) return;
  const res = await callBackendAuthEndpoint("/api/v1/admin/auth/sessions/revoke", { jti }, env);
  if (!res.ok) {
    throw new Error(`Session revocation failed (${res.status}).`);
  }
}

/** Verifies session signature, expiry, AND persistent server-side revocation. Fails closed. */
export async function verifyAdminSessionAsync(
  raw: string | undefined | null,
  env: EnvMap = process.env,
  nowMs: number = Date.now()
): Promise<AdminAuthResult> {
  const local = verifyAdminSessionValue(raw, nowMs, env);
  if (!local.ok || !local.jti) return local;
  try {
    const revoked = await isSessionRevokedRemote(local.jti, env);
    if (revoked) {
      return {
        ok: false,
        status: 401,
        code: "UNAUTHORIZED",
        message: "Session has been revoked. Please sign in again.",
      };
    }
    return local;
  } catch {
    return {
      ok: false,
      status: 503,
      code: "REVOCATION_UNAVAILABLE",
      message: "Authentication service is temporarily unavailable.",
    };
  }
}

export function authenticateAdminRequest(
  request: Request,
  env: EnvMap = process.env,
  nowMs: number = Date.now()
): AdminAuthResult {
  if (!isAdminAuthConfigured(env)) {
    return {
      ok: false,
      status: 503,
      code: "NOT_CONFIGURED",
      message: "ADMIN_API_TOKEN / MEDIA_ADMIN_TOKEN is not configured on the admin server.",
    };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (bearerMatch) {
    if (verifyAdminToken(bearerMatch[1]!, env)) {
      return { ok: true, method: "bearer", role: "admin", expiresAt: null, jti: null };
    }
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    };
  }

  const cookieVal = parseCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  return verifyAdminSessionValue(cookieVal, nowMs, env);
}

export async function authenticateAdminRequestAsync(
  request: Request,
  env: EnvMap = process.env,
  nowMs: number = Date.now()
): Promise<AdminAuthResult> {
  const local = authenticateAdminRequest(request, env, nowMs);
  if (!local.ok || local.method !== "cookie" || !local.jti) return local;
  try {
    const revoked = await isSessionRevokedRemote(local.jti, env);
    if (revoked) {
      return {
        ok: false,
        status: 401,
        code: "UNAUTHORIZED",
        message: "Session has been revoked. Please sign in again.",
      };
    }
    return local;
  } catch {
    return {
      ok: false,
      status: 503,
      code: "REVOCATION_UNAVAILABLE",
      message: "Authentication service is temporarily unavailable.",
    };
  }
}

function getRequestHost(request: Request, env: EnvMap = process.env): string {
  if (parseTrustedProxyHops(env) >= 1) {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    if (forwardedHost) return forwardedHost.toLowerCase();
  }
  const host = request.headers.get("host")?.trim();
  if (host) return host.toLowerCase();
  return new URL(request.url).host.toLowerCase();
}

/**
 * Fail-closed same-origin CSRF protection for cookie-authenticated mutations.
 * Requires either a valid matching Origin header OR Sec-Fetch-Site: same-origin.
 * Rejects any cross-site / same-site Fetch Metadata header, invalid/null Origin,
 * mismatched Origin host, or requests missing both Origin and Sec-Fetch-Site.
 */
export function checkSameOrigin(request: Request, env: EnvMap = process.env): Response | null {
  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase() ?? "";
  if (fetchSite && fetchSite !== "same-origin") {
    return Response.json(
      { error: { code: "FORBIDDEN", message: "Cross-site requests are not allowed." } },
      { status: 403, headers: NO_STORE }
    );
  }

  const origin = request.headers.get("origin");
  if (origin !== null) {
    const trimmedOrigin = origin.trim();
    if (!trimmedOrigin || trimmedOrigin.toLowerCase() === "null") {
      return Response.json(
        { error: { code: "FORBIDDEN", message: "Invalid request origin." } },
        { status: 403, headers: NO_STORE }
      );
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmedOrigin);
    } catch {
      return Response.json(
        { error: { code: "FORBIDDEN", message: "Invalid request origin." } },
        { status: 403, headers: NO_STORE }
      );
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return Response.json(
        { error: { code: "FORBIDDEN", message: "Invalid request origin protocol." } },
        { status: 403, headers: NO_STORE }
      );
    }
    if (parsed.host.toLowerCase() !== getRequestHost(request, env)) {
      return Response.json(
        { error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } },
        { status: 403, headers: NO_STORE }
      );
    }
    return null;
  }

  if (fetchSite === "same-origin") {
    return null;
  }

  return Response.json(
    {
      error: {
        code: "FORBIDDEN",
        message: "Missing Origin and same-origin Fetch Metadata header.",
      },
    },
    { status: 403, headers: NO_STORE }
  );
}

export async function requireAdminAuthAsync(
  request: Request,
  options: { enforceCsrf?: boolean; env?: EnvMap; nowMs?: number } = {}
): Promise<Response | null> {
  const result = await authenticateAdminRequestAsync(request, options.env, options.nowMs);
  if (!result.ok) {
    const headers: Record<string, string> =
      result.status === 401 ? { ...NO_STORE, "WWW-Authenticate": "Bearer" } : NO_STORE;
    return Response.json(
      { error: { code: result.code, message: result.message } },
      { status: result.status, headers }
    );
  }
  if (options.enforceCsrf && result.method === "cookie") {
    return checkSameOrigin(request, options.env);
  }
  return null;
}

/**
 * Always sets Secure in production (no loopback bypass). In non-production,
 * sets Secure on HTTPS URLs or when a trusted proxy signals HTTPS.
 */
export function shouldUseSecureCookie(request: Request, env: EnvMap = process.env): boolean {
  if (env.NODE_ENV === "production") return true;
  if (parseTrustedProxyHops(env) >= 1) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    if (proto === "https") return true;
  }
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return true;
  }
}

export function buildSessionCookieHeader(
  request: Request,
  value: string,
  maxAgeSeconds: number = ADMIN_SESSION_TTL_SECONDS,
  env: EnvMap = process.env
): string {
  const attrs = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, Math.trunc(maxAgeSeconds))}`,
  ];
  if (shouldUseSecureCookie(request, env)) {
    attrs.push("Secure");
  }
  return attrs.join("; ");
}

export function buildClearSessionCookieHeader(
  request: Request,
  env: EnvMap = process.env
): string {
  return buildSessionCookieHeader(request, "", 0, env);
}

/** Prevents open redirects with an exact /admin path boundary. */
export function sanitizeNextPath(raw: string | undefined | null): string {
  if (!raw) return "/admin";
  const trimmed = raw.trim();
  if (
    !/^\/admin(?:[/?#]|$)/.test(trimmed) ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed) ||
    /^\/admin\/%2f/i.test(trimmed)
  ) {
    return "/admin";
  }
  return trimmed;
}

/**
 * Resolves the client rate-limit key without trusting spoofed forwarding headers.
 * When TRUSTED_PROXY_HOPS is 0 (default), X-Forwarded-For and X-Real-IP are
 * completely ignored and all direct callers share "direct".
 * When TRUSTED_PROXY_HOPS = N >= 1, reads the Nth entry from the right of
 * X-Forwarded-For (never falling back to the client-supplied leftmost entry).
 */
export function getClientIp(request: Request, env: EnvMap = process.env): string {
  const hops = parseTrustedProxyHops(env);
  if (hops === 0) return "direct";

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const chain = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    if (chain.length < hops) return "direct";
    const candidate = chain[chain.length - hops]!;
    return IP_PATTERN.test(candidate) ? candidate : "direct";
  }
  if (hops === 1) {
    const realIp = request.headers.get("x-real-ip")?.trim() ?? "";
    if (IP_PATTERN.test(realIp)) return realIp;
  }
  return "direct";
}

function setBoundedFallback(
  key: string,
  value: { count: number; resetAt: number },
  nowMs: number
): void {
  if (!fallbackFailedLogins.has(key) && fallbackFailedLogins.size >= RATE_LIMIT_MAX_ENTRIES) {
    for (const [k, entry] of fallbackFailedLogins) {
      if (entry.resetAt <= nowMs) fallbackFailedLogins.delete(k);
    }
    while (fallbackFailedLogins.size >= RATE_LIMIT_MAX_ENTRIES) {
      const oldest = fallbackFailedLogins.keys().next().value;
      if (oldest === undefined) break;
      fallbackFailedLogins.delete(oldest);
    }
  }
  fallbackFailedLogins.delete(key);
  fallbackFailedLogins.set(key, value);
}

export function fallbackCheckLoginRateLimit(
  clientKey: string,
  nowMs: number = Date.now()
): boolean {
  const entry = fallbackFailedLogins.get(clientKey);
  if (!entry) return false;
  if (entry.resetAt <= nowMs) {
    fallbackFailedLogins.delete(clientKey);
    return false;
  }
  return entry.count >= RATE_LIMIT_MAX_FAILURES;
}

export function fallbackRecordFailedLogin(
  clientKey: string,
  nowMs: number = Date.now()
): boolean {
  const entry = fallbackFailedLogins.get(clientKey);
  if (!entry || entry.resetAt <= nowMs) {
    setBoundedFallback(
      clientKey,
      { count: 1, resetAt: nowMs + RATE_LIMIT_WINDOW_MS },
      nowMs
    );
    return false;
  }
  entry.count += 1;
  return entry.count >= RATE_LIMIT_MAX_FAILURES;
}

export function fallbackClearFailedLogins(clientKey: string): void {
  fallbackFailedLogins.delete(clientKey);
}

/**
 * Checks/updates shared PostgreSQL-backed login failure counters via the backend.
 * Falls back to a hard-bounded in-memory map (max 1,000 entries) only if the
 * backend is unreachable, so a transient outage never disables rate limiting.
 */
export async function loginRateLimitRemote(
  action: "check" | "fail" | "clear",
  clientKey: string,
  env: EnvMap = process.env,
  nowMs: number = Date.now()
): Promise<{ limited: boolean; shared: boolean }> {
  try {
    const res = await callBackendAuthEndpoint(
      "/api/v1/admin/auth/rate-limit",
      { action, clientKey },
      env
    );
    if (!res.ok) throw new Error(`Rate limit backend returned ${res.status}`);
    const data = (await res.json()) as { limited?: unknown };
    if (typeof data.limited !== "boolean") {
      throw new Error("Invalid rate limit response.");
    }
    return { limited: data.limited, shared: true };
  } catch {
    if (nowMs - lastRateLimitWarningMs > 60_000) {
      lastRateLimitWarningMs = nowMs;
      console.warn("[admin-auth] shared rate-limit endpoint unavailable; using bounded in-memory fallback.");
    }
    if (action === "clear") {
      fallbackClearFailedLogins(clientKey);
      return { limited: false, shared: false };
    }
    const limited =
      action === "check"
        ? fallbackCheckLoginRateLimit(clientKey, nowMs)
        : fallbackRecordFailedLogin(clientKey, nowMs);
    return { limited, shared: false };
  }
}

export function getRateLimitFallbackSizeForTests(): number {
  return fallbackFailedLogins.size;
}

export function resetLoginRateLimitsForTests(): void {
  fallbackFailedLogins.clear();
  lastRateLimitWarningMs = 0;
}
