import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";
import type pg from "pg";
import { invalidationCallerReference } from "../../src/storage/cdn-invalidator.ts";
import { PgDeletionJobRepository } from "../../src/storage/deletion/job-repository.ts";
import type { DeletionJobConfig } from "../../src/storage/deletion/types.ts";
import { DeletionWorker, type FaultPoint } from "../../src/storage/deletion/worker.ts";
import { fakeCloudFront } from "../storage/helpers.ts";
import { apply011, applyDown011, insertAsset, newPool, resetSchema, testDatabaseUrl } from "./test-db.ts";

/*
 * Real PostgreSQL 18 tests (throwaway database only; see test-db.ts guard).
 * Run with STAGE6_TEST_DATABASE_URL=postgresql://...@127.0.0.1:<port>/<name with "test">.
 */

const skip = testDatabaseUrl() ? false : "STAGE6_TEST_DATABASE_URL not set";
const DIST = "E29N4LSMS5XIY0";
const config: DeletionJobConfig = {
  enabled: true, workerId: "db-test-worker", batchSize: 10, leaseSeconds: 120, maxAttempts: 10,
  backoffBaseSeconds: 30, backoffMaxSeconds: 3600, pollSeconds: 30, maxWaitMs: 86_400_000, inlineBudgetMs: 10_000,
};
const paths = (keys: (string | null)[]) => keys.filter((k): k is string => Boolean(k)).map((k) => `/${k}`);

let pool: pg.Pool;
let repo: PgDeletionJobRepository;

async function request(assetId: string, distributionId: string | null = DIST) {
  return repo.requestDeletion(assetId, { distributionId, pathsFor: paths, callerReference: `klientyora-media-${randomUUID()}`, maxAttempts: 10, worker: "api" });
}
async function makeDue(jobId: string) {
  await pool.query(`UPDATE media_deletion_jobs SET next_attempt_at = now() - interval '1 second' WHERE id = $1`, [jobId]);
}
async function expireLease(jobId: string) {
  await pool.query(`UPDATE media_deletion_jobs SET lease_expires_at = now() - interval '1 second' WHERE id = $1 AND lease_token IS NOT NULL`, [jobId]);
}
async function rejectsWith(p: Promise<unknown>, pattern: RegExp) {
  await assert.rejects(p, (e: Error) => pattern.test(`${(e as { code?: string }).code ?? ""} ${e.message}`));
}

describe("Stage 6 database", { skip }, () => {
  before(() => {
    pool = newPool(20);
    repo = new PgDeletionJobRepository(() => pool);
  });
  after(async () => { await pool?.end(); });

  describe("migration 011 safety", () => {
    it("keeps every existing row, status value, index and constraint", async () => {
      await resetSchema(pool, { with011: false });
      for (const s of ["pending", "ready", "failed", "deleted"] as const) { await insertAsset(pool, s, true); await insertAsset(pool, s, false); }
      const snapshot = async () => ({
        rows: (await pool.query(`SELECT id, status, object_key, thumbnail_key, deleted_at, uploaded_at FROM media_assets ORDER BY id`)).rows,
        indexes: (await pool.query(`SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'media_assets' ORDER BY 1`)).rows,
        constraints: (await pool.query(`SELECT conname, pg_get_constraintdef(oid) def FROM pg_constraint WHERE conrelid = 'media_assets'::regclass ORDER BY 1`)).rows,
        triggers: (await pool.query(`SELECT tgname FROM pg_trigger WHERE tgrelid = 'media_assets'::regclass AND NOT tgisinternal ORDER BY 1`)).rows,
      });
      const b = await snapshot();
      await apply011(pool);
      const a = await snapshot();
      assert.deepEqual(a.rows, b.rows, "rows unchanged");
      for (const idx of b.indexes) assert.ok(a.indexes.some((x) => x.indexname === idx.indexname && x.indexdef === idx.indexdef), `index ${idx.indexname} kept`);
      for (const c of b.constraints) {
        if (c.conname === "media_assets_status_check") continue;
        assert.ok(a.constraints.some((x) => x.conname === c.conname && x.def === c.def), `constraint ${c.conname} kept`);
      }
      const status = a.constraints.find((x) => x.conname === "media_assets_status_check")!.def;
      for (const s of ["pending", "ready", "failed", "deleting", "deleted"]) assert.ok(status.includes(`'${s}'`));
      assert.deepEqual(a.triggers, b.triggers, "no trigger added or removed on media_assets");
      const fk = (await pool.query(`SELECT conrelid::regclass::text t, pg_get_constraintdef(oid) def FROM pg_constraint WHERE confrelid = 'media_assets'::regclass`)).rows;
      assert.equal(fk.length, 1);
      assert.match(fk[0].def, /ON DELETE RESTRICT/);
    });

    it("refuses to run twice and when the status constraint is missing (rolls back fully)", async () => {
      await resetSchema(pool);
      await rejectsWith(apply011(pool), /already exists/);
      await resetSchema(pool, { with011: false });
      await pool.query(`ALTER TABLE media_assets RENAME CONSTRAINT media_assets_status_check TO renamed_check`);
      await rejectsWith(apply011(pool), /media_assets_status_check not found/);
      assert.equal((await pool.query(`SELECT to_regclass('media_deletion_jobs') r`)).rows[0].r, null, "nothing left behind");
    });

    it("down script refuses while work is active, then rolls back cleanly and 011 re-applies", async () => {
      await resetSchema(pool);
      const asset = await insertAsset(pool, "ready");
      const r = await request(asset.id);
      assert.equal(r.kind, "created");
      await rejectsWith(applyDown011(pool), /still in state deleting|active deletion jobs/);
      const w = new DeletionWorker({ store: repo, s3: { delete: async () => {} }, cloudfront: null, config, log: () => {} });
      // Complete it without CDN to drain (job created with a distribution, so complete manually through the CF fake).
      const cf = fakeCloudFront();
      const w2 = new DeletionWorker({ store: repo, s3: { delete: async () => {} }, cloudfront: cf.client, config, log: () => {} });
      await w2.runBatch();
      const job = (await repo.latestJobForAsset(asset.id))!;
      cf.complete(job.cloudfrontInvalidationId!);
      await makeDue(job.id);
      await w2.runBatch();
      assert.equal((await repo.getJob(job.id))!.state, "completed");
      void w;
      await applyDown011(pool);
      assert.equal((await pool.query(`SELECT to_regclass('media_deletion_jobs') r`)).rows[0].r, null);
      assert.equal((await pool.query(`SELECT count(*)::int n FROM schema_migrations WHERE version = '011_media_deletion_jobs.sql'`)).rows[0].n, 0);
      assert.equal((await pool.query(`SELECT status FROM media_assets WHERE id = $1`, [asset.id])).rows[0].status, "deleted");
      await apply011(pool);
    });
  });

  describe("constraints and triggers", () => {
    beforeEach(() => resetSchema(pool));
    const insertJob = async (assetId: string, extra: string, values: unknown[] = []) =>
      pool.query(`INSERT INTO media_deletion_jobs (media_asset_id, object_key, caller_reference, distribution_id, invalidation_paths${extra ? ", " + extra.split("=")[0] : ""})
                  VALUES ($1, 'klientyora/media/2026/12/x.avif', $2, '${DIST}', $3${extra ? ", " + extra.split("=")[1] : ""})`, [assetId, randomUUID(), ...values]);

    it("rejects wildcard or bare paths, and >10 paths", async () => {
      const a = await insertAsset(pool, "ready");
      await rejectsWith(insertJob(a.id, "", [["/klientyora/*"]]), /mdj_paths_exact/);
      await rejectsWith(insertJob(a.id, "", [["/*"]]), /mdj_paths_exact/);
      await rejectsWith(insertJob(a.id, "", [["/"]]), /mdj_paths_exact/);
      await rejectsWith(insertJob(a.id, "", [Array.from({ length: 11 }, (_, i) => `/a${i}`)]), /mdj_paths_bounded/);
    });

    it("never allows 'completed' with a CDN unless CloudFront completion was confirmed", async () => {
      const a = await insertAsset(pool, "ready");
      await rejectsWith(insertJob(a.id, "state,completed_at,cloudfront_invalidation_id='completed',now(),'I1'", [["/k"]]), /mdj_completed_confirmed/);
      await rejectsWith(insertJob(a.id, "state='awaiting_completion'", [["/k"]]), /mdj_awaiting_has_id/);
      await rejectsWith(insertJob(a.id, "attempts=11", [["/k"]]), /check/i);
      await rejectsWith(insertJob(a.id, "state='failed'", [["/k"]]), /mdj_failed_classified/);
    });

    it("identity columns are immutable, terminal states are final, rows and events cannot be deleted", async () => {
      const a = await insertAsset(pool, "ready");
      const r = await request(a.id);
      assert.equal(r.kind, "created");
      const id = r.kind === "created" ? r.job.id : "";
      await rejectsWith(pool.query(`UPDATE media_deletion_jobs SET caller_reference = 'x' WHERE id = $1`, [id]), /immutable/);
      await rejectsWith(pool.query(`UPDATE media_deletion_jobs SET invalidation_paths = '{/other}' WHERE id = $1`, [id]), /immutable/);
      await rejectsWith(pool.query(`DELETE FROM media_deletion_jobs WHERE id = $1`, [id]), /cannot be deleted/);
      await rejectsWith(pool.query(`UPDATE media_deletion_job_events SET message = 'x'`), /append-only/);
      await rejectsWith(pool.query(`DELETE FROM media_deletion_job_events`), /append-only/);
      await pool.query(`UPDATE media_deletion_jobs SET state = 'cancelled' WHERE id = $1`, [id]);
      await rejectsWith(pool.query(`UPDATE media_deletion_jobs SET state = 'pending_s3' WHERE id = $1`, [id]), /terminal/);
    });

    it("ON DELETE RESTRICT: an asset with a job cannot be physically deleted", async () => {
      const a = await insertAsset(pool, "ready");
      await request(a.id);
      await rejectsWith(pool.query(`DELETE FROM media_assets WHERE id = $1`, [a.id]), /23503|foreign key/);
      assert.equal((await pool.query(`SELECT count(*)::int n FROM media_deletion_jobs WHERE media_asset_id = $1`, [a.id])).rows[0].n, 1);
    });

    it("at most one active job per asset", async () => {
      const a = await insertAsset(pool, "ready");
      await request(a.id);
      await rejectsWith(insertJob(a.id, "", [["/k"]]), /one_active|23505/);
    });
  });

  describe("request + claim + fencing", () => {
    beforeEach(() => resetSchema(pool));

    it("transaction A: asset 'deleting' and its job are created together; repeat requests are idempotent", async () => {
      const a = await insertAsset(pool, "ready");
      const r1 = await request(a.id);
      assert.equal(r1.kind, "created");
      const job = r1.kind === "created" ? r1.job : null!;
      assert.deepEqual(job.invalidationPaths, [`/${a.objectKey}`, `/${a.thumbnailKey}`]);
      const asset = (await pool.query(`SELECT status, deletion_requested_at FROM media_assets WHERE id = $1`, [a.id])).rows[0];
      assert.equal(asset.status, "deleting");
      assert.ok(asset.deletion_requested_at);
      const r2 = await request(a.id);
      assert.equal(r2.kind, "existing");
      assert.equal(r2.kind === "existing" && r2.job.id, job.id);
      assert.equal((await request(randomUUID())).kind, "not_found");
      const legacy = await insertAsset(pool, "deleted");
      assert.equal((await request(legacy.id)).kind, "legacy_deleted");
      assert.equal((await repo.listEvents(job.id))[0]!.toState, "pending_s3");
    });

    it("10 concurrent DELETE requests for one asset create exactly one job", async () => {
      const a = await insertAsset(pool, "ready");
      const results = await Promise.all(Array.from({ length: 10 }, () => request(a.id)));
      assert.equal(results.filter((r) => r.kind === "created").length, 1);
      assert.equal((await pool.query(`SELECT count(*)::int n FROM media_deletion_jobs`)).rows[0].n, 1);
    });

    it("6 workers claiming concurrently never get the same job (FOR UPDATE SKIP LOCKED)", async () => {
      for (let i = 0; i < 40; i++) await request((await insertAsset(pool, "ready")).id);
      const claims = await Promise.all(Array.from({ length: 6 }, (_, i) => repo.claimDue(`w${i}`, 10, 120)));
      const ids = claims.flat().map((j) => j.id);
      assert.equal(new Set(ids).size, ids.length, "no job claimed twice");
      assert.equal(ids.length, 40);
      assert.equal((await repo.claimDue("late", 10, 120)).length, 0, "all leased");
    });

    it("an abandoned lease is reclaimed; the old holder's writes are fenced off", async () => {
      const a = await insertAsset(pool, "ready");
      await request(a.id);
      const [stale] = await repo.claimDue("crashed", 1, 120);
      assert.equal((await repo.claimDue("other", 1, 120)).length, 0, "leased job is not claimable");
      await expireLease(stale!.id);
      const [fresh] = await repo.claimDue("recovery", 1, 120);
      assert.equal(fresh!.id, stale!.id);
      assert.equal(await repo.recordS3Deleted(stale!, "original"), null, "stale write affects 0 rows");
      assert.ok(await repo.recordS3Deleted(fresh!, "original"));
      assert.equal((await repo.getJob(fresh!.id))!.leaseOwner, "recovery");
    });

    it("retry exhaustion -> failed (classified); manual retry resets attempts and keeps the CallerReference", async () => {
      const a = await insertAsset(pool, "ready");
      const r = await request(a.id);
      const ref = r.kind === "created" ? r.job.callerReference : "";
      for (let i = 0; i < 10; i++) {
        const [j] = await repo.claimDue("w", 1, 120);
        await repo.recordFailure(j!, { code: "S3_ACCESS_DENIED", errorClass: "retryable", message: "denied" }, 1);
        await makeDue(j!.id);
      }
      const failed = (await repo.latestJobForAsset(a.id))!;
      assert.equal(failed.state, "failed");
      assert.equal(failed.failedPhase, "pending_s3");
      assert.equal(failed.attempts, 10);
      assert.equal(failed.lastErrorCode, "S3_ACCESS_DENIED");
      assert.equal((await repo.claimDue("w", 1, 120)).length, 0, "failed jobs are not retried automatically");
      const retried = (await repo.manualRetry(failed.id, "ops-person"))!;
      assert.equal(retried.state, "pending_s3");
      assert.equal(retried.attempts, 0);
      assert.equal(retried.manualRetries, 1);
      assert.equal(retried.callerReference, ref);
      const events = await repo.listEvents(failed.id);
      assert.ok(events.some((e) => e.worker === "operator:ops-person" && e.message === "manual retry"));
      assert.equal(events.filter((e) => e.errorCode === "S3_ACCESS_DENIED").length, 10);
    });
  });

  describe("crash recovery end to end (real DB, fake S3 + CloudFront)", () => {
    beforeEach(() => resetSchema(pool));

    async function drain(worker: DeletionWorker, cf: ReturnType<typeof fakeCloudFront>, jobId: string) {
      for (let i = 0; i < 10; i++) {
        const j = (await repo.getJob(jobId))!;
        if (["completed", "failed", "cancelled"].includes(j.state)) return j;
        if (j.cloudfrontInvalidationId) cf.complete(j.cloudfrontInvalidationId);
        await expireLease(jobId);
        await makeDue(jobId);
        await worker.runBatch();
      }
      return (await repo.getJob(jobId))!;
    }

    it("#1 crash right after transaction A (no S3 deletion yet) is resumed", async () => {
      const a = await insertAsset(pool, "ready");
      const r = await request(a.id);
      const cf = fakeCloudFront();
      const deleted: string[] = [];
      const w = new DeletionWorker({ store: repo, s3: { delete: async (k) => { deleted.push(k); } }, cloudfront: cf.client, config, log: () => {} });
      const job = await drain(w, cf, r.kind === "created" ? r.job.id : "");
      assert.equal(job.state, "completed");
      assert.deepEqual(deleted.sort(), [a.objectKey, a.thumbnailKey].sort());
      assert.equal((await pool.query(`SELECT status FROM media_assets WHERE id = $1`, [a.id])).rows[0].status, "deleted");
    });

    it("#4 a deleted asset without a job cannot be produced by the new flow", async () => {
      for (let i = 0; i < 5; i++) await request((await insertAsset(pool, "ready")).id);
      const n = (await pool.query(`SELECT count(*)::int n FROM media_assets a WHERE a.status IN ('deleting','deleted')
                                   AND NOT EXISTS (SELECT 1 FROM media_deletion_jobs j WHERE j.media_asset_id = a.id)`)).rows[0].n;
      assert.equal(n, 0);
    });

    const points: FaultPoint[] = [
      "after_s3_original", "after_s3_thumbnail", "before_s3_phase_commit", "after_s3_phase_commit",
      "after_submitting_commit", "after_create_invalidation_sent", "after_submitted_commit",
    ];
    for (const point of points) {
      it(`crash at ${point}: resumes to completed, asset deleted, exactly one invalidation`, async () => {
        const a = await insertAsset(pool, "ready");
        const r = await request(a.id);
        const jobId = r.kind === "created" ? r.job.id : "";
        const cf = fakeCloudFront();
        const s3 = { delete: async () => {} };
        let armed = true;
        const crashing = new DeletionWorker({
          store: repo, s3, cloudfront: cf.client, config, log: () => {},
          faultHook: (p) => { if (armed && p === point) { armed = false; throw new Error(`simulated crash at ${p}`); } },
        });
        const res = await crashing.runBatch();
        assert.equal(res.outcomes.error, 1, "the crash interrupted processing");
        const mid = (await repo.getJob(jobId))!;
        assert.ok(mid.leaseToken, "crashed worker's lease remains until it expires");
        const recovery = new DeletionWorker({ store: repo, s3, cloudfront: cf.client, config: { ...config, workerId: "recovery" }, log: () => {} });
        const final = await drain(recovery, cf, jobId);
        assert.equal(final.state, "completed");
        assert.ok(final.cdnCompletionConfirmedAt);
        assert.equal(cf.invalidations.size, 1, "exactly one invalidation");
        assert.equal((await pool.query(`SELECT status FROM media_assets WHERE id = $1`, [a.id])).rows[0].status, "deleted");
        const events = await repo.listEvents(jobId);
        assert.equal(events.at(-1)!.toState, "completed");
      });
    }

    it("legacy (pre-011) deleted asset: reconcile reuses Stage 5's CallerReference, so no duplicate invalidation", async () => {
      const a = await insertAsset(pool, "deleted");
      const deletedAt = (await pool.query(`SELECT deleted_at FROM media_assets WHERE id = $1`, [a.id])).rows[0].deleted_at as Date;
      const cf = fakeCloudFront();
      const ref = invalidationCallerReference(a.id, deletedAt);
      // Stage 5 already created this invalidation before 011 existed.
      await cf.client.send({ constructor: { name: "CreateInvalidationCommand" }, input: { InvalidationBatch: { CallerReference: ref, Paths: { Quantity: 2, Items: [`/${a.objectKey}`, `/${a.thumbnailKey}`] } } } } as never);
      const [cand] = await repo.legacyCandidates(null, 10);
      assert.equal(cand!.id, a.id);
      const job = (await repo.createLegacyJob(cand!, { distributionId: DIST, paths: [`/${a.objectKey}`, `/${a.thumbnailKey}`], callerReference: ref, maxAttempts: 10, worker: "reconcile" }))!;
      assert.equal(await repo.createLegacyJob(cand!, { distributionId: DIST, paths: [`/${a.objectKey}`], callerReference: ref, maxAttempts: 10, worker: "reconcile" }), null, "idempotent");
      const w = new DeletionWorker({ store: repo, s3: { delete: async () => {} }, cloudfront: cf.client, config, log: () => {} });
      const final = await drain(w, cf, job.id);
      assert.equal(final.state, "completed");
      assert.equal(cf.invalidations.size, 1);
    });
  });
});
