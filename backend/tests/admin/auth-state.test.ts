import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  handleAdminLoginRateLimit,
  isAdminSessionRevoked,
  LOGIN_RATE_LIMIT_MAX_FAILURES,
  MAX_MEMORY_ENTRIES,
  resetAuthStateMemoryForTests,
  revokeAdminSession,
  type AuthStateDb,
} from "../../src/admin/auth-state.ts";

function createFakeRateLimitDb(): { db: AuthStateDb; rows: Map<string, { windowStartMs: number; count: number }> } {
  const rows = new Map<string, { windowStartMs: number; count: number }>();
  const db: AuthStateDb = {
    async query(text: string, values: unknown[] = []) {
      const normalized = text.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("INSERT INTO rate_limits (key, window_start, count) VALUES ($1, now(), 0)")) {
        const key = String(values[0]);
        rows.set(key, { windowStartMs: Date.now(), count: 0 });
        return { rows: [] };
      }
      if (normalized.startsWith("SELECT 1 AS count FROM rate_limits")) {
        const key = String(values[0]);
        const retentionSec = Number(values[1]);
        const entry = rows.get(key);
        if (entry && entry.windowStartMs > Date.now() - retentionSec * 1000) {
          return { rows: [{ count: 1 }] };
        }
        return { rows: [] };
      }
      if (normalized.startsWith("DELETE FROM rate_limits WHERE key = $1")) {
        rows.delete(String(values[0]));
        return { rows: [] };
      }
      if (normalized.startsWith("DELETE FROM rate_limits WHERE window_start <")) {
        const cutoff = Date.now() - 24 * 60 * 60 * 1000;
        for (const [k, v] of rows) {
          if (v.windowStartMs < cutoff) rows.delete(k);
        }
        return { rows: [] };
      }
      if (normalized.startsWith("SELECT count FROM rate_limits")) {
        const key = String(values[0]);
        const windowSec = Number(values[1]);
        const entry = rows.get(key);
        if (entry && entry.windowStartMs > Date.now() - windowSec * 1000) {
          return { rows: [{ count: entry.count }] };
        }
        return { rows: [] };
      }
      if (normalized.startsWith("INSERT INTO rate_limits (key, window_start, count) VALUES ($1, now(), 1)")) {
        const key = String(values[0]);
        const windowSec = Number(values[1]);
        const existing = rows.get(key);
        if (!existing || existing.windowStartMs <= Date.now() - windowSec * 1000) {
          rows.set(key, { windowStartMs: Date.now(), count: 1 });
          return { rows: [{ count: 1 }] };
        }
        existing.count += 1;
        return { rows: [{ count: existing.count }] };
      }
      throw new Error(`Unexpected SQL in fake DB: ${normalized}`);
    },
  };
  return { db, rows };
}

describe("admin auth-state (PostgreSQL rate_limits backed)", () => {
  beforeEach(() => {
    resetAuthStateMemoryForTests();
  });

  it("revokes session JTIs persistently, hashes keys, and never stores raw JTIs", async () => {
    const { db, rows } = createFakeRateLimitDb();
    const jti = "0123456789abcdef0123456789abcdef";

    assert.equal(await isAdminSessionRevoked(jti, { db }), false);
    await revokeAdminSession(jti, { db });
    assert.equal(await isAdminSessionRevoked(jti, { db }), true);

    for (const storedKey of rows.keys()) {
      assert.equal(storedKey.includes(jti), false, "raw jti must not be stored");
      assert.match(storedKey, /^[0-9a-f]{64}$/);
    }
  });

  it("shares login rate-limit counts across multiple app instances and clears on success", async () => {
    const { db, rows } = createFakeRateLimitDb();
    const ip = "203.0.113.42";

    // Simulate failures split across instance A and instance B sharing the same DB.
    for (let i = 0; i < 6; i++) {
      await handleAdminLoginRateLimit("fail", ip, { db });
    }
    for (let i = 0; i < 4; i++) {
      await handleAdminLoginRateLimit("fail", ip, { db });
    }
    const check = await handleAdminLoginRateLimit("check", ip, { db });
    assert.equal(check.count, LOGIN_RATE_LIMIT_MAX_FAILURES);
    assert.equal(check.limited, true);

    for (const storedKey of rows.keys()) {
      assert.equal(storedKey.includes(ip), false, "raw IP must not be stored");
      assert.match(storedKey, /^[0-9a-f]{64}$/);
    }

    await handleAdminLoginRateLimit("clear", ip, { db });
    const afterClear = await handleAdminLoginRateLimit("check", ip, { db });
    assert.equal(afterClear.limited, false);
    assert.equal(afterClear.count, 0);
  });

  it("keeps fallback in-memory storage strictly bounded even under unexpired IP floods", async () => {
    const prevDbUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const now = Date.now();
      for (let i = 0; i < MAX_MEMORY_ENTRIES + 500; i++) {
        await handleAdminLoginRateLimit("fail", `198.51.100.${i}`, { nowMs: now });
      }
      // Oldest key should have been evicted; most recent key should still be tracked.
      const oldest = await handleAdminLoginRateLimit("check", "198.51.100.0", { nowMs: now });
      const newest = await handleAdminLoginRateLimit("check", `198.51.100.${MAX_MEMORY_ENTRIES + 499}`, {
        nowMs: now,
      });
      assert.equal(oldest.count, 0);
      assert.equal(newest.count, 1);
    } finally {
      if (prevDbUrl !== undefined) process.env.DATABASE_URL = prevDbUrl;
    }
  });
});
