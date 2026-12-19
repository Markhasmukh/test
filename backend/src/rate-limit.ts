import "server-only";
import { createHash } from "node:crypto";
import { getPool } from "./db.ts";

/*
 * Fixed-window rate limiting shared by every backend instance.
 *
 * Counters live in the `rate_limits` table (migration 007), so the limit
 * holds across several servers and survives restarts. If the database isn't
 * configured or is unreachable, it falls back to an in-memory counter for
 * this process, so a database problem never blocks the endpoint itself.
 *
 * Client IPs are never stored: the key is a SHA-256 hash.
 */

export interface RateLimitOptions {
  /** Separates limits per feature, e.g. "newsletter". */
  bucket: string;
  /** Max allowed requests per window. */
  limit: number;
  windowMs: number;
}

function hashKey(bucket: string, ip: string): string {
  return createHash("sha256").update(`${bucket}:${ip}`).digest("hex");
}

/* ---------- in-memory fallback (per process) ---------- */

const MAX_MEMORY_ENTRIES = 1000;
const memory = new Map<string, { count: number; resetAt: number }>();

function memoryHit(key: string, windowMs: number): number {
  const now = Date.now();
  if (!memory.has(key) && memory.size >= MAX_MEMORY_ENTRIES) {
    for (const [k, entry] of memory) if (entry.resetAt <= now) memory.delete(k);
    while (memory.size >= MAX_MEMORY_ENTRIES) {
      const oldest = memory.keys().next().value;
      if (oldest === undefined) break;
      memory.delete(oldest);
    }
  }
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.delete(key);
    memory.set(key, { count: 1, resetAt: now + windowMs });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

/* ---------- shared database counter ---------- */

let lastDbWarning = 0;

async function databaseHit(key: string, windowMs: number): Promise<number> {
  // One atomic statement: start a new window if the old one expired,
  // otherwise add one to the count. Safe under concurrent requests.
  const { rows } = await getPool().query<{ count: number }>(
    `INSERT INTO rate_limits (key, window_start, count) VALUES ($1, now(), 1)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start <= now() - make_interval(secs => $2::double precision)
                    THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start <= now() - make_interval(secs => $2::double precision)
                    THEN now() ELSE rate_limits.window_start END
     RETURNING count`,
    [key, windowMs / 1000]
  );

  // Now and then, clear out old counters so the table stays small.
  if (Math.random() < 0.01) {
    getPool()
      .query("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'")
      .catch((error) => console.error("[rate-limit] cleanup failed:", error));
  }
  return rows[0]!.count;
}

/**
 * Records one request from `ip` and says whether it is over the limit.
 * Requests without a known IP are never limited (they would all share one
 * counter and block each other).
 */
export async function isRateLimited(ip: string | null, options: RateLimitOptions): Promise<boolean> {
  if (!ip) return false;
  const key = hashKey(options.bucket, ip);

  let count: number;
  if (process.env.DATABASE_URL) {
    try {
      count = await databaseHit(key, options.windowMs);
    } catch (error) {
      // Don't flood the logs: warn at most once a minute.
      if (Date.now() - lastDbWarning > 60_000) {
        lastDbWarning = Date.now();
        console.error("[rate-limit] database unavailable, using in-memory limit for now:", error);
      }
      count = memoryHit(key, options.windowMs);
    }
  } else {
    count = memoryHit(key, options.windowMs);
  }
  return count > options.limit;
}
