import assert from "node:assert/strict";
import fs from "node:fs";
import * as moduleNs from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  ADMIN_MFA_COOKIE,
  ADMIN_REMEMBER_TTL_SECONDS,
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  authenticateAdminRequest,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  checkSameOrigin,
  createAdminSessionValue,
  createMfaChallengeValue,
  fallbackCheckLoginRateLimit,
  fallbackRecordFailedLogin,
  getClientIp,
  getRateLimitFallbackSizeForTests,
  MAX_LOGIN_BODY_BYTES,
  requireAdminAuthAsync,
  resetLoginRateLimitsForTests,
  sanitizeNextPath,
  shouldUseSecureCookie,
  verifyAdminSessionValue,
  verifyAdminToken,
  verifyMfaChallengeValue,
} from "../src/lib/admin-auth.ts";
import {
  deleteMediaAsset,
  describeDeleteOutcome,
} from "../src/lib/media-client.ts";

// Register Node loader hook so route handlers using Next.js "@/" imports load directly.
const srcRoot = path.resolve(import.meta.dirname, "..", "src");
const registerHooks = (
  moduleNs as unknown as {
    registerHooks?: (hooks: {
      resolve: (
        specifier: string,
        context: unknown,
        nextResolve: (spec: string, ctx: unknown) => { url: string }
      ) => { url: string; shortCircuit?: boolean };
    }) => void;
  }
).registerHooks;

if (registerHooks) {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith("@/")) {
        const base = path.join(srcRoot, specifier.slice(2));
        for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return { url: pathToFileURL(candidate).href, shortCircuit: true };
          }
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const TEST_TOKEN = "test-admin-token-for-unit-tests-0123456789abcdef";
const OTHER_TOKEN = "wrong-admin-token-for-unit-tests-fedcba9876543210";
const TEST_USER_ID = "11111111-2222-4333-8444-555555555555";
const TEST_EMAIL = "admin@klientyora.com";
const TEST_PASSWORD = "AdminPassword!2026";
const TEST_TOTP_CODE = "123456";

const mediaRoute = await import("../src/app/api/media/route.ts");
const mediaIdRoute = await import("../src/app/api/media/[id]/route.ts");
const mediaFileRoute = await import("../src/app/api/media/[id]/file/route.ts");
const adminProxyRoute = await import("../src/app/api/admin/[...slug]/route.ts");
const loginRoute = await import("../src/app/api/auth/login/route.ts");
const verify2faRoute = await import("../src/app/api/auth/2fa/verify/route.ts");
const logoutRoute = await import("../src/app/api/auth/logout/route.ts");
const sessionRoute = await import("../src/app/api/auth/session/route.ts");

function makeSessionCookie(
  nowMs = Date.now(),
  rememberMe = false
): { cookie: string; jti: string; value: string } {
  const created = createAdminSessionValue(
    { userId: TEST_USER_ID, sessionVersion: 1, rememberMe },
    nowMs,
    { ADMIN_API_TOKEN: TEST_TOKEN }
  );
  return {
    cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(created.value)}`,
    jti: created.jti,
    value: created.value,
  };
}

/**
 * Simulates the shared PostgreSQL-backed backend endpoints (`admin_users`,
 * `admin_revoked_sessions`, `rate_limits`) for email + password + 2FA auth tests.
 */
function createSharedBackendMock() {
  const revokedJtis = new Set<string>();
  const failureCounts = new Map<string, number>();
  const upstreamCalls: Array<{ url: string; auth: string | null; method: string }> = [];
  let failRevocation = false;

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const auth = headers.get("authorization");

    if (url.includes("/api/v1/admin/auth/login")) {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        email?: string;
        password?: string;
        clientKey?: string;
      };
      const ipKey = `ip:${body.clientKey ?? "direct"}`;
      if ((failureCounts.get(ipKey) ?? 0) >= 10) {
        return Response.json({ error: { code: "TOO_MANY_ATTEMPTS", message: "Too many attempts." } }, { status: 429 });
      }
      if (body.email !== TEST_EMAIL || body.password !== TEST_PASSWORD) {
        const next = (failureCounts.get(ipKey) ?? 0) + 1;
        failureCounts.set(ipKey, next);
        if (next >= 10) {
          return Response.json({ error: { code: "TOO_MANY_ATTEMPTS", message: "Too many attempts." } }, { status: 429 });
        }
        return Response.json({ error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." } }, { status: 401 });
      }
      failureCounts.delete(ipKey);
      return Response.json({
        status: "totp_required",
        user: {
          id: TEST_USER_ID,
          email: TEST_EMAIL,
          name: "Admin",
          role: "admin",
          totpEnabled: true,
        },
        sessionVersion: 1,
      });
    }

    if (url.includes("/api/v1/admin/auth/2fa/verify")) {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        challengeJti: string;
        code: string;
      };
      if (revokedJtis.has(body.challengeJti)) {
        return Response.json({ error: { code: "INVALID_CHALLENGE", message: "Expired." } }, { status: 401 });
      }
      if (body.code !== TEST_TOTP_CODE) {
        return Response.json({ error: { code: "INVALID_CODE", message: "Invalid 6-digit code." } }, { status: 401 });
      }
      revokedJtis.add(body.challengeJti);
      return Response.json({
        verified: true,
        user: {
          id: TEST_USER_ID,
          email: TEST_EMAIL,
          name: "Admin",
          role: "admin",
          totpEnabled: true,
        },
        sessionVersion: 1,
      });
    }

    if (url.includes("/api/v1/admin/auth/sessions/revoke")) {
      if (failRevocation) return Response.json({ error: { message: "down" } }, { status: 503 });
      const body = JSON.parse(String(init?.body ?? "{}")) as { jti: string };
      revokedJtis.add(body.jti);
      return Response.json({ revoked: true });
    }
    if (url.includes("/api/v1/admin/auth/sessions/check")) {
      if (failRevocation) return Response.json({ error: { message: "down" } }, { status: 503 });
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        jti: string;
        userId?: string;
        sessionVersion?: number;
      };
      const isRevoked =
        revokedJtis.has(body.jti) ||
        (body.userId !== undefined && (body.userId !== TEST_USER_ID || body.sessionVersion !== 1));
      return Response.json({
        revoked: isRevoked,
        user: isRevoked
          ? undefined
          : {
              id: TEST_USER_ID,
              email: TEST_EMAIL,
              name: "Admin",
              role: "admin",
              totpEnabled: true,
            },
      });
    }
    if (url.includes("/api/v1/admin/auth/rate-limit")) {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        action: "check" | "fail" | "clear";
        clientKey: string;
      };
      if (body.action === "clear") {
        failureCounts.delete(body.clientKey);
        return Response.json({ limited: false, count: 0 });
      }
      if (body.action === "check") {
        const count = failureCounts.get(body.clientKey) ?? 0;
        return Response.json({ limited: count >= 10, count });
      }
      const next = (failureCounts.get(body.clientKey) ?? 0) + 1;
      failureCounts.set(body.clientKey, next);
      return Response.json({ limited: next >= 10, count: next });
    }

    upstreamCalls.push({ url, auth, method: init?.method ?? "GET" });
    if (url.includes("/content")) {
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "Content-Type": "image/avif" },
      });
    }
    if ((init?.method ?? "GET") === "DELETE") {
      return Response.json({
        deleted: true,
        id: "00000000-0000-4000-8000-000000000001",
        s3: "deleted",
        cdn: {
          status: "requested",
          invalidationId: "INV1",
          invalidationStatus: "InProgress",
          paths: ["/klientyora/media/2026/12/a.avif"],
          callerReference: "ref-1",
        },
        cdnCacheCleared: false,
        retried: false,
        message: "Deleted from storage. CDN cache invalidation is in progress.",
      });
    }
    return Response.json({ ok: true, items: [], cdnConfigured: true });
  }) as typeof fetch;

  return {
    mockFetch,
    revokedJtis,
    failureCounts,
    upstreamCalls,
    setFailRevocation: (v: boolean) => {
      failRevocation = v;
    },
  };
}

describe("admin-auth core & hardening", () => {
  const originalFetch = globalThis.fetch;
  const prevAdmin = process.env.ADMIN_API_TOKEN;
  const prevMedia = process.env.MEDIA_ADMIN_TOKEN;
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  let backend: ReturnType<typeof createSharedBackendMock>;

  beforeEach(() => {
    process.env.ADMIN_API_TOKEN = TEST_TOKEN;
    delete process.env.MEDIA_ADMIN_TOKEN;
    delete process.env.TRUSTED_PROXY_HOPS;
    resetLoginRateLimitsForTests();
    backend = createSharedBackendMock();
    globalThis.fetch = backend.mockFetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (prevAdmin === undefined) delete process.env.ADMIN_API_TOKEN;
    else process.env.ADMIN_API_TOKEN = prevAdmin;
    if (prevMedia === undefined) delete process.env.MEDIA_ADMIN_TOKEN;
    else process.env.MEDIA_ADMIN_TOKEN = prevMedia;
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
  });

  it("fails closed with 503 when token is missing, whitespace, or too short", async () => {
    const req = new Request("http://localhost:3002/api/media");
    const missing = authenticateAdminRequest(req, {});
    assert.equal(missing.ok, false);
    assert.equal(!missing.ok && missing.status, 503);

    const shortRes = await requireAdminAuthAsync(req, { env: { ADMIN_API_TOKEN: "too-short" } });
    assert.equal(shortRes?.status, 503);

    const overrideShort = await requireAdminAuthAsync(req, {
      env: { ADMIN_API_TOKEN: "short", MEDIA_ADMIN_TOKEN: TEST_TOKEN },
    });
    assert.equal(overrideShort?.status, 503);
  });

  it("verifies tokens strictly in constant time and falls back to MEDIA_ADMIN_TOKEN when ADMIN_API_TOKEN unset", () => {
    assert.equal(verifyAdminToken(TEST_TOKEN, { ADMIN_API_TOKEN: TEST_TOKEN }), true);
    assert.equal(verifyAdminToken(TEST_TOKEN, { MEDIA_ADMIN_TOKEN: TEST_TOKEN }), true);
    assert.equal(verifyAdminToken(` ${TEST_TOKEN} `, { ADMIN_API_TOKEN: TEST_TOKEN }), false);
    assert.equal(verifyAdminToken(OTHER_TOKEN, { ADMIN_API_TOKEN: TEST_TOKEN }), false);
    assert.equal(verifyAdminToken("", { ADMIN_API_TOKEN: TEST_TOKEN }), false);
  });

  it("rejects malformed, whitespace-padded, duplicate, tampered, expired, MFA, and rotated session cookies", () => {
    const now = Date.now();
    const created = createAdminSessionValue(
      { userId: TEST_USER_ID, sessionVersion: 1, rememberMe: false },
      now,
      { ADMIN_API_TOKEN: TEST_TOKEN }
    );
    assert.equal(created.value.includes(TEST_TOKEN), false);

    assert.equal(verifyAdminSessionValue(created.value, now + 1000, { ADMIN_API_TOKEN: TEST_TOKEN }).ok, true);
    assert.equal(verifyAdminSessionValue(` ${created.value}`, now + 1000, { ADMIN_API_TOKEN: TEST_TOKEN }).ok, false);
    assert.equal(verifyAdminSessionValue(`${created.value}\n`, now + 1000, { ADMIN_API_TOKEN: TEST_TOKEN }).ok, false);
    assert.equal(verifyAdminSessionValue(TEST_TOKEN, now + 1000, { ADMIN_API_TOKEN: TEST_TOKEN }).ok, false);

    const mfa = createMfaChallengeValue(
      {
        userId: TEST_USER_ID,
        email: TEST_EMAIL,
        role: "admin",
        rememberMe: false,
        purpose: "totp_verify",
      },
      now,
      { ADMIN_API_TOKEN: TEST_TOKEN }
    );
    assert.ok(verifyMfaChallengeValue(mfa.value, now + 1000, { ADMIN_API_TOKEN: TEST_TOKEN }));
    assert.equal(verifyAdminSessionValue(mfa.value, now + 1000, { ADMIN_API_TOKEN: TEST_TOKEN }).ok, false);

    const expired = verifyAdminSessionValue(
      created.value,
      now + ADMIN_SESSION_TTL_SECONDS * 1000 + 1,
      { ADMIN_API_TOKEN: TEST_TOKEN }
    );
    assert.equal(expired.ok, false);
    assert.equal(!expired.ok && expired.status, 401);

    const remembered = createAdminSessionValue(
      { userId: TEST_USER_ID, sessionVersion: 1, rememberMe: true },
      now,
      { ADMIN_API_TOKEN: TEST_TOKEN }
    );
    assert.equal(
      verifyAdminSessionValue(remembered.value, now + ADMIN_REMEMBER_TTL_SECONDS * 1000 - 1000, {
        ADMIN_API_TOKEN: TEST_TOKEN,
      }).ok,
      true
    );

    const tampered = `${created.value.slice(0, -1)}${created.value.endsWith("0") ? "1" : "0"}`;
    assert.equal(verifyAdminSessionValue(tampered, now + 1000, { ADMIN_API_TOKEN: TEST_TOKEN }).ok, false);

    // Secret rotation invalidates old sessions immediately.
    assert.equal(verifyAdminSessionValue(created.value, now + 1000, { ADMIN_API_TOKEN: OTHER_TOKEN }).ok, false);

    // Duplicate/shadowed session cookie rejected.
    const dupReq = new Request("http://localhost:3002/api/media", {
      headers: {
        Cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(created.value)}; ${ADMIN_SESSION_COOKIE}=${encodeURIComponent(created.value)}`,
      },
    });
    assert.equal(authenticateAdminRequest(dupReq).ok, false);
  });

  it("always sets Secure cookies in production even on HTTP/loopback hosts", () => {
    const httpLoopback = new Request("http://127.0.0.1:3002/api/auth/login", {
      headers: { Host: "127.0.0.1:3002" },
    });
    assert.equal(shouldUseSecureCookie(httpLoopback, { NODE_ENV: "production" }), true);
    const prodCookie = buildSessionCookieHeader(httpLoopback, "abc", 60, { NODE_ENV: "production" });
    assert.match(prodCookie, /HttpOnly/);
    assert.match(prodCookie, /SameSite=Lax/);
    assert.match(prodCookie, /;\s*Secure\b/);

    const devCookie = buildSessionCookieHeader(httpLoopback, "abc", 60, { NODE_ENV: "development" });
    assert.doesNotMatch(devCookie, /;\s*Secure\b/);

    const cleared = buildClearSessionCookieHeader(httpLoopback, { NODE_ENV: "production" });
    assert.match(cleared, /Max-Age=0/);
    assert.match(cleared, /;\s*Secure\b/);
  });

  it("enforces fail-closed CSRF protection and refuses spoofed X-Forwarded-Host", async () => {
    const { cookie } = makeSessionCookie();

    // Foreign Origin -> 403
    assert.equal(
      checkSameOrigin(new Request("http://localhost:3002/api/media", { method: "POST", headers: { Origin: "https://evil.example" } }))?.status,
      403
    );
    // Missing BOTH Origin and Sec-Fetch-Site -> 403 (fail closed!)
    const missingBoth = new Request("http://localhost:3002/api/media", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    assert.equal((await requireAdminAuthAsync(missingBoth, { enforceCsrf: true }))?.status, 403);

    // Null / malformed / same-site / cross-site Fetch Metadata -> 403
    assert.equal(checkSameOrigin(new Request("http://localhost:3002/api/media", { method: "POST", headers: { Origin: "null" } }))?.status, 403);
    assert.equal(checkSameOrigin(new Request("http://localhost:3002/api/media", { method: "POST", headers: { Origin: "not-a-url" } }))?.status, 403);
    assert.equal(checkSameOrigin(new Request("http://localhost:3002/api/media", { method: "POST", headers: { "Sec-Fetch-Site": "cross-site" } }))?.status, 403);
    assert.equal(checkSameOrigin(new Request("http://localhost:3002/api/media", { method: "POST", headers: { "Sec-Fetch-Site": "same-site" } }))?.status, 403);

    // Spoofed X-Forwarded-Host MUST NOT bypass CSRF when TRUSTED_PROXY_HOPS is 0 (default)
    const spoofedFwdHost = new Request("http://localhost:3002/api/media", {
      method: "POST",
      headers: {
        Cookie: cookie,
        Host: "localhost:3002",
        "X-Forwarded-Host": "attacker.example",
        Origin: "https://attacker.example",
      },
    });
    assert.equal((await requireAdminAuthAsync(spoofedFwdHost, { enforceCsrf: true }))?.status, 403);

    // Valid trusted proxy config honors X-Forwarded-Host
    assert.equal(checkSameOrigin(spoofedFwdHost, { TRUSTED_PROXY_HOPS: "1" }), null);

    // Legitimate same-origin Origin or Sec-Fetch-Site: same-origin succeeds
    const validOrigin = new Request("http://localhost:3002/api/media", {
      method: "POST",
      headers: { Cookie: cookie, Origin: "http://localhost:3002" },
    });
    assert.equal(await requireAdminAuthAsync(validOrigin, { enforceCsrf: true }), null);

    const validFetchSite = new Request("http://localhost:3002/api/media", {
      method: "POST",
      headers: { Cookie: cookie, "Sec-Fetch-Site": "same-origin" },
    });
    assert.equal(await requireAdminAuthAsync(validFetchSite, { enforceCsrf: true }), null);

    // Bearer-token mutations remain exempt from CSRF checks
    const bearerPost = new Request("http://localhost:3002/api/media", {
      method: "POST",
      headers: { Authorization: `Bearer ${TEST_TOKEN}` },
    });
    assert.equal(await requireAdminAuthAsync(bearerPost, { enforceCsrf: true }), null);
  });

  it("ignores spoofed X-Forwarded-For / X-Real-IP when TRUSTED_PROXY_HOPS is unset", () => {
    const req1 = new Request("http://localhost:3002/api/auth/login", {
      headers: { "X-Forwarded-For": "10.0.0.1", "X-Real-IP": "10.0.0.1" },
    });
    const req2 = new Request("http://localhost:3002/api/auth/login", {
      headers: { "X-Forwarded-For": "10.0.0.2", "X-Real-IP": "10.0.0.2" },
    });
    assert.equal(getClientIp(req1, {}), "direct");
    assert.equal(getClientIp(req2, {}), "direct");

    // With TRUSTED_PROXY_HOPS=1, takes rightmost proxy-appended IP, ignoring spoofed left entry
    const proxied = new Request("http://localhost:3002/api/auth/login", {
      headers: { "X-Forwarded-For": "spoofed.ip, 198.51.100.77" },
    });
    assert.equal(getClientIp(proxied, { TRUSTED_PROXY_HOPS: "1" }), "198.51.100.77");

    // Chain shorter than TRUSTED_PROXY_HOPS never falls back to client-controlled chain[0]
    const tooShort = new Request("http://localhost:3002/api/auth/login", {
      headers: { "X-Forwarded-For": "198.51.100.77" },
    });
    assert.equal(getClientIp(tooShort, { TRUSTED_PROXY_HOPS: "2" }), "direct");
  });

  it("sanitizes redirect next paths with an exact /admin boundary", () => {
    assert.equal(sanitizeNextPath("/admin"), "/admin");
    assert.equal(sanitizeNextPath("/admin/media?tab=1"), "/admin/media?tab=1");
    assert.equal(sanitizeNextPath("/admin?x=1"), "/admin?x=1");
    assert.equal(sanitizeNextPath("/administrator"), "/admin");
    assert.equal(sanitizeNextPath("/admin.evil.com"), "/admin");
    assert.equal(sanitizeNextPath("/admin/%2f%2fevil.com"), "/admin");
    assert.equal(sanitizeNextPath("https://evil.example"), "/admin");
    assert.equal(sanitizeNextPath("//evil.example/admin"), "/admin");
    assert.equal(sanitizeNextPath("/admin\\evil.example"), "/admin");
    assert.equal(sanitizeNextPath("/admin\nX: y"), "/admin");
    assert.equal(sanitizeNextPath("/other"), "/admin");
  });

  it("keeps fallback in-memory rate-limit storage hard-bounded at 1000 entries", () => {
    const now = Date.now();
    for (let i = 0; i < 2500; i++) {
      fallbackRecordFailedLogin(`203.0.113.${i}`, now);
    }
    assert.equal(getRateLimitFallbackSizeForTests(), 1000);
    assert.equal(fallbackCheckLoginRateLimit("203.0.113.0", now), false);
  });
});

describe("admin auth endpoints: revocation, CSRF, rate limit, body limit", () => {
  const originalFetch = globalThis.fetch;
  const prevAdmin = process.env.ADMIN_API_TOKEN;
  const prevMedia = process.env.MEDIA_ADMIN_TOKEN;
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  let backend: ReturnType<typeof createSharedBackendMock>;

  beforeEach(() => {
    process.env.ADMIN_API_TOKEN = TEST_TOKEN;
    delete process.env.MEDIA_ADMIN_TOKEN;
    delete process.env.TRUSTED_PROXY_HOPS;
    resetLoginRateLimitsForTests();
    backend = createSharedBackendMock();
    globalThis.fetch = backend.mockFetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (prevAdmin === undefined) delete process.env.ADMIN_API_TOKEN;
    else process.env.ADMIN_API_TOKEN = prevAdmin;
    if (prevMedia === undefined) delete process.env.MEDIA_ADMIN_TOKEN;
    else process.env.MEDIA_ADMIN_TOKEN = prevMedia;
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
  });

  it("rejects raw token login payloads and enforces rate limiting across spoofed IPs", async () => {
    const tokenRes = await loginRoute.POST(
      new Request("http://localhost:3002/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3002",
        },
        body: JSON.stringify({ token: TEST_TOKEN }),
      })
    );
    assert.equal(tokenRes.status, 401);

    for (let i = 0; i < 10; i++) {
      const res = await loginRoute.POST(
        new Request("http://localhost:3002/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3002",
            "X-Forwarded-For": `198.51.100.${i + 1}`,
          },
          body: JSON.stringify({ email: TEST_EMAIL, password: "wrong-password" }),
        })
      );
      assert.equal(res.status, i < 9 ? 401 : 429);
    }

    const attemptWithSpoofedIp = await loginRoute.POST(
      new Request("http://localhost:3002/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3002",
          "X-Forwarded-For": "203.0.113.250",
        },
        body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
      })
    );
    assert.equal(attemptWithSpoofedIp.status, 429);
  });

  it("enforces login rate limiting across two separate app instances sharing the backend store", async () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    const instanceAReq = (password: string) =>
      loginRoute.POST(
        new Request("http://instance-a.local/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://instance-a.local",
            "X-Forwarded-For": "198.51.100.55",
          },
          body: JSON.stringify({ email: TEST_EMAIL, password }),
        })
      );
    const instanceBReq = (password: string) =>
      loginRoute.POST(
        new Request("http://instance-b.local/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://instance-b.local",
            "X-Forwarded-For": "198.51.100.55",
          },
          body: JSON.stringify({ email: TEST_EMAIL, password }),
        })
      );

    for (let i = 0; i < 5; i++) assert.equal((await instanceAReq("wrong")).status, 401);
    for (let i = 0; i < 4; i++) assert.equal((await instanceBReq("wrong")).status, 401);
    assert.equal((await instanceBReq("wrong")).status, 429);
    // Instance A is now locked out too, even with the valid password.
    assert.equal((await instanceAReq(TEST_PASSWORD)).status, 429);
  });

  it("rejects oversized login request bodies with 413", async () => {
    const oversized = JSON.stringify({ email: TEST_EMAIL, password: "a".repeat(MAX_LOGIN_BODY_BYTES + 100) });
    const res = await loginRoute.POST(
      new Request("http://localhost:3002/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3002",
        },
        body: oversized,
      })
    );
    assert.equal(res.status, 413);
  });

  it("requires 6-digit 2FA after email/password login, rejects MFA replay, and revokes on logout", async () => {
    const step1Res = await loginRoute.POST(
      new Request("http://localhost:3002/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3002" },
        body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD, rememberMe: true }),
      })
    );
    assert.equal(step1Res.status, 200);
    const step1Body = (await step1Res.json()) as { status?: string; email?: string };
    assert.equal(step1Body.status, "totp_required");
    assert.equal(step1Body.email, TEST_EMAIL);

    const mfaSetCookie = step1Res.headers.get("set-cookie") ?? "";
    assert.match(mfaSetCookie, new RegExp(`^${ADMIN_MFA_COOKIE}=`));
    assert.match(mfaSetCookie, /HttpOnly/);
    const mfaCookiePair = mfaSetCookie.split(";")[0]!;

    // MFA cookie MUST NOT grant access to /api/auth/session or /api/media.
    assert.equal(
      (await sessionRoute.GET(new Request("http://localhost:3002/api/auth/session", { headers: { Cookie: mfaCookiePair } }))).status,
      401
    );

    // Wrong 6-digit code fails.
    const badCodeRes = await verify2faRoute.POST(
      new Request("http://localhost:3002/api/auth/2fa/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3002",
          Cookie: mfaCookiePair,
        },
        body: JSON.stringify({ code: "000000" }),
      })
    );
    assert.equal(badCodeRes.status, 401);

    // Valid 6-digit code issues full session cookie.
    const step2Res = await verify2faRoute.POST(
      new Request("http://localhost:3002/api/auth/2fa/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3002",
          Cookie: mfaCookiePair,
        },
        body: JSON.stringify({ code: TEST_TOTP_CODE }),
      })
    );
    assert.equal(step2Res.status, 200);
    const setCookies = step2Res.headers.getSetCookie();
    const sessionHeader = setCookies.find((c) => c.startsWith(`${ADMIN_SESSION_COOKIE}=`)) ?? "";
    assert.match(sessionHeader, /HttpOnly/);
    assert.match(sessionHeader, new RegExp(`Max-Age=${ADMIN_REMEMBER_TTL_SECONDS}`));
    const cookiePair = sessionHeader.split(";")[0]!;

    // Replaying the consumed MFA challenge fails with 401.
    const replayMfaRes = await verify2faRoute.POST(
      new Request("http://localhost:3002/api/auth/2fa/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3002",
          Cookie: mfaCookiePair,
        },
        body: JSON.stringify({ code: TEST_TOTP_CODE }),
      })
    );
    assert.equal(replayMfaRes.status, 401);

    // Works before logout.
    const sessRes = await sessionRoute.GET(
      new Request("http://localhost:3002/api/auth/session", { headers: { Cookie: cookiePair } })
    );
    assert.equal(sessRes.status, 200);
    const sessData = (await sessRes.json()) as { user?: { email: string; totpEnabled: boolean } };
    assert.equal(sessData.user?.email, TEST_EMAIL);
    assert.equal(sessData.user?.totpEnabled, true);

    // Logout revokes it persistently.
    const logoutRes = await logoutRoute.POST(
      new Request("http://localhost:3002/api/auth/logout", {
        method: "POST",
        headers: { Cookie: cookiePair, Origin: "http://localhost:3002" },
      })
    );
    assert.equal(logoutRes.status, 200);
    assert.match(logoutRes.headers.getSetCookie().find((c) => c.startsWith(`${ADMIN_SESSION_COOKIE}=`)) ?? "", /Max-Age=0/);

    // Replaying the old cookie MUST return 401 everywhere.
    assert.equal(
      (await sessionRoute.GET(new Request("http://localhost:3002/api/auth/session", { headers: { Cookie: cookiePair } }))).status,
      401
    );
    assert.equal(
      (await mediaRoute.GET(new Request("http://localhost:3002/api/media", { headers: { Cookie: cookiePair } }))).status,
      401
    );
    assert.equal(backend.upstreamCalls.length, 0);
  });

  it("fails closed with 503 when the revocation store is unavailable", async () => {
    const { cookie } = makeSessionCookie();
    backend.setFailRevocation(true);
    assert.equal(
      (await sessionRoute.GET(new Request("http://localhost:3002/api/auth/session", { headers: { Cookie: cookie } }))).status,
      503
    );
    assert.equal(
      (await mediaRoute.GET(new Request("http://localhost:3002/api/media", { headers: { Cookie: cookie } }))).status,
      503
    );
    const logoutRes = await logoutRoute.POST(
      new Request("http://localhost:3002/api/auth/logout", {
        method: "POST",
        headers: { Cookie: cookie, Origin: "http://localhost:3002" },
      })
    );
    assert.equal(logoutRes.status, 503);
    assert.match(logoutRes.headers.get("set-cookie") ?? "", /Max-Age=0/);
  });
});

describe("media and admin proxy routes enforce auth & block internal auth paths", () => {
  const originalFetch = globalThis.fetch;
  const prevAdmin = process.env.ADMIN_API_TOKEN;
  const prevMedia = process.env.MEDIA_ADMIN_TOKEN;
  let backend: ReturnType<typeof createSharedBackendMock>;

  beforeEach(() => {
    process.env.ADMIN_API_TOKEN = TEST_TOKEN;
    delete process.env.MEDIA_ADMIN_TOKEN;
    backend = createSharedBackendMock();
    globalThis.fetch = backend.mockFetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (prevAdmin === undefined) delete process.env.ADMIN_API_TOKEN;
    else process.env.ADMIN_API_TOKEN = prevAdmin;
    if (prevMedia === undefined) delete process.env.MEDIA_ADMIN_TOKEN;
    else process.env.MEDIA_ADMIN_TOKEN = prevMedia;
  });

  it("blocks unauthenticated list, upload, get, preview file, patch, delete, and admin proxy requests", async () => {
    const idCtx = { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }) };
    const slugCtx = { params: Promise.resolve({ slug: ["bootstrap"] }) };

    const responses = await Promise.all([
      mediaRoute.GET(new Request("http://localhost:3002/api/media")),
      mediaRoute.POST(new Request("http://localhost:3002/api/media", { method: "POST" })),
      mediaIdRoute.GET(new Request("http://localhost:3002/api/media/id"), idCtx),
      mediaIdRoute.PATCH(new Request("http://localhost:3002/api/media/id", { method: "PATCH", body: "{}" }), idCtx),
      mediaIdRoute.DELETE(new Request("http://localhost:3002/api/media/id", { method: "DELETE" }), idCtx),
      mediaFileRoute.GET(new Request("http://localhost:3002/api/media/id/file"), idCtx),
      adminProxyRoute.GET(new Request("http://localhost:3002/api/admin/bootstrap"), slugCtx),
      adminProxyRoute.POST(new Request("http://localhost:3002/api/admin/articles", { method: "POST" }), {
        params: Promise.resolve({ slug: ["articles"] }),
      }),
    ]);

    for (const res of responses) {
      assert.equal(res.status, 401);
    }
    assert.equal(backend.upstreamCalls.length, 0);
  });

  it("allows legitimate same-origin cookie and Bearer operations, and blocks /api/admin/auth/*", async () => {
    const idCtx = { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }) };
    const slugCtx = { params: Promise.resolve({ slug: ["bootstrap"] }) };
    const { cookie } = makeSessionCookie();

    assert.equal(
      (await mediaRoute.GET(new Request("http://localhost:3002/api/media", { headers: { Cookie: cookie } }))).status,
      200
    );
    assert.equal(
      (await mediaFileRoute.GET(new Request("http://localhost:3002/api/media/id/file", { headers: { Cookie: cookie } }), idCtx)).status,
      200
    );
    assert.equal(
      (
        await mediaIdRoute.DELETE(
          new Request("http://localhost:3002/api/media/id", {
            method: "DELETE",
            headers: { Cookie: cookie, Origin: "http://localhost:3002" },
          }),
          idCtx
        )
      ).status,
      200
    );
    assert.equal(
      (
        await adminProxyRoute.GET(
          new Request("http://localhost:3002/api/admin/bootstrap", {
            headers: { Authorization: `Bearer ${TEST_TOKEN}` },
          }),
          slugCtx
        )
      ).status,
      200
    );

    const blockedInternal = await adminProxyRoute.POST(
      new Request("http://localhost:3002/api/admin/auth/sessions/revoke", {
        method: "POST",
        headers: { Cookie: cookie, Origin: "http://localhost:3002", "Content-Type": "application/json" },
        body: JSON.stringify({ jti: "0123456789abcdef0123456789abcdef" }),
      }),
      { params: Promise.resolve({ slug: ["auth", "sessions", "revoke"] }) }
    );
    assert.equal(blockedInternal.status, 400);

    assert.equal(backend.upstreamCalls.length, 4);
    for (const call of backend.upstreamCalls) {
      assert.equal(call.auth, `Bearer ${TEST_TOKEN}`);
    }
  });
});

describe("media delete CDN invalidation handling", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("reports failed CloudFront invalidation as error requiring retry", async () => {
    globalThis.fetch = (async () =>
      Response.json({
        deleted: true,
        id: "asset-1",
        s3: "deleted",
        cdn: {
          status: "failed",
          code: "ACCESS_DENIED",
          message: "Not allowed to invalidate the CDN cache.",
          paths: ["/klientyora/media/2026/12/a.avif"],
          callerReference: "ref-1",
        },
        cdnCacheCleared: false,
        retried: false,
        message: "Deleted from storage, but the CDN cache was NOT invalidated.",
      })) as typeof fetch;

    const result = await deleteMediaAsset("asset-1");
    assert.equal(result.cdn.status, "failed");
    assert.equal(result.cdnCacheCleared, false);
    const notice = describeDeleteOutcome(result);
    assert.equal(notice.variant, "error");
    assert.equal(notice.needsRetry, true);
    assert.match(notice.title, /invalidation failed/i);
  });

  it("reports not_configured honestly without claiming cache invalidation", async () => {
    globalThis.fetch = (async () =>
      Response.json({
        deleted: true,
        id: "asset-2",
        s3: "deleted",
        cdn: { status: "not_configured", paths: [] },
        cdnCacheCleared: false,
        retried: false,
        message: "Deleted from storage. No CDN invalidation is configured.",
      })) as typeof fetch;

    const result = await deleteMediaAsset("asset-2");
    assert.equal(result.cdn.status, "not_configured");
    const notice = describeDeleteOutcome(result);
    assert.equal(notice.variant, "info");
    assert.equal(notice.needsRetry, false);
    assert.match(notice.title, /not configured/i);
  });

  it("distinguishes InProgress invalidation from Completed invalidation", async () => {
    globalThis.fetch = (async () =>
      Response.json({
        deleted: true,
        id: "asset-3",
        s3: "deleted",
        cdn: {
          status: "requested",
          invalidationId: "I123",
          invalidationStatus: "InProgress",
          paths: ["/klientyora/media/2026/12/a.avif"],
          callerReference: "ref-3",
        },
        cdnCacheCleared: false,
        retried: false,
        message: "Deleted from storage. CDN cache invalidation is in progress.",
      })) as typeof fetch;

    const inProgress = await deleteMediaAsset("asset-3");
    assert.equal(inProgress.cdnCacheCleared, false);
    const inProgressNotice = describeDeleteOutcome(inProgress);
    assert.equal(inProgressNotice.variant, "info");
    assert.match(inProgressNotice.title, /in progress/i);

    globalThis.fetch = (async () =>
      Response.json({
        deleted: true,
        id: "asset-3",
        s3: "deleted",
        cdn: {
          status: "requested",
          invalidationId: "I123",
          invalidationStatus: "Completed",
          paths: ["/klientyora/media/2026/12/a.avif"],
          callerReference: "ref-3",
        },
        cdnCacheCleared: true,
        retried: false,
        message: "Deleted and invalidated.",
      })) as typeof fetch;

    const completed = await deleteMediaAsset("asset-3");
    assert.equal(completed.cdnCacheCleared, true);
    const completedNotice = describeDeleteOutcome(completed);
    assert.equal(completedNotice.variant, "success");
    assert.equal(completedNotice.needsRetry, false);
  });

  it("treats missing or 204 body as unknown instead of assuming invalidation succeeded", async () => {
    globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;
    const result = await deleteMediaAsset("asset-4");
    assert.equal(result.cdn.status, "unknown");
    const notice = describeDeleteOutcome(result);
    assert.equal(notice.variant, "info");
    assert.match(notice.title, /unknown/i);
  });
});
