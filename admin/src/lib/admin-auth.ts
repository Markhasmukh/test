import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/*
 * Server-side admin authentication, 2FA MFA challenge cookies, CSRF protection,
 * and session revocation for Klientyora Studio.
 *
 * Security model:
 * - Browser login uses email + scrypt password hash + 6-digit RFC 6238 TOTP 2FA
 *   verified by the backend against PostgreSQL (`admin_users`).
 * - Raw passwords and TOTP secrets never reach browser cookies or client logs.
 * - ADMIN_API_TOKEN || MEDIA_ADMIN_TOKEN (min 32 chars) is used strictly for
 *   internal server-to-server communication with the backend API and HMAC key
 *   derivation fallback (never as a browser login password/token).
 * - Session cookie format (v3):
 *   <13-digit-expiresAtMs>.<32-hex-jti>.<uuid-userId>.<sessionVersion>.<64-hex-hmac>
 * - MFA challenge cookie format (separate HMAC key, 5-minute TTL, single-use):
 *   <base64url-payload>.<64-hex-hmac>
 * - Revocation & user active/session_version checks are enforced server-side in
 *   PostgreSQL (`admin_revoked_sessions` + `admin_users`) and fail closed (503).
 */

export const MIN_ADMIN_TOKEN_LENGTH = 32;
export const ADMIN_SESSION_COOKIE = "klientyora_admin_session";
export const ADMIN_MFA_COOKIE = "klientyora_admin_mfa";
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12h default
export const ADMIN_REMEMBER_TTL_SECONDS = 30 * 24 * 60 * 60; // 30d when Remember Me is checked
export const ADMIN_MFA_TTL_SECONDS = 5 * 60; // 5m for 2FA step
export const MAX_LOGIN_BODY_BYTES = 4096;

const NO_STORE = { "Cache-Control": "no-store" };
const SESSION_FORMAT_V3 =
  /^(\d{13})\.([0-9a-f]{32})\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([1-9]\d{0,8})\.([0-9a-f]{64})$/i;
const MFA_FORMAT = /^([A-Za-z0-9_-]+)\.([0-9a-f]{64})$/;
const JTI_FORMAT = /^[0-9a-f]{32}$/;
const UUID_FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION_KEY_PREFIX = "klientyora-admin-session-v3:";
const MFA_KEY_PREFIX = "klientyora-admin-mfa-v1:";
const BACKEND_AUTH_TIMEOUT_MS = 8000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_FAILURES = 10;
const RATE_LIMIT_MAX_ENTRIES = 1000;
const IP_PATTERN = /^[0-9a-fA-F:.]{2,45}$/;

export type EnvMap = Record<string, string | undefined>;

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string;
  role: "admin" | "editor";
  totpEnabled: boolean;
}

export interface MfaChallengePayload {
  userId: string;
  email: string;
  role: "admin" | "editor";
  rememberMe: boolean;
  purpose: "totp_verify" | "totp_setup";
  jti: string;
  expiresAtMs: number;
}

export type AdminAuthResult =
  | {
      ok: true;
      method: "cookie" | "bearer";
      role: "admin" | "editor";
      expiresAt: string | null;
      expiresAtMs: number | null;
      jti: string | null;
      userId: string | null;
      sessionVersion: number | null;
      user?: AdminUserSummary;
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

export function getConfiguredAdminToken(env: EnvMap = process.env): string {
  return (env.ADMIN_API_TOKEN || env.MEDIA_ADMIN_TOKEN || "").trim();
}

function getSessionSigningSecret(env: EnvMap = process.env): string {
  return (env.ADMIN_SESSION_SECRET || env.ADMIN_API_TOKEN || env.MEDIA_ADMIN_TOKEN || "").trim();
}

function deriveSessionKey(secret: string): Buffer {
  return sha256(`${SESSION_KEY_PREFIX}${secret}`);
}

function deriveMfaKey(secret: string): Buffer {
  return sha256(`${MFA_KEY_PREFIX}${secret}`);
}

export function isAdminAuthConfigured(env: EnvMap = process.env): boolean {
  return (
    getConfiguredAdminToken(env).length >= MIN_ADMIN_TOKEN_LENGTH &&
    getSessionSigningSecret(env).length >= MIN_ADMIN_TOKEN_LENGTH
  );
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
  identity: { userId: string; sessionVersion: number; rememberMe?: boolean },
  nowMs: number = Date.now(),
  env: EnvMap = process.env
): { value: string; jti: string; expiresAt: string; expiresAtMs: number; maxAgeSeconds: number } {
  const secret = getSessionSigningSecret(env);
  if (secret.length < MIN_ADMIN_TOKEN_LENGTH) {
    throw new Error("Admin session secret is not configured.");
  }
  if (!UUID_FORMAT.test(identity.userId)) {
    throw new Error("Invalid admin user identifier.");
  }
  const sv = Math.trunc(identity.sessionVersion);
  if (!Number.isInteger(sv) || sv < 1) {
    throw new Error("Invalid admin session version.");
  }
  const maxAgeSeconds = identity.rememberMe ? ADMIN_REMEMBER_TTL_SECONDS : ADMIN_SESSION_TTL_SECONDS;
  const expiresAtMs = nowMs + maxAgeSeconds * 1000;
  const jti = randomBytes(16).toString("hex");
  const payload = `${expiresAtMs}.${jti}.${identity.userId.toLowerCase()}.${sv}`;
  const signature = createHmac("sha256", deriveSessionKey(secret))
    .update(payload)
    .digest("hex");
  return {
    value: `${payload}.${signature}`,
    jti,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
    maxAgeSeconds,
  };
}

/** Verifies v3 session cookie format, HMAC signature, and expiry (strict: no trimming). */
export function verifyAdminSessionValue(
  raw: string | undefined | null,
  nowMs: number = Date.now(),
  env: EnvMap = process.env
): AdminAuthResult {
  const secret = getSessionSigningSecret(env);
  if (secret.length < MIN_ADMIN_TOKEN_LENGTH) {
    return {
      ok: false,
      status: 503,
      code: "NOT_CONFIGURED",
      message: "Admin backend auth secret is not configured on the server.",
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
  const match = SESSION_FORMAT_V3.exec(raw);
  if (!match) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Invalid session.",
    };
  }
  const expiresPart = match[1]!;
  const jti = match[2]!.toLowerCase();
  const userId = match[3]!.toLowerCase();
  const sessionVersion = Number.parseInt(match[4]!, 10);
  const providedSigHex = match[5]!.toLowerCase();
  const payload = `${expiresPart}.${jti}.${userId}.${sessionVersion}`;
  const expectedSigHex = createHmac("sha256", deriveSessionKey(secret))
    .update(payload)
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
    expiresAtMs > nowMs + ADMIN_REMEMBER_TTL_SECONDS * 1000 + 60_000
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
    expiresAtMs,
    jti,
    userId,
    sessionVersion,
  };
}

export function createMfaChallengeValue(
  input: Omit<MfaChallengePayload, "jti" | "expiresAtMs">,
  nowMs: number = Date.now(),
  env: EnvMap = process.env
): { value: string; jti: string; expiresAtMs: number; maxAgeSeconds: number } {
  const secret = getSessionSigningSecret(env);
  if (secret.length < MIN_ADMIN_TOKEN_LENGTH) {
    throw new Error("Admin session secret is not configured.");
  }
  const jti = randomBytes(16).toString("hex");
  const expiresAtMs = nowMs + ADMIN_MFA_TTL_SECONDS * 1000;
  const payload: MfaChallengePayload = {
    userId: input.userId.toLowerCase(),
    email: input.email.toLowerCase(),
    role: input.role,
    rememberMe: Boolean(input.rememberMe),
    purpose: input.purpose,
    jti,
    expiresAtMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", deriveMfaKey(secret)).update(encoded).digest("hex");
  return {
    value: `${encoded}.${sig}`,
    jti,
    expiresAtMs,
    maxAgeSeconds: ADMIN_MFA_TTL_SECONDS,
  };
}

export function verifyMfaChallengeValue(
  raw: string | undefined | null,
  nowMs: number = Date.now(),
  env: EnvMap = process.env
): MfaChallengePayload | null {
  const secret = getSessionSigningSecret(env);
  if (secret.length < MIN_ADMIN_TOKEN_LENGTH || !raw || typeof raw !== "string") {
    return null;
  }
  const match = MFA_FORMAT.exec(raw);
  if (!match) return null;
  const encoded = match[1]!;
  const providedSig = match[2]!.toLowerCase();
  const expectedSig = createHmac("sha256", deriveMfaKey(secret)).update(encoded).digest("hex");
  const a = Buffer.from(providedSig, "hex");
  const b = Buffer.from(expectedSig, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<MfaChallengePayload>;
    if (
      !parsed ||
      typeof parsed.userId !== "string" ||
      !UUID_FORMAT.test(parsed.userId) ||
      typeof parsed.email !== "string" ||
      (parsed.role !== "admin" && parsed.role !== "editor") ||
      typeof parsed.rememberMe !== "boolean" ||
      (parsed.purpose !== "totp_verify" && parsed.purpose !== "totp_setup") ||
      typeof parsed.jti !== "string" ||
      !JTI_FORMAT.test(parsed.jti) ||
      typeof parsed.expiresAtMs !== "number" ||
      !Number.isSafeInteger(parsed.expiresAtMs) ||
      parsed.expiresAtMs <= nowMs ||
      parsed.expiresAtMs > nowMs + ADMIN_MFA_TTL_SECONDS * 1000 + 30_000
    ) {
      return null;
    }
    return parsed as MfaChallengePayload;
  } catch {
    return null;
  }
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
    if (count > 1) return null;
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

export async function callBackendAuthEndpoint(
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

export async function checkAdminSessionRemote(
  params: { jti: string; userId: string; sessionVersion: number },
  env: EnvMap = process.env
): Promise<{ revoked: boolean; user?: AdminUserSummary }> {
  if (!JTI_FORMAT.test(params.jti) || !UUID_FORMAT.test(params.userId)) {
    return { revoked: true };
  }
  const res = await callBackendAuthEndpoint(
    "/api/v1/admin/auth/sessions/check",
    {
      jti: params.jti,
      userId: params.userId,
      sessionVersion: params.sessionVersion,
    },
    env
  );
  if (!res.ok) {
    throw new Error(`Session check failed (${res.status}).`);
  }
  const data = (await res.json()) as { revoked?: unknown; user?: AdminUserSummary };
  if (typeof data.revoked !== "boolean") {
    throw new Error("Invalid session check response.");
  }
  return { revoked: data.revoked, user: data.user };
}

export async function revokeSessionRemote(
  jti: string,
  expiresAtMs?: number,
  env: EnvMap = process.env
): Promise<void> {
  if (!JTI_FORMAT.test(jti)) return;
  const payload: Record<string, unknown> = { jti };
  if (typeof expiresAtMs === "number" && Number.isFinite(expiresAtMs)) {
    payload.expiresAtMs = expiresAtMs;
  }
  const res = await callBackendAuthEndpoint("/api/v1/admin/auth/sessions/revoke", payload, env);
  if (!res.ok) {
    throw new Error(`Session revocation failed (${res.status}).`);
  }
}

/** Verifies session signature, expiry, revocation, active status, and session version. Fails closed. */
export async function verifyAdminSessionAsync(
  raw: string | undefined | null,
  env: EnvMap = process.env,
  nowMs: number = Date.now()
): Promise<AdminAuthResult> {
  const local = verifyAdminSessionValue(raw, nowMs, env);
  if (!local.ok || !local.jti || !local.userId || !local.sessionVersion) return local;
  try {
    const check = await checkAdminSessionRemote(
      { jti: local.jti, userId: local.userId, sessionVersion: local.sessionVersion },
      env
    );
    if (check.revoked) {
      return {
        ok: false,
        status: 401,
        code: "UNAUTHORIZED",
        message: "Session has expired or been revoked. Please sign in again.",
      };
    }
    return {
      ...local,
      role: check.user?.role ?? local.role,
      user: check.user,
    };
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
      message: "Admin backend auth secret is not configured on the server.",
    };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (bearerMatch) {
    if (verifyAdminToken(bearerMatch[1]!, env)) {
      return {
        ok: true,
        method: "bearer",
        role: "admin",
        expiresAt: null,
        expiresAtMs: null,
        jti: null,
        userId: null,
        sessionVersion: null,
      };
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
  if (!local.ok || local.method !== "cookie" || !local.jti || !local.userId || !local.sessionVersion) {
    return local;
  }
  try {
    const check = await checkAdminSessionRemote(
      { jti: local.jti, userId: local.userId, sessionVersion: local.sessionVersion },
      env
    );
    if (check.revoked) {
      return {
        ok: false,
        status: 401,
        code: "UNAUTHORIZED",
        message: "Session has expired or been revoked. Please sign in again.",
      };
    }
    return {
      ...local,
      role: check.user?.role ?? local.role,
      user: check.user,
    };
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

export function buildMfaCookieHeader(
  request: Request,
  value: string,
  maxAgeSeconds: number = ADMIN_MFA_TTL_SECONDS,
  env: EnvMap = process.env
): string {
  const attrs = [
    `${ADMIN_MFA_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/api/auth",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, Math.trunc(maxAgeSeconds))}`,
  ];
  if (shouldUseSecureCookie(request, env)) {
    attrs.push("Secure");
  }
  return attrs.join("; ");
}

export function buildClearMfaCookieHeader(
  request: Request,
  env: EnvMap = process.env
): string {
  return buildMfaCookieHeader(request, "", 0, env);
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

export async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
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
