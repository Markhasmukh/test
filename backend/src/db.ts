import "server-only";
import { Pool } from "pg";
import { readDbEnv } from "./env.ts";

const globalForPg = globalThis as typeof globalThis & { klientyoraPool?: Pool };

/**
 * One shared connection pool per server process.
 *
 * It is stored on globalThis in every environment: in development so hot
 * reloads reuse it, and in production so each query doesn't open a brand-new
 * pool (which would quickly exhaust the database's connection limit).
 */
export function getPool(): Pool {
  if (globalForPg.klientyoraPool) return globalForPg.klientyoraPool;
  const dbEnv = readDbEnv();
  const pool = new Pool({
    connectionString: dbEnv.DATABASE_URL,
    max: dbEnv.DB_POOL_MAX,
    idleTimeoutMillis: dbEnv.DB_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: dbEnv.DB_CONNECTION_TIMEOUT_MS,
    query_timeout: dbEnv.DB_QUERY_TIMEOUT_MS,
    application_name: "klientyora-web",
    ssl: dbEnv.DB_SSL_MODE === "require" ? { rejectUnauthorized: true } : undefined,
  });

  // An idle client can fail at any time (database restart, network drop).
  // pg emits that as an 'error' event on the pool; without a listener Node
  // treats it as unhandled and the whole server process crashes. The broken
  // client is already removed from the pool, so logging is enough: the next
  // query simply opens a fresh connection.
  pool.on("error", (error) => {
    console.error("[db] idle client error (connection dropped, will reconnect):", error.message);
  });

  globalForPg.klientyoraPool = pool;
  return pool;
}

/** Cheap connectivity check for the readiness endpoint. */
export async function pingDatabase(): Promise<void> {
  await getPool().query("SELECT 1");
}
