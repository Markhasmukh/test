import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { jsonError } from "../http.ts";

/*
 * Shared admin authentication guard. Uses ADMIN_API_TOKEN when set, otherwise
 * reuses MEDIA_ADMIN_TOKEN so single-secret deployments work out of the box.
 * Fails closed (503) if unset or shorter than 32 chars, and returns 401 on
 * missing/invalid Bearer credentials using timing-safe SHA-256 comparison.
 */

const MIN_TOKEN_LENGTH = 32;

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function getConfiguredAdminToken(): string {
  return (process.env.ADMIN_API_TOKEN || process.env.MEDIA_ADMIN_TOKEN || "").trim();
}

export function requireAdmin(request: Request): Response | null {
  const expected = getConfiguredAdminToken();
  if (expected.length < MIN_TOKEN_LENGTH) {
    console.warn(
      `[admin] ADMIN_API_TOKEN / MEDIA_ADMIN_TOKEN is not set (min ${MIN_TOKEN_LENGTH} chars); admin endpoints are disabled.`
    );
    return jsonError(503, "NOT_CONFIGURED", "Admin API is not configured.", {
      "Cache-Control": "no-store",
    });
  }
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match || !timingSafeEqual(digest(match[1]!.trim()), digest(expected))) {
    return jsonError(401, "UNAUTHORIZED", "Authentication required.", {
      "Cache-Control": "no-store",
      "WWW-Authenticate": "Bearer",
    });
  }
  return null;
}
