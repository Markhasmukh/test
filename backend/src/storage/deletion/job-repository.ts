import type { Pool, PoolClient } from "pg";
import type { ActiveState, ClassifiedError, DeletionJob, ErrorClass, JobEvent, JobState } from "./types.ts";

/*
 * PostgreSQL access for media_deletion_jobs (migration 011).
 *
 * Concurrency model:
 * - Claims use FOR UPDATE SKIP LOCKED inside a short transaction and hand out
 *   a lease (owner + random token + expiry). The row lock is released at
 *   commit; the lease is what protects the job during S3/CloudFront calls.
 * - Every worker write is FENCED: `WHERE id = $id AND lease_token = $token`.
 *   If the lease expired and another worker re-claimed the job, the stale
 *   worker's writes match 0 rows and it stops.
 * - Each state change and its history event are written in one transaction.
 * - All times come from the database clock (now()).
 */

const COLUMNS = `id, media_asset_id, object_key, thumbnail_key, distribution_id, invalidation_paths,
  caller_reference, state, failed_phase, s3_original_deleted_at, s3_thumbnail_deleted_at,
  cloudfront_invalidation_id, submitted_at, cdn_completion_confirmed_at, completed_at, attempts,
  max_attempts, manual_retries, next_attempt_at, lease_owner, lease_token, lease_expires_at,
  last_error_code, last_error_class, last_error_message, last_error_at, created_at, updated_at`;

const ACTIVE_SQL = `('pending_s3', 'pending_invalidation', 'submitting', 'awaiting_completion')`;

type Row = Record<string, unknown>;

function toJob(r: Row): DeletionJob {
  return {
    id: r.id as string,
    mediaAssetId: r.media_asset_id as string,
    objectKey: r.object_key as string,
    thumbnailKey: (r.thumbnail_key as string | null) ?? null,
    distributionId: (r.distribution_id as string | null) ?? null,
    invalidationPaths: (r.invalidation_paths as string[]) ?? [],
    callerReference: r.caller_reference as string,
    state: r.state as JobState,
    failedPhase: (r.failed_phase as ActiveState | null) ?? null,
    s3OriginalDeletedAt: (r.s3_original_deleted_at as Date | null) ?? null,
    s3ThumbnailDeletedAt: (r.s3_thumbnail_deleted_at as Date | null) ?? null,
    cloudfrontInvalidationId: (r.cloudfront_invalidation_id as string | null) ?? null,
    submittedAt: (r.submitted_at as Date | null) ?? null,
    cdnCompletionConfirmedAt: (r.cdn_completion_confirmed_at as Date | null) ?? null,
    completedAt: (r.completed_at as Date | null) ?? null,
    attempts: Number(r.attempts),
    maxAttempts: Number(r.max_attempts),
    manualRetries: Number(r.manual_retries),
    nextAttemptAt: r.next_attempt_at as Date,
    leaseOwner: (r.lease_owner as string | null) ?? null,
    leaseToken: (r.lease_token as string | null) ?? null,
    leaseExpiresAt: (r.lease_expires_at as Date | null) ?? null,
    lastErrorCode: (r.last_error_code as string | null) ?? null,
    lastErrorClass: (r.last_error_class as ErrorClass | null) ?? null,
    lastErrorMessage: (r.last_error_message as string | null) ?? null,
    lastErrorAt: (r.last_error_at as Date | null) ?? null,
    createdAt: r.created_at as Date,
    updatedAt: r.updated_at as Date,
  };
}

function toEvent(r: Row): JobEvent {
  return {
    id: Number(r.id),
    jobId: r.job_id as string,
    at: r.at as Date,
    fromState: (r.from_state as string | null) ?? null,
    toState: r.to_state as string,
    attempt: Number(r.attempt),
    worker: (r.worker as string | null) ?? null,
    errorCode: (r.error_code as string | null) ?? null,
    errorClass: (r.error_class as ErrorClass | null) ?? null,
    message: (r.message as string | null) ?? null,
    detail: (r.detail as Record<string, unknown>) ?? {},
  };
}

export interface EventInput {
  message?: string;
  errorCode?: string | null;
  errorClass?: ErrorClass | null;
  detail?: Record<string, unknown>;
}

export type RequestDeletionResult =
  | { kind: "created"; job: DeletionJob }
  | { kind: "existing"; job: DeletionJob }
  | { kind: "not_found" }
  | { kind: "legacy_deleted" };

export interface StatusSummary {
  byState: Record<string, number>;
  oldestDueAt: Date | null;
  dueNow: number;
  expiredLeases: number;
  deletingAssetsWithoutActiveJob: number;
}

async function insertEvent(c: PoolClient, jobId: string, from: string | null, to: string, attempt: number, worker: string | null, e: EventInput = {}): Promise<void> {
  await c.query(
    `INSERT INTO media_deletion_job_events (job_id, from_state, to_state, attempt, worker, error_code, error_class, message, detail)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [jobId, from, to, attempt, worker, e.errorCode ?? null, e.errorClass ?? null, e.message?.slice(0, 1000) ?? null, JSON.stringify(e.detail ?? {})]
  );
}

export class PgDeletionJobRepository {
  private readonly getPool: () => Pool;

  constructor(getPool: () => Pool) {
    this.getPool = getPool;
  }

  private async tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.getPool().connect();
    try {
      await c.query("BEGIN");
      const out = await fn(c);
      await c.query("COMMIT");
      return out;
    } catch (error) {
      await c.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      c.release();
    }
  }

  /** True when migration 011 is applied. */
  async isInstalled(): Promise<boolean> {
    const { rows } = await this.getPool().query(`SELECT to_regclass('public.media_deletion_jobs') IS NOT NULL AS ok`);
    return Boolean(rows[0]?.ok);
  }

  /**
   * Transaction A: lock the asset, mark it 'deleting' and create its job
   * atomically, so there is never a deleting/deleted asset without a job.
   * Idempotent: an asset already deleting/deleted returns its latest job.
   */
  async requestDeletion(
    assetId: string,
    plan: { distributionId: string | null; pathsFor: (keys: (string | null)[]) => string[]; callerReference: string; maxAttempts: number; worker: string }
  ): Promise<RequestDeletionResult> {
    return this.tx(async (c) => {
      const { rows } = await c.query(
        `SELECT id, status, object_key, thumbnail_key FROM media_assets WHERE id = $1 FOR UPDATE`,
        [assetId]
      );
      const asset = rows[0];
      if (!asset) return { kind: "not_found" } as const;
      if (asset.status === "deleting" || asset.status === "deleted") {
        const j = await c.query(
          `SELECT ${COLUMNS} FROM media_deletion_jobs WHERE media_asset_id = $1 ORDER BY created_at DESC LIMIT 1`,
          [assetId]
        );
        return j.rows[0] ? ({ kind: "existing", job: toJob(j.rows[0]) } as const) : ({ kind: "legacy_deleted" } as const);
      }
      const paths = plan.distributionId ? plan.pathsFor([asset.object_key, asset.thumbnail_key]) : [];
      await c.query(`UPDATE media_assets SET status = 'deleting', deletion_requested_at = now() WHERE id = $1`, [assetId]);
      const ins = await c.query(
        `INSERT INTO media_deletion_jobs (media_asset_id, object_key, thumbnail_key, distribution_id, invalidation_paths, caller_reference, max_attempts)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLUMNS}`,
        [assetId, asset.object_key, asset.thumbnail_key, plan.distributionId, paths, plan.callerReference, plan.maxAttempts]
      );
      const job = toJob(ins.rows[0]);
      await insertEvent(c, job.id, null, "pending_s3", 0, plan.worker, {
        message: "deletion requested",
        detail: { previousAssetStatus: asset.status, paths },
      });
      return { kind: "created", job } as const;
    });
  }

  /** Atomically claims up to `limit` due jobs (free or with an expired lease). */
  async claimDue(worker: string, limit: number, leaseSeconds: number): Promise<DeletionJob[]> {
    const { rows } = await this.getPool().query(
      `WITH due AS (
         SELECT id FROM media_deletion_jobs
          WHERE state IN ${ACTIVE_SQL}
            AND next_attempt_at <= now()
            AND (lease_expires_at IS NULL OR lease_expires_at < now())
          ORDER BY next_attempt_at, created_at
          LIMIT $1
          FOR UPDATE SKIP LOCKED)
       UPDATE media_deletion_jobs j
          SET lease_owner = $2, lease_token = gen_random_uuid(), lease_expires_at = now() + make_interval(secs => $3)
         FROM due WHERE j.id = due.id
       RETURNING ${COLUMNS.split(",").map((col) => `j.${col.trim()}`).join(", ")}`,
      [limit, worker, leaseSeconds]
    );
    return rows.map(toJob);
  }

  /** Claims one specific job if it is active and not leased (used by the API's inline processing). */
  async claimById(jobId: string, worker: string, leaseSeconds: number): Promise<DeletionJob | null> {
    const { rows } = await this.getPool().query(
      `WITH target AS (
         SELECT id FROM media_deletion_jobs
          WHERE id = $1 AND state IN ${ACTIVE_SQL}
            AND (lease_expires_at IS NULL OR lease_expires_at < now())
          FOR UPDATE SKIP LOCKED)
       UPDATE media_deletion_jobs j
          SET lease_owner = $2, lease_token = gen_random_uuid(), lease_expires_at = now() + make_interval(secs => $3)
         FROM target WHERE j.id = target.id
       RETURNING ${COLUMNS.split(",").map((col) => `j.${col.trim()}`).join(", ")}`,
      [jobId, worker, leaseSeconds]
    );
    return rows[0] ? toJob(rows[0]) : null;
  }

  /**
   * Fenced update + history event in one transaction. Returns the updated
   * job, or null if this worker no longer holds the lease.
   */
  private async fenced(
    job: DeletionJob,
    setSql: string,
    params: unknown[],
    event: EventInput | null,
    extra?: (c: PoolClient, updated: DeletionJob) => Promise<void>
  ): Promise<DeletionJob | null> {
    if (!job.leaseToken) throw new Error("fenced update without a lease");
    return this.tx(async (c) => {
      const n = params.length;
      const { rows } = await c.query(
        `UPDATE media_deletion_jobs SET ${setSql} WHERE id = $${n + 1} AND lease_token = $${n + 2} RETURNING ${COLUMNS}`,
        [...params, job.id, job.leaseToken]
      );
      if (!rows[0]) return null;
      const updated = toJob(rows[0]);
      if (extra) await extra(c, updated);
      if (event) await insertEvent(c, job.id, job.state, updated.state, updated.attempts, job.leaseOwner, event);
      return updated;
    });
  }

  recordS3Deleted(job: DeletionJob, which: "original" | "thumbnail"): Promise<DeletionJob | null> {
    const col = which === "original" ? "s3_original_deleted_at" : "s3_thumbnail_deleted_at";
    return this.fenced(job, `${col} = COALESCE(${col}, now())`, [], { message: `s3 ${which} deleted` });
  }

  /**
   * Transaction B: the S3 phase is done. Marks the asset deleted and moves
   * the job to pending_invalidation (or completed when no CDN is configured).
   */
  finishS3Phase(job: DeletionJob): Promise<DeletionJob | null> {
    const next = job.distributionId ? "pending_invalidation" : "completed";
    const set =
      next === "completed"
        ? `state = 'completed', completed_at = now(), lease_owner = NULL, lease_token = NULL, lease_expires_at = NULL`
        : `state = 'pending_invalidation', next_attempt_at = now()`;
    return this.fenced(job, set, [], { message: next === "completed" ? "s3 phase done; no CDN configured" : "s3 phase done" }, async (c) => {
      await c.query(
        `UPDATE media_assets SET status = 'deleted', deleted_at = now() WHERE id = $1 AND status = 'deleting'`,
        [job.mediaAssetId]
      );
    });
  }

  /** Committed BEFORE CreateInvalidation is sent. */
  markSubmitting(job: DeletionJob): Promise<DeletionJob | null> {
    return this.fenced(job, `state = 'submitting', submitted_at = COALESCE(submitted_at, now())`, [], {
      message: "sending CreateInvalidation",
      detail: { callerReference: job.callerReference },
    });
  }

  recordSubmitted(job: DeletionJob, invalidationId: string, cfStatus: string | undefined): Promise<DeletionJob | null> {
    return this.fenced(job, `state = 'awaiting_completion', cloudfront_invalidation_id = $1, next_attempt_at = now()`, [invalidationId], {
      message: "invalidation accepted by CloudFront",
      detail: { invalidationId, cloudfrontStatus: cfStatus ?? null },
    });
  }

  /** Invalidation still InProgress: release the lease, poll again later. Not an attempt. */
  deferPoll(job: DeletionJob, seconds: number): Promise<DeletionJob | null> {
    return this.fenced(
      job,
      `next_attempt_at = now() + make_interval(secs => $1), lease_owner = NULL, lease_token = NULL, lease_expires_at = NULL`,
      [seconds],
      null
    );
  }

  /** Only after GetInvalidation reported Completed (or no CDN at all). */
  markCompleted(job: DeletionJob): Promise<DeletionJob | null> {
    return this.fenced(
      job,
      `state = 'completed', completed_at = now(), cdn_completion_confirmed_at = CASE WHEN distribution_id IS NULL THEN NULL ELSE now() END,
       lease_owner = NULL, lease_token = NULL, lease_expires_at = NULL`,
      [],
      { message: "CloudFront confirmed invalidation Completed" }
    );
  }

  /**
   * Counts a failed attempt. Permanent errors, or reaching max_attempts,
   * move the job to 'failed' (keeping the phase and the classified error);
   * otherwise it is rescheduled after `retryInMs`.
   */
  recordFailure(job: DeletionJob, err: ClassifiedError, retryInMs: number): Promise<DeletionJob | null> {
    const attempts = Math.min(job.attempts + 1, 10);
    const exhausted = err.errorClass === "permanent" || attempts >= job.maxAttempts;
    const phase = job.state as ActiveState;
    const set = exhausted
      ? `state = 'failed', failed_phase = $1, attempts = $2, last_error_code = $3, last_error_class = $4, last_error_message = $5,
         last_error_at = now(), lease_owner = NULL, lease_token = NULL, lease_expires_at = NULL`
      : `attempts = $1, last_error_code = $2, last_error_class = $3, last_error_message = $4, last_error_at = now(),
         next_attempt_at = now() + make_interval(secs => $5::double precision / 1000), lease_owner = NULL, lease_token = NULL, lease_expires_at = NULL`;
    const params = exhausted
      ? [phase, attempts, err.code, err.errorClass, err.message.slice(0, 1000)]
      : [attempts, err.code, err.errorClass, err.message.slice(0, 1000), retryInMs];
    return this.fenced(job, set, params, {
      message: exhausted ? (err.errorClass === "permanent" ? "permanent error" : "retries exhausted") : `retry in ${Math.round(retryInMs / 1000)} s`,
      errorCode: err.code,
      errorClass: err.errorClass,
    });
  }

  /** Gives the job back without changing anything (shutdown / budget). */
  releaseLease(job: DeletionJob): Promise<DeletionJob | null> {
    return this.fenced(job, `lease_owner = NULL, lease_token = NULL, lease_expires_at = NULL`, [], null);
  }

  // ----- Operator actions (not leased) -----

  /** failed -> its failed phase; attempts reset; same caller_reference (duplicate-safe). */
  async manualRetry(jobId: string, operator: string): Promise<DeletionJob | null> {
    return this.tx(async (c) => {
      const { rows } = await c.query(
        `UPDATE media_deletion_jobs
            SET state = failed_phase, failed_phase = NULL, attempts = 0, manual_retries = manual_retries + 1,
                next_attempt_at = now(), lease_owner = NULL, lease_token = NULL, lease_expires_at = NULL
          WHERE id = $1 AND state = 'failed' RETURNING ${COLUMNS}`,
        [jobId]
      );
      if (!rows[0]) return null;
      const job = toJob(rows[0]);
      await insertEvent(c, job.id, "failed", job.state, 0, `operator:${operator}`, { message: "manual retry" });
      return job;
    });
  }

  async cancel(jobId: string, operator: string, reason: string): Promise<DeletionJob | null> {
    return this.tx(async (c) => {
      const { rows } = await c.query(
        `UPDATE media_deletion_jobs SET state = 'cancelled', lease_owner = NULL, lease_token = NULL, lease_expires_at = NULL
          WHERE id = $1 AND state = 'failed' RETURNING ${COLUMNS}`,
        [jobId]
      );
      if (!rows[0]) return null;
      const job = toJob(rows[0]);
      await insertEvent(c, job.id, "failed", "cancelled", job.attempts, `operator:${operator}`, { message: `cancelled: ${reason}` });
      return job;
    });
  }

  // ----- Reads -----

  async getJob(jobId: string): Promise<DeletionJob | null> {
    const { rows } = await this.getPool().query(`SELECT ${COLUMNS} FROM media_deletion_jobs WHERE id = $1`, [jobId]);
    return rows[0] ? toJob(rows[0]) : null;
  }

  async latestJobForAsset(assetId: string): Promise<DeletionJob | null> {
    const { rows } = await this.getPool().query(
      `SELECT ${COLUMNS} FROM media_deletion_jobs WHERE media_asset_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [assetId]
    );
    return rows[0] ? toJob(rows[0]) : null;
  }

  async listEvents(jobId: string): Promise<JobEvent[]> {
    const { rows } = await this.getPool().query(
      `SELECT * FROM media_deletion_job_events WHERE job_id = $1 ORDER BY at, id`,
      [jobId]
    );
    return rows.map(toEvent);
  }

  /** Read-only preview of what a run would pick up (dry-run). */
  async listDue(limit: number, db?: PoolClient): Promise<DeletionJob[]> {
    const q = db ?? this.getPool();
    const { rows } = await q.query(
      `SELECT ${COLUMNS} FROM media_deletion_jobs
        WHERE state IN ${ACTIVE_SQL} AND next_attempt_at <= now()
          AND (lease_expires_at IS NULL OR lease_expires_at < now())
        ORDER BY next_attempt_at, created_at LIMIT $1`,
      [limit]
    );
    return rows.map(toJob);
  }

  async summary(): Promise<StatusSummary> {
    const pool = this.getPool();
    const byState: Record<string, number> = {};
    for (const r of (await pool.query(`SELECT state, count(*)::int AS n FROM media_deletion_jobs GROUP BY state`)).rows) {
      byState[r.state] = r.n;
    }
    const due = (
      await pool.query(
        `SELECT min(next_attempt_at) AS oldest, count(*) FILTER (WHERE next_attempt_at <= now())::int AS due,
                count(*) FILTER (WHERE lease_expires_at < now())::int AS expired
           FROM media_deletion_jobs WHERE state IN ${ACTIVE_SQL}`
      )
    ).rows[0];
    const orphans = (
      await pool.query(
        `SELECT count(*)::int AS n FROM media_assets a WHERE a.status = 'deleting'
           AND NOT EXISTS (SELECT 1 FROM media_deletion_jobs j WHERE j.media_asset_id = a.id AND j.state IN ${ACTIVE_SQL})`
      )
    ).rows[0];
    return { byState, oldestDueAt: due.oldest ?? null, dueNow: due.due, expiredLeases: due.expired, deletingAssetsWithoutActiveJob: orphans.n };
  }

  async failedJobs(limit = 20): Promise<DeletionJob[]> {
    const { rows } = await this.getPool().query(
      `SELECT ${COLUMNS} FROM media_deletion_jobs WHERE state = 'failed' ORDER BY last_error_at DESC NULLS LAST LIMIT $1`,
      [limit]
    );
    return rows.map(toJob);
  }

  // ----- Legacy reconciliation (assets deleted before 011) -----

  async legacyCandidates(since: Date | null, limit: number, db?: PoolClient): Promise<{ id: string; objectKey: string; thumbnailKey: string | null; deletedAt: Date }[]> {
    const q = db ?? this.getPool();
    const { rows } = await q.query(
      `SELECT a.id, a.object_key, a.thumbnail_key, a.deleted_at FROM media_assets a
        WHERE a.status = 'deleted' AND a.deleted_at IS NOT NULL
          AND ($1::timestamptz IS NULL OR a.deleted_at >= $1)
          AND NOT EXISTS (SELECT 1 FROM media_deletion_jobs j WHERE j.media_asset_id = a.id)
        ORDER BY a.deleted_at LIMIT $2`,
      [since, limit]
    );
    return rows.map((r) => ({ id: r.id, objectKey: r.object_key, thumbnailKey: r.thumbnail_key, deletedAt: r.deleted_at }));
  }

  /**
   * Job for a pre-011 deleted asset. Starts at pending_s3 (re-deleting is
   * idempotent; the asset is already 'deleted' so tx B leaves it alone).
   * `callerReference` must be Stage 5's reference so a Stage 5 invalidation
   * that already succeeded is returned instead of duplicated.
   */
  async createLegacyJob(
    asset: { id: string; objectKey: string; thumbnailKey: string | null },
    plan: { distributionId: string | null; paths: string[]; callerReference: string; maxAttempts: number; worker: string }
  ): Promise<DeletionJob | null> {
    return this.tx(async (c) => {
      const ins = await c.query(
        `INSERT INTO media_deletion_jobs (media_asset_id, object_key, thumbnail_key, distribution_id, invalidation_paths, caller_reference, max_attempts)
         SELECT $1, $2, $3, $4, $5, $6, $7
          WHERE NOT EXISTS (SELECT 1 FROM media_deletion_jobs WHERE media_asset_id = $1)
         ON CONFLICT (caller_reference) DO NOTHING
         RETURNING ${COLUMNS}`,
        [asset.id, asset.objectKey, asset.thumbnailKey, plan.distributionId, plan.paths, plan.callerReference, plan.maxAttempts]
      );
      if (!ins.rows[0]) return null;
      const job = toJob(ins.rows[0]);
      await insertEvent(c, job.id, null, "pending_s3", 0, plan.worker, { message: "legacy reconcile (deleted before 011)", detail: { paths: plan.paths } });
      return job;
    });
  }
}
