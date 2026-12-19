import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, beforeEach, describe, it } from "node:test";
import type pg from "pg";
import { PgDeletionJobRepository } from "../../src/storage/deletion/job-repository.ts";
import { insertAsset, newPool, resetSchema, testDatabaseUrl } from "./test-db.ts";

/*
 * Runs scripts/media-maintenance.mjs as a real child process against the
 * throwaway database and a local fake S3 (HTTP server answering DELETE 204).
 * The child gets an explicit, minimal environment: .env.local is NOT loaded,
 * and AWS credentials are dummy test values for the local fake only.
 */

const skip = testDatabaseUrl() ? false : "STAGE6_TEST_DATABASE_URL not set";
const script = resolve(dirname(fileURLToPath(import.meta.url)), "../../scripts/media-maintenance.mjs");

let pool: pg.Pool;
let repo: PgDeletionJobRepository;
let server: Server;
let s3Deletes: string[] = [];
let endpoint = "";

function baseEnv(extra: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    MEDIA_MAINTENANCE_DATABASE_URL: testDatabaseUrl()!,
    MEDIA_WORKER_ID: "script-test",
    AWS_REGION: "ap-south-1",
    AWS_S3_BUCKET: "klientyora-script-test",
    AWS_S3_PREFIX: "klientyora/",
    AWS_S3_USE_SSL: "false",
    AWS_S3_ENDPOINT: endpoint,
    AWS_S3_FORCE_PATH_STYLE: "true",
    AWS_ACCESS_KEY_ID: "local-fake-s3",
    AWS_SECRET_ACCESS_KEY: "local-fake-s3",
    ...extra,
  };
  for (const k of Object.keys(env)) if (env[k] === undefined) delete env[k];
  return env;
}

function runScript(args: string[], env: NodeJS.ProcessEnv): Promise<{ code: number | null; lines: Record<string, unknown>[]; raw: string }> {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, ["--conditions=react-server", script, ...args], { env });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => {
      const lines = out.split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Record<string, unknown>);
      resolveRun({ code, lines, raw: out });
    });
  });
}

async function newJobs(n: number, distributionId: string | null = null): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = await insertAsset(pool, "ready");
    const r = await repo.requestDeletion(a.id, {
      distributionId,
      pathsFor: (keys) => keys.filter(Boolean).map((k) => `/${k}`),
      callerReference: `klientyora-media-${randomUUID()}`,
      maxAttempts: 10,
      worker: "api",
    });
    if (r.kind === "created") ids.push(r.job.id);
  }
  return ids;
}

const snapshot = async () => ({
  jobs: (await pool.query(`SELECT * FROM media_deletion_jobs ORDER BY id`)).rows,
  events: (await pool.query(`SELECT count(*)::int n FROM media_deletion_job_events`)).rows[0].n,
  assets: (await pool.query(`SELECT id, status FROM media_assets ORDER BY id`)).rows,
});

describe("media-maintenance.mjs", { skip }, () => {
  before(async () => {
    pool = newPool(5);
    repo = new PgDeletionJobRepository(() => pool);
    server = createServer((req, res) => {
      if (req.method === "DELETE") s3Deletes.push(decodeURIComponent(req.url ?? ""));
      res.statusCode = req.method === "DELETE" ? 204 : 400;
      res.end();
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(async () => {
    await pool?.end();
    await new Promise<void>((r) => server?.close(() => r()));
  });
  beforeEach(async () => {
    s3Deletes = [];
    await resetSchema(pool);
  });

  it("refuses without MEDIA_MAINTENANCE_DATABASE_URL (never falls back to DATABASE_URL)", async () => {
    const r = await runScript(["status"], baseEnv({ MEDIA_MAINTENANCE_DATABASE_URL: undefined, DATABASE_URL: testDatabaseUrl()! }));
    assert.equal(r.code, 2);
    assert.ok(r.lines.some((l) => l.event === "usage_error"));
  });

  it("refuses when migration 011 is not applied", async () => {
    await resetSchema(pool, { with011: false });
    const r = await runScript(["status"], baseEnv());
    assert.equal(r.code, 2);
    assert.ok(r.lines.some((l) => l.event === "migration_missing"));
  });

  it("rejects bad options (bounded values only)", async () => {
    assert.equal((await runScript(["run", "--batch", "500"], baseEnv())).code, 2);
    assert.equal((await runScript(["run", "--max-runtime", "999999"], baseEnv())).code, 2);
    assert.equal((await runScript(["explode"], baseEnv())).code, 2);
    assert.equal((await runScript(["retry", "--job", "not-a-uuid"], baseEnv())).code, 2);
  });

  it("--dry-run makes no database writes and no S3/CloudFront calls (works even with no S3 config)", async () => {
    await newJobs(4);
    const before = await snapshot();
    const r = await runScript(["run", "--dry-run"], baseEnv({ AWS_S3_BUCKET: undefined, AWS_S3_ENDPOINT: undefined }));
    assert.equal(r.code, 0, r.raw);
    assert.equal(r.lines.filter((l) => l.event === "would_process").length, 4);
    assert.ok(r.lines.every((l) => typeof l.ts === "string" && typeof l.event === "string"), "every line is structured JSON");
    assert.deepEqual(await snapshot(), before);
    assert.equal(s3Deletes.length, 0);
  });

  it("run is bounded by --batch x --max-batches and processes jobs through the real worker", async () => {
    await newJobs(12);
    const r = await runScript(["run", "--batch", "5", "--max-batches", "2"], baseEnv());
    assert.equal(r.code, 0, r.raw);
    const summary = r.lines.find((l) => l.event === "run_summary")!;
    assert.equal(summary.claimed, 10);
    assert.equal(summary.completed, 10);
    const states = (await pool.query(`SELECT state, count(*)::int n FROM media_deletion_jobs GROUP BY 1 ORDER BY 1`)).rows;
    assert.deepEqual(states, [{ state: "completed", n: 10 }, { state: "pending_s3", n: 2 }]);
    assert.equal(s3Deletes.length, 20, "original + thumbnail for 10 jobs");
    assert.equal((await pool.query(`SELECT count(*)::int n FROM media_assets WHERE status = 'deleted'`)).rows[0].n, 10);
  });

  it("status, inspect, and manual retry (with --dry-run preview) work on a failed job", async () => {
    const [jobId] = await newJobs(1);
    await pool.query(
      `UPDATE media_deletion_jobs SET state = 'failed', failed_phase = 'pending_s3', attempts = 10,
              last_error_code = 'S3_ACCESS_DENIED', last_error_class = 'retryable' WHERE id = $1`, [jobId]);
    const status = await runScript(["status"], baseEnv());
    assert.equal(status.code, 0);
    assert.ok(status.lines.some((l) => l.event === "failed_job" && l.job_id === jobId && l.last_error_code === "S3_ACCESS_DENIED"));

    const preview = await runScript(["retry", "--job", jobId!, "--operator", "ops", "--dry-run"], baseEnv());
    assert.equal(preview.code, 0);
    assert.equal((await repo.getJob(jobId!))!.state, "failed", "dry-run changed nothing");

    const retried = await runScript(["retry", "--job", jobId!, "--operator", "ops"], baseEnv());
    assert.equal(retried.code, 0, retried.raw);
    const j = (await repo.getJob(jobId!))!;
    assert.equal(j.state, "pending_s3");
    assert.equal(j.attempts, 0);
    assert.equal(j.manualRetries, 1);

    const inspect = await runScript(["inspect", "--job", jobId!], baseEnv());
    assert.ok(inspect.lines.some((l) => l.event === "job_event" && l.by === "operator:ops"));
  });

  it("reconcile-legacy --dry-run lists pre-011 deleted assets without writing", async () => {
    await insertAsset(pool, "deleted");
    await insertAsset(pool, "deleted");
    const before = await snapshot();
    const r = await runScript(["reconcile-legacy", "--dry-run"], baseEnv());
    assert.equal(r.code, 0, r.raw);
    assert.equal(r.lines.filter((l) => l.event === "would_create_legacy_job").length, 2);
    assert.deepEqual(await snapshot(), before);
  });
});
