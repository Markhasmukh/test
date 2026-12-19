import { readdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

/*
 * Throwaway-database helper for Stage 6 tests.
 * SAFETY: refuses anything that is not a loopback database with "test" in
 * its name, so these tests can never touch production.
 */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export function testDatabaseUrl(): string | null {
  const url = process.env.STAGE6_TEST_DATABASE_URL;
  if (!url) return null;
  const u = new URL(url);
  if (!["127.0.0.1", "localhost", "::1"].includes(u.hostname) || !u.pathname.toLowerCase().includes("test")) {
    throw new Error("STAGE6_TEST_DATABASE_URL must be a loopback database with 'test' in its name.");
  }
  return url;
}

export function newPool(max = 10): pg.Pool {
  const url = testDatabaseUrl();
  if (!url) throw new Error("STAGE6_TEST_DATABASE_URL is not set");
  return new pg.Pool({ connectionString: url, max });
}

export const MIGRATION_011 = resolve(root, "migrations/011_media_deletion_jobs.sql");

/** Every migration before 011, in order (011 is applied separately so tests can seed data first). */
async function migrationFiles(): Promise<string[]> {
  const dir = resolve(root, "migrations");
  const files = (await readdir(dir)).filter((n) => /^\d+_[a-z0-9_]+\.sql$/.test(n) && n < "011_").sort();
  return files.map((f) => resolve(dir, f));
}
export const DOWN_011 = resolve(root, "docs/011_media_deletion_jobs.down.sql");

/** Same as migrate.mjs: one transaction per file, recorded in schema_migrations. */
async function applyFile(client: pg.PoolClient | pg.Client, file: string): Promise<void> {
  const sql = await readFile(file, "utf8");
  const version = file.split(/[\\/]/).pop()!;
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
  await client.query("BEGIN");
  try {
    await client.query(sql);
    await client.query("INSERT INTO schema_migrations(version, checksum) VALUES ($1, 'test')", [version]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

/** Fresh schema with 001-010 applied (and 011 unless `with011` is false). */
export async function resetSchema(pool: pg.Pool, options: { with011?: boolean; seed?: (c: pg.PoolClient) => Promise<void> } = {}): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    for (const file of await migrationFiles()) await applyFile(client, file);
    if (options.seed) await options.seed(client);
    if (options.with011 !== false) await applyFile(client, MIGRATION_011);
  } finally {
    client.release();
  }
}

export async function apply011(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await applyFile(client, MIGRATION_011);
  } finally {
    client.release();
  }
}

/** The down script has its own BEGIN/COMMIT. */
export async function applyDown011(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(await readFile(DOWN_011, "utf8"));
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

let n = 0;
/** Inserts a media asset in the given status with valid companion columns. */
export async function insertAsset(
  db: pg.Pool | pg.PoolClient,
  status: "pending" | "ready" | "failed" | "deleted" = "ready",
  withThumb = true
): Promise<{ id: string; objectKey: string; thumbnailKey: string | null }> {
  n += 1;
  const uuid = crypto.randomUUID();
  const objectKey = `klientyora/media/2026/12/${uuid}.avif`;
  const thumbnailKey = withThumb ? `klientyora/media/2026/12/${uuid}-thumb.avif` : null;
  const { rows } = await db.query(
    `INSERT INTO media_assets (object_key, thumbnail_key, content_type, byte_size, status, uploaded_at, deleted_at, original_filename)
     VALUES ($1, $2, 'image/avif', 1000, $3,
             CASE WHEN $3 = 'ready' THEN now() END,
             CASE WHEN $3 = 'deleted' THEN now() END, $4)
     RETURNING id`,
    [objectKey, thumbnailKey, status, `test-${n}.png`]
  );
  return { id: rows[0].id, objectKey, thumbnailKey };
}
