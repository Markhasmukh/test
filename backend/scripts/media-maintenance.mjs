// Media deletion maintenance worker (Stage 6, needs migration 011).
//
//   node --conditions=react-server scripts/media-maintenance.mjs <command> [options]
//
// Commands
//   run                 process due deletion jobs (bounded)
//   status              job counts per state, oldest due job, failed jobs
//   inspect --job ID    one job and its full event history
//   retry --job ID --operator NAME            manual retry of a FAILED job
//   cancel --job ID --operator NAME --reason TEXT   cancel a FAILED job
//   reconcile-legacy [--since ISO] [--limit N]  create jobs for assets deleted before 011
//
// Options
//   --dry-run           read-only: no DB writes (READ ONLY transaction), no AWS calls
//   --batch N           jobs per batch (1-100, default MEDIA_WORKER_BATCH_SIZE or 10)
//   --max-batches N     batches per run (1-50, default 5)
//   --max-runtime S     seconds per run (10-3600, default 300)
//
// Safety
// - Connects ONLY to MEDIA_MAINTENANCE_DATABASE_URL (never falls back to
//   DATABASE_URL), so pointing it at production is always a deliberate act.
// - Refuses to run if migration 011 is not applied.
// - Bounded: no unbounded loops. SIGINT/SIGTERM: stop claiming, finish the
//   current step, release unstarted leases, exit 130.
// - Logs one JSON object per line; never logs credentials or signed URLs.
// Exit codes: 0 ok, 1 some jobs failed/errored, 2 usage/config error, 130 interrupted.

import pg from "pg";
import { createCloudFrontClient, CdnInvalidator, invalidationCallerReference } from "../src/storage/cdn-invalidator.ts";
import { readStorageConfig } from "../src/storage/config.ts";
import { PgDeletionJobRepository } from "../src/storage/deletion/job-repository.ts";
import { readDeletionJobConfig } from "../src/storage/deletion/types.ts";
import { DeletionWorker, jsonLogger as log } from "../src/storage/deletion/worker.ts";
import { S3Storage } from "../src/storage/s3-storage.ts";

const LEGACY_LOCK_KEY = 724196181;

function usage(message) {
  log("error", "usage_error", { message });
  process.exit(2);
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const opts = { command, dryRun: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (["--job", "--operator", "--reason", "--since", "--limit", "--batch", "--max-batches", "--max-runtime"].includes(a)) {
      const v = rest[++i];
      if (v === undefined || v.startsWith("--")) usage(`${a} needs a value`);
      opts[a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
    } else usage(`unknown option ${a}`);
  }
  return opts;
}

function intOpt(value, fallback, min, max, name) {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) usage(`${name} must be an integer between ${min} and ${max}`);
  return n;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const opts = parseArgs(process.argv.slice(2));
const COMMANDS = ["run", "status", "inspect", "retry", "cancel", "reconcile-legacy"];
if (!COMMANDS.includes(opts.command)) usage(`command must be one of: ${COMMANDS.join(", ")}`);

const dbUrl = process.env.MEDIA_MAINTENANCE_DATABASE_URL;
if (!dbUrl) usage("MEDIA_MAINTENANCE_DATABASE_URL is not set (this script never uses DATABASE_URL)");

let jobConfig;
try {
  jobConfig = readDeletionJobConfig();
} catch (error) {
  usage(`invalid job configuration: ${error.message}`);
}

const pool = new pg.Pool({
  connectionString: dbUrl,
  max: 3,
  application_name: "klientyora-media-maintenance",
  connectionTimeoutMillis: 10_000,
  ssl: process.env.DB_SSL_MODE === "require" ? { rejectUnauthorized: true } : undefined,
});
pool.on("error", (error) => log("error", "db_pool_error", { error: error.message }));
const repo = new PgDeletionJobRepository(() => pool);
const base = { worker: jobConfig.workerId, dry_run: opts.dryRun, command: opts.command };

let stopping = false;
let interrupted = false;
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    if (stopping) return;
    stopping = true;
    interrupted = true;
    log("warn", "shutdown_requested", { ...base, signal: sig });
  });
}

/** Runs fn inside a READ ONLY transaction that is always rolled back. */
async function readOnly(fn) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN READ ONLY");
    return await fn(c);
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
  }
}

function describeNext(job) {
  switch (job.state) {
    case "pending_s3":
      return `delete S3 ${[job.s3OriginalDeletedAt ? null : "original", job.thumbnailKey && !job.s3ThumbnailDeletedAt ? "thumbnail" : null].filter(Boolean).join(" + ") || "(already deleted)"}, mark asset deleted`;
    case "pending_invalidation":
      return `commit submitting, then CreateInvalidation ${job.invalidationPaths.length} path(s)`;
    case "submitting":
      return "resend CreateInvalidation with the stored CallerReference (returns the existing invalidation if accepted earlier)";
    case "awaiting_completion":
      return `GetInvalidation ${job.cloudfrontInvalidationId}`;
    default:
      return "nothing";
  }
}

function summarizeJob(job) {
  return {
    job_id: job.id,
    asset_id: job.mediaAssetId,
    state: job.state,
    failed_phase: job.failedPhase,
    attempts: job.attempts,
    max_attempts: job.maxAttempts,
    manual_retries: job.manualRetries,
    next_attempt_at: job.nextAttemptAt?.toISOString?.() ?? null,
    invalidation_id: job.cloudfrontInvalidationId,
    paths: job.invalidationPaths,
    last_error_code: job.lastErrorCode,
    last_error_class: job.lastErrorClass,
    lease_owner: job.leaseOwner,
    lease_expires_at: job.leaseExpiresAt?.toISOString?.() ?? null,
  };
}

async function main() {
  if (!(await repo.isInstalled())) {
    log("error", "migration_missing", { ...base, message: "media_deletion_jobs not found: migration 011 is not applied to this database" });
    return 2;
  }

  switch (opts.command) {
    case "status": {
      const s = await repo.summary();
      log("info", "status", { ...base, by_state: s.byState, due_now: s.dueNow, oldest_due_at: s.oldestDueAt, expired_leases: s.expiredLeases, deleting_assets_without_active_job: s.deletingAssetsWithoutActiveJob });
      for (const job of await repo.failedJobs(20)) log("warn", "failed_job", { ...base, ...summarizeJob(job) });
      return 0;
    }

    case "inspect": {
      if (!opts.job || !UUID.test(opts.job)) usage("inspect needs --job <uuid>");
      const job = await repo.getJob(opts.job);
      if (!job) { log("error", "job_not_found", { ...base, job_id: opts.job }); return 1; }
      log("info", "job", { ...base, ...summarizeJob(job) });
      for (const e of await repo.listEvents(job.id)) {
        log("info", "job_event", { ...base, job_id: job.id, at: e.at, from: e.fromState, to: e.toState, attempt: e.attempt, by: e.worker, error_code: e.errorCode, error_class: e.errorClass, message: e.message });
      }
      return 0;
    }

    case "retry":
    case "cancel": {
      if (!opts.job || !UUID.test(opts.job)) usage(`${opts.command} needs --job <uuid>`);
      if (!opts.operator || !/^[\w .@-]{2,80}$/.test(opts.operator)) usage(`${opts.command} needs --operator <name>`);
      if (opts.command === "cancel" && (!opts.reason || opts.reason.length < 5)) usage("cancel needs --reason <text>");
      const job = await repo.getJob(opts.job);
      if (!job) { log("error", "job_not_found", { ...base, job_id: opts.job }); return 1; }
      if (job.state !== "failed") { log("error", "not_failed", { ...base, ...summarizeJob(job), message: `only failed jobs can be ${opts.command === "retry" ? "retried" : "cancelled"}` }); return 1; }
      if (opts.dryRun) {
        log("info", "would_" + opts.command, { ...base, ...summarizeJob(job), to: opts.command === "retry" ? job.failedPhase : "cancelled" });
        return 0;
      }
      const updated = opts.command === "retry" ? await repo.manualRetry(job.id, opts.operator) : await repo.cancel(job.id, opts.operator, opts.reason);
      log("info", opts.command === "retry" ? "manual_retry" : "cancelled", { ...base, operator: opts.operator, ...summarizeJob(updated ?? job) });
      return updated ? 0 : 1;
    }

    case "reconcile-legacy": {
      const limit = intOpt(opts.limit, 50, 1, 500, "--limit");
      const since = opts.since ? new Date(opts.since) : null;
      if (since && Number.isNaN(since.getTime())) usage("--since must be an ISO date");
      const storageConfig = readStorageConfig();
      const inv = storageConfig.cloudfrontDistributionId
        ? new CdnInvalidator({ distributionId: storageConfig.cloudfrontDistributionId, cdnBaseUrl: storageConfig.cdnBaseUrl, cdnStripPrefix: storageConfig.cdnStripPrefix, prefix: storageConfig.prefix })
        : null;
      if (opts.dryRun) {
        const rows = await readOnly((c) => repo.legacyCandidates(since, limit, c));
        for (const a of rows) log("info", "would_create_legacy_job", { ...base, asset_id: a.id, deleted_at: a.deletedAt, paths: inv ? inv.pathsFor([a.objectKey, a.thumbnailKey]) : [] });
        log("info", "reconcile_summary", { ...base, candidates: rows.length });
        return 0;
      }
      const lockClient = await pool.connect();
      try {
        const got = (await lockClient.query("SELECT pg_try_advisory_lock($1) AS ok", [LEGACY_LOCK_KEY])).rows[0].ok;
        if (!got) { log("warn", "reconcile_locked", { ...base, message: "another reconcile-legacy is running" }); return 1; }
        let created = 0;
        for (const a of await repo.legacyCandidates(since, limit)) {
          if (stopping) break;
          const job = await repo.createLegacyJob(a, {
            distributionId: storageConfig.cloudfrontDistributionId,
            paths: inv ? inv.pathsFor([a.objectKey, a.thumbnailKey]) : [],
            // Stage 5's reference: if its invalidation succeeded, CloudFront returns it instead of creating a new one.
            callerReference: invalidationCallerReference(a.id, a.deletedAt),
            maxAttempts: jobConfig.maxAttempts,
            worker: jobConfig.workerId,
          });
          if (job) { created += 1; log("info", "legacy_job_created", { ...base, ...summarizeJob(job) }); }
        }
        log("info", "reconcile_summary", { ...base, created });
        return 0;
      } finally {
        await lockClient.query("SELECT pg_advisory_unlock($1)", [LEGACY_LOCK_KEY]).catch(() => {});
        lockClient.release();
      }
    }

    case "run": {
      const batch = intOpt(opts.batch, jobConfig.batchSize, 1, 100, "--batch");
      const maxBatches = intOpt(opts.maxBatches, 5, 1, 50, "--max-batches");
      const maxRuntime = intOpt(opts.maxRuntime, 300, 10, 3600, "--max-runtime");
      const deadline = Date.now() + maxRuntime * 1000;

      if (opts.dryRun) {
        const due = await readOnly((c) => repo.listDue(batch * maxBatches, c));
        for (const job of due) log("info", "would_process", { ...base, ...summarizeJob(job), next_step: describeNext(job) });
        log("info", "run_summary", { ...base, due: due.length });
        return 0;
      }

      const storageConfig = readStorageConfig();
      const worker = new DeletionWorker({
        store: repo,
        s3: new S3Storage(storageConfig),
        cloudfront: storageConfig.cloudfrontDistributionId ? createCloudFrontClient() : null,
        config: jobConfig,
      });
      const totals = { claimed: 0, completed: 0, waiting: 0, retry_scheduled: 0, failed: 0, released: 0, lease_lost: 0, error: 0 };
      for (let b = 0; b < maxBatches; b++) {
        if (stopping || Date.now() > deadline) break;
        const r = await worker.runBatch({ limit: batch, deadline, shouldStop: () => stopping });
        totals.claimed += r.claimed;
        for (const [k, v] of Object.entries(r.outcomes)) totals[k] += v;
        if (r.claimed < batch) break; // nothing more due right now
      }
      log("info", "run_summary", { ...base, ...totals, batches_limit: maxBatches, runtime_limit_s: maxRuntime });
      return totals.failed > 0 || totals.error > 0 ? 1 : 0;
    }
  }
  return 2;
}

let code = 1;
try {
  code = await main();
} catch (error) {
  log("error", "fatal", { ...base, error: error instanceof Error ? error.message.slice(0, 300) : String(error) });
  code = 1;
} finally {
  await pool.end().catch(() => {});
}
process.exit(interrupted ? 130 : code);
