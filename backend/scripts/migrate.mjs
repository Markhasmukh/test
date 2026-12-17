import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const environment = process.env.DB_ENVIRONMENT;
const connectionString = process.env.DATABASE_MIGRATION_URL;

if (!environment || !["local", "test", "staging", "production"].includes(environment)) {
  throw new Error("Set DB_ENVIRONMENT to local, test, staging, or production before migrating.");
}
// Production is allowed, but only on purpose: it needs an explicit opt-in so
// a copied .env can't migrate the live database by accident, and TLS.
if (environment === "production") {
  if (process.env.ALLOW_PRODUCTION_MIGRATIONS !== "yes") {
    throw new Error("Refusing to migrate production. Set ALLOW_PRODUCTION_MIGRATIONS=yes for this one run (take a backup first).");
  }
  if (process.env.DB_SSL_MODE !== "require") {
    throw new Error("DB_SSL_MODE=require is required for production migrations.");
  }
}
if (!connectionString) throw new Error("Set DATABASE_MIGRATION_URL to the database you intend to migrate.");
console.log(`Migrating DB_ENVIRONMENT=${environment}…`);

const client = new Client({ connectionString, application_name: "klientyora-migrations", ssl: process.env.DB_SSL_MODE === "require" ? { rejectUnauthorized: true } : undefined });
const migrationsDir = resolve(root, "migrations");
const files = (await readdir(migrationsDir)).filter((name) => /^\d+_[a-z0-9_]+\.sql$/.test(name)).sort();

try {
  await client.connect();
  // The schema needs PostgreSQL 13+ (built-in gen_random_uuid()). Stop with
  // a clear message instead of failing halfway through a migration.
  const { rows: [server] } = await client.query("SELECT current_setting('server_version_num')::int AS num, current_setting('server_version') AS version");
  if (server.num < 130000) {
    throw new Error(`PostgreSQL 13 or newer is required; this server is ${server.version}.`);
  }
  await client.query("SELECT pg_advisory_lock($1)", [724196180]);
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version text PRIMARY KEY,
    checksum text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);

  const applied = await client.query("SELECT version, checksum FROM schema_migrations");
  const known = new Map(applied.rows.map((row) => [row.version, row.checksum]));
  for (const version of known.keys()) {
    if (!files.includes(version)) throw new Error(`Applied migration ${version} is missing from the migration directory.`);
  }

  for (const file of files) {
    const sql = await readFile(resolve(migrationsDir, file), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    if (known.has(file)) {
      if (known.get(file) !== checksum) throw new Error(`Checksum mismatch for applied migration ${file}.`);
      continue;
    }
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations(version, checksum) VALUES ($1, $2)", [file, checksum]);
      await client.query("COMMIT");
      console.log(`Applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  console.log(`Migrations complete (${files.length} file(s)).`);
} finally {
  try { await client.query("SELECT pg_advisory_unlock($1)", [724196180]); } catch {}
  await client.end();
}
