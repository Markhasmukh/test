import "server-only";
import { createHash } from "node:crypto";
import { getPool } from "../db.ts";

/*
 * Shared PostgreSQL-backed admin authentication state reusing the existing
 * `rate_limits` table (migration 007) so NO schema migration is required:
 *
 * - Revoked session JTIs: key = sha256("admin-session-revoked:" + jti),
 *   count = 0, window_start = now(). The 1-day retention window exceeds the
 *   maximum 12-hour admin session TTL, so revoked sessions cannot be replayed
 *   before their signature expires.
 * - Login failure counters: key = sha256("admin-login:" + clientKey),
 *   count = consecutive failures in the 15-minute window.
 *
 * Raw IPs and session tokens are never stored.
 */

export const JTI_PATTERN = /^[0-9a-f]{32}$/;
export const LOGIN_RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
export const LOGIN_RATE_LIMIT_MAX_FAILURES = 10;
export const REVOCATION_RETENTION_SECONDS = 24 * 60 * 60; // 24h (> 12h session TTL)
export const MAX_MEMORY_ENTRIES = 1000;

export interface RateLimitQueryResult {
  rows: Array<{ count?: number; window_start?: Date | string }>;
}

export interface AuthStateDb {
  query(text: string, values?: unknown[]): Promise<RateLimitQueryResult>;
}

function hashRevokedKey(jti: string): string {
  return createHash("sha256").update(`admin-session-revoked:${jti}`).digest("hex");
}

function hashLoginKey(clientKey: string): string {
  return createHash("sha256").update(`admin-login:${clientKey}`).digest("hex");
}

function sanitizeClientKey(raw: string): string {
  const cleaned = raw.trim().slice(0, 64);
  if (!cleaned || /[\u0000-\u001f\u007f]/.test(cleaned)) return "direct";
  return cleaned;
}

function setBounded<K, V>(map: Map<K, V>, key: K, value: V, isExpired: (v: V) => boolean): void {
  if (!map.has(key) && map.size >= MAX_MEMORY_ENTRIES) {
    for (const [k, v] of map) {
      if (isExpired(v)) map.delete(k);
    }
    while (map.size >= MAX_MEMORY_ENTRIES) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  }
  map.delete(key);
  map.set(key, value);
}

const memFailures = new Map<string, { count: number; resetAt: number }>();

function memCheckFailure(key: string, nowMs: number): { limited: boolean; count: number } {
  const entry = memFailures.get(key);
  if (!entry || entry.resetAt <= nowMs) {
    if (entry) memFailures.delete(key);
    return { limited: false, count: 0 };
  }
  return { limited: entry.count >= LOGIN_RATE_LIMIT_MAX_FAILURES, count: entry.count };
}

function memRecordFailure(key: string, nowMs: number): { limited: boolean; count: number } {
  const entry = memFailures.get(key);
  if (!entry || entry.resetAt <= nowMs) {
    const next = { count: 1, resetAt: nowMs + LOGIN_RATE_LIMIT_WINDOW_SECONDS * 1000 };
    setBounded(memFailures, key, next, (v) => v.resetAt <= nowMs);
    return { limited: next.count >= LOGIN_RATE_LIMIT_MAX_FAILURES, count: next.count };
  }
  entry.count += 1;
  return { limited: entry.count >= LOGIN_RATE_LIMIT_MAX_FAILURES, count: entry.count };
}

function getDb(db?: AuthStateDb): AuthStateDb | null {
  if (db) return db;
  if (process.env.DATABASE_URL) return getPool();
  return null;
}

export async function revokeAdminSession(
  jti: string,
  options: { db?: AuthStateDb } = {}
): Promise<void> {
  const db = getDb(options.db);
  if (!db) {
    throw new Error("Database is required for persistent session revocation.");
  }
  const key = hashRevokedKey(jti);
  await db.query(
    `INSERT INTO rate_limits (key, window_start, count)
     VALUES ($1, now(), 0)
     ON CONFLICT (key) DO UPDATE SET window_start = now(), count = 0`,
    [key]
  );
  if (Math.random() < 0.02) {
    db.query("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'").catch(
      (err) => console.error("[admin-auth] rate_limits cleanup failed:", err)
    );
  }
}

export async function isAdminSessionRevoked(
  jti: string,
  options: { db?: AuthStateDb } = {}
): Promise<boolean> {
  const db = getDb(options.db);
  if (!db) {
    throw new Error("Database is required for persistent session revocation.");
  }
  const key = hashRevokedKey(jti);
  const { rows } = await db.query(
    `SELECT 1 AS count FROM rate_limits
     WHERE key = $1 AND window_start > now() - make_interval(secs => $2::double precision)
     LIMIT 1`,
    [key, REVOCATION_RETENTION_SECONDS]
  );
  return rows.length > 0;
}

export async function handleAdminLoginRateLimit(
  action: "check" | "fail" | "clear",
  rawClientKey: string,
  options: { db?: AuthStateDb; nowMs?: number } = {}
): Promise<{ limited: boolean; count: number; maxFailures: number; windowSeconds: number }> {
  const clientKey = sanitizeClientKey(rawClientKey);
  const key = hashLoginKey(clientKey);
  const nowMs = options.nowMs ?? Date.now();
  const db = getDb(options.db);

  if (db) {
    try {
      if (action === "clear") {
        await db.query("DELETE FROM rate_limits WHERE key = $1", [key]);
        return {
          limited: false,
          count: 0,
          maxFailures: LOGIN_RATE_LIMIT_MAX_FAILURES,
          windowSeconds: LOGIN_RATE_LIMIT_WINDOW_SECONDS,
        };
      }
      if (action === "check") {
        const { rows } = await db.query(
          `SELECT count FROM rate_limits
           WHERE key = $1 AND window_start > now() - make_interval(secs => $2::double precision)
           LIMIT 1`,
          [key, LOGIN_RATE_LIMIT_WINDOW_SECONDS]
        );
        const count = Number(rows[0]?.count ?? 0);
        return {
          limited: count >= LOGIN_RATE_LIMIT_MAX_FAILURES,
          count,
          maxFailures: LOGIN_RATE_LIMIT_MAX_FAILURES,
          windowSeconds: LOGIN_RATE_LIMIT_WINDOW_SECONDS,
        };
      }
      const { rows } = await db.query(
        `INSERT INTO rate_limits (key, window_start, count) VALUES ($1, now(), 1)
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN rate_limits.window_start <= now() - make_interval(secs => $2::double precision)
                        THEN 1 ELSE rate_limits.count + 1 END,
           window_start = CASE WHEN rate_limits.window_start <= now() - make_interval(secs => $2::double precision)
                        THEN now() ELSE rate_limits.window_start END
         RETURNING count`,
        [key, LOGIN_RATE_LIMIT_WINDOW_SECONDS]
      );
      if (Math.random() < 0.02) {
        db.query("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'").catch(
          (err) => console.error("[admin-auth] rate_limits cleanup failed:", err)
        );
      }
      const count = Number(rows[0]?.count ?? 1);
      return {
        limited: count >= LOGIN_RATE_LIMIT_MAX_FAILURES,
        count,
        maxFailures: LOGIN_RATE_LIMIT_MAX_FAILURES,
        windowSeconds: LOGIN_RATE_LIMIT_WINDOW_SECONDS,
      };
    } catch (error) {
      console.error("[admin-auth] rate_limits database unavailable, falling back to bounded memory:", error);
    }
  }

  if (action === "clear") {
    memFailures.delete(key);
    return {
      limited: false,
      count: 0,
      maxFailures: LOGIN_RATE_LIMIT_MAX_FAILURES,
      windowSeconds: LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    };
  }
  const result = action === "check" ? memCheckFailure(key, nowMs) : memRecordFailure(key, nowMs);
  return {
    ...result,
    maxFailures: LOGIN_RATE_LIMIT_MAX_FAILURES,
    windowSeconds: LOGIN_RATE_LIMIT_WINDOW_SECONDS,
  };
}

export function resetAuthStateMemoryForTests(): void {
  memFailures.clear();
}
