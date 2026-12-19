import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { toPublicJob } from "../../src/storage/deletion/deletion-service.ts";
import {
  backoffMs,
  classifyCreateInvalidationError,
  classifyGetInvalidationError,
  classifyS3Error,
  type ClassifiedError,
  type DeletionJob,
  type DeletionJobConfig,
} from "../../src/storage/deletion/types.ts";
import { DeletionWorker, type DeletionJobStore, type FaultPoint } from "../../src/storage/deletion/worker.ts";
import { StorageError } from "../../src/storage/errors.ts";
import { accessDenied, fakeCloudFront } from "../storage/helpers.ts";

/*
 * Pure unit tests: in-memory job store with the same lease/fencing rules as
 * PgDeletionJobRepository, fake S3 and fake CloudFront (CallerReference
 * idempotency like the real API). No database, no AWS.
 */

const DIST = "E29N4LSMS5XIY0";
const config: DeletionJobConfig = {
  enabled: true,
  workerId: "unit-worker",
  batchSize: 10,
  leaseSeconds: 120,
  maxAttempts: 10,
  backoffBaseSeconds: 30,
  backoffMaxSeconds: 3600,
  pollSeconds: 30,
  maxWaitMs: 24 * 3_600_000,
  inlineBudgetMs: 10_000,
};

class SimulatedCrash extends Error {}

class MemoryStore implements DeletionJobStore {
  jobs = new Map<string, DeletionJob>();
  now = () => Date.now();

  add(overrides: Partial<DeletionJob> = {}): DeletionJob {
    const id = randomUUID();
    const key = `klientyora/media/2026/12/${randomUUID()}.avif`;
    const job: DeletionJob = {
      id, mediaAssetId: randomUUID(), objectKey: key, thumbnailKey: key.replace(".avif", "-thumb.avif"),
      distributionId: DIST, invalidationPaths: [`/${key}`, `/${key.replace(".avif", "-thumb.avif")}`],
      callerReference: `klientyora-media-${randomUUID()}`, state: "pending_s3", failedPhase: null,
      s3OriginalDeletedAt: null, s3ThumbnailDeletedAt: null, cloudfrontInvalidationId: null, submittedAt: null,
      cdnCompletionConfirmedAt: null, completedAt: null, attempts: 0, maxAttempts: 10, manualRetries: 0,
      nextAttemptAt: new Date(this.now() - 1000), leaseOwner: null, leaseToken: null, leaseExpiresAt: null,
      lastErrorCode: null, lastErrorClass: null, lastErrorMessage: null, lastErrorAt: null,
      createdAt: new Date(), updatedAt: new Date(), ...overrides,
    };
    this.jobs.set(id, job);
    return { ...job };
  }
  get(id: string) { return this.jobs.get(id)!; }
  expireLease(id: string) { const j = this.get(id); if (j.leaseToken) j.leaseExpiresAt = new Date(this.now() - 1); }
  makeDue(id: string) { this.get(id).nextAttemptAt = new Date(this.now() - 1); }

  private claimable(j: DeletionJob) {
    return ["pending_s3", "pending_invalidation", "submitting", "awaiting_completion"].includes(j.state)
      && (!j.leaseExpiresAt || j.leaseExpiresAt.getTime() < this.now());
  }
  private lease(j: DeletionJob, worker: string) {
    Object.assign(j, { leaseOwner: worker, leaseToken: randomUUID(), leaseExpiresAt: new Date(this.now() + 120_000) });
    return { ...j };
  }
  async claimDue(worker: string, limit: number, leaseSeconds = 120) {
    void leaseSeconds; // same signature as the real store; leases here are fixed at 120 s
    return [...this.jobs.values()].filter((j) => this.claimable(j) && j.nextAttemptAt.getTime() <= this.now()).slice(0, limit).map((j) => this.lease(j, worker));
  }
  async claimById(id: string, worker: string) {
    const j = this.jobs.get(id);
    return j && this.claimable(j) ? this.lease(j, worker) : null;
  }
  private fenced(job: DeletionJob, patch: Partial<DeletionJob>): DeletionJob | null {
    const j = this.jobs.get(job.id);
    if (!j || j.leaseToken !== job.leaseToken) return null;
    Object.assign(j, patch);
    return { ...j };
  }
  private release = { leaseOwner: null, leaseToken: null, leaseExpiresAt: null };
  async recordS3Deleted(job: DeletionJob, which: "original" | "thumbnail") {
    return this.fenced(job, which === "original" ? { s3OriginalDeletedAt: new Date() } : { s3ThumbnailDeletedAt: new Date() });
  }
  async finishS3Phase(job: DeletionJob) {
    return this.fenced(job, job.distributionId ? { state: "pending_invalidation" } : { state: "completed", completedAt: new Date(), ...this.release });
  }
  async markSubmitting(job: DeletionJob) { return this.fenced(job, { state: "submitting", submittedAt: job.submittedAt ?? new Date() }); }
  async recordSubmitted(job: DeletionJob, id: string) {
    const j = this.jobs.get(job.id);
    if (j?.cloudfrontInvalidationId && j.cloudfrontInvalidationId !== id) throw new Error("immutable invalidation id changed");
    return this.fenced(job, { state: "awaiting_completion", cloudfrontInvalidationId: id });
  }
  async deferPoll(job: DeletionJob, seconds: number) { return this.fenced(job, { nextAttemptAt: new Date(this.now() + seconds * 1000), ...this.release }); }
  async markCompleted(job: DeletionJob) {
    return this.fenced(job, { state: "completed", completedAt: new Date(), cdnCompletionConfirmedAt: job.distributionId ? new Date() : null, ...this.release });
  }
  async recordFailure(job: DeletionJob, err: ClassifiedError, retryInMs: number) {
    const attempts = job.attempts + 1;
    const exhausted = err.errorClass === "permanent" || attempts >= job.maxAttempts;
    return this.fenced(job, {
      attempts, lastErrorCode: err.code, lastErrorClass: err.errorClass, lastErrorMessage: err.message, lastErrorAt: new Date(), ...this.release,
      ...(exhausted ? { state: "failed", failedPhase: job.state as DeletionJob["failedPhase"] } : { nextAttemptAt: new Date(this.now() + retryInMs) }),
    });
  }
  async releaseLease(job: DeletionJob) { return this.fenced(job, this.release); }
}

function fakeS3() {
  const deleted: string[] = [];
  const failures: unknown[] = [];
  return {
    deleted,
    failures,
    s3: { async delete(key: string) { if (failures.length) throw failures.shift(); deleted.push(key); } },
  };
}

function setup(opts: { crashAt?: FaultPoint; cf?: ReturnType<typeof fakeCloudFront>; random?: () => number } = {}) {
  const store = new MemoryStore();
  const s3 = fakeS3();
  const cf = opts.cf ?? fakeCloudFront();
  let crashArmed = Boolean(opts.crashAt);
  const worker = (crash = true) =>
    new DeletionWorker({
      store, s3: s3.s3, cloudfront: cf.client, config, log: () => {}, random: opts.random ?? (() => 0.5),
      faultHook: (point) => {
        if (crash && crashArmed && point === opts.crashAt) { crashArmed = false; throw new SimulatedCrash(point); }
      },
    });
  return { store, s3, cf, worker };
}

async function runUntilSettled(store: MemoryStore, w: DeletionWorker, jobId: string, cf: ReturnType<typeof fakeCloudFront>, maxRounds = 10) {
  for (let i = 0; i < maxRounds; i++) {
    const j = store.get(jobId);
    if (["completed", "failed", "cancelled"].includes(j.state)) return j;
    if (j.state === "awaiting_completion" && j.cloudfrontInvalidationId) cf.complete(j.cloudfrontInvalidationId);
    store.makeDue(jobId);
    await w.runBatch();
  }
  return store.get(jobId);
}

describe("backoff and classification", () => {
  it("exponential backoff 30s,1m,2m,... capped at 1h, jitter within +/-20%", () => {
    const mid = (n: number) => backoffMs(n, 30, 3600, () => 0.5);
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(mid), [30, 60, 120, 240, 480, 960, 1920, 3600, 3600].map((s) => s * 1000));
    assert.equal(backoffMs(3, 30, 3600, () => 0), 120_000 * 0.8);
    assert.equal(backoffMs(3, 30, 3600, () => 1), 120_000 * 1.2);
  });
  it("classifies S3, CreateInvalidation and GetInvalidation errors", () => {
    const named = (name: string, status?: number) => Object.assign(new Error(name), { name, $metadata: { httpStatusCode: status } });
    assert.deepEqual(pick(classifyS3Error(new StorageError("UPSTREAM", "x", { cause: named("AccessDenied", 403) }))), ["S3_ACCESS_DENIED", "retryable"]);
    assert.deepEqual(pick(classifyS3Error(new StorageError("UPSTREAM", "x", { cause: named("NoSuchBucket", 404) }))), ["S3_NO_SUCH_BUCKET", "permanent"]);
    assert.deepEqual(pick(classifyS3Error(new StorageError("INVALID_KEY", "x"))), ["S3_INVALID_KEY", "permanent"]);
    assert.deepEqual(pick(classifyCreateInvalidationError(named("AccessDenied", 403))), ["CF_ACCESS_DENIED", "retryable"]);
    assert.deepEqual(pick(classifyCreateInvalidationError(named("TooManyInvalidationsInProgress", 400))), ["CF_THROTTLED", "retryable"]);
    assert.deepEqual(pick(classifyCreateInvalidationError(named("InvalidationBatchAlreadyExists", 409))), ["CF_BATCH_CONFLICT", "permanent"]);
    assert.deepEqual(pick(classifyCreateInvalidationError(named("NoSuchDistribution", 404))), ["CF_INVALID_REQUEST", "permanent"]);
    assert.deepEqual(pick(classifyGetInvalidationError(named("AccessDenied", 403))), ["CF_STATUS_ACCESS_DENIED", "retryable"]);
    assert.deepEqual(pick(classifyGetInvalidationError(named("NoSuchInvalidation", 404))), ["CF_NO_SUCH_INVALIDATION", "permanent"]);
  });
});
const pick = (c: ClassifiedError) => [c.code, c.errorClass];

describe("DeletionWorker state machine", () => {
  it("happy path: S3 both objects, one invalidation with exact paths, completed only after CloudFront confirms", async () => {
    const { store, s3, cf, worker } = setup();
    const job = store.add();
    const w = worker();
    const first = await w.runBatch();
    assert.equal(first.outcomes.waiting, 1, "InProgress must leave the job waiting");
    let j = store.get(job.id);
    assert.equal(j.state, "awaiting_completion");
    assert.equal(j.cdnCompletionConfirmedAt, null);
    assert.deepEqual(s3.deleted, [job.objectKey, job.thumbnailKey]);
    assert.equal(cf.invalidations.size, 1);
    const create = cf.calls.find((c) => c.command === "CreateInvalidationCommand")!;
    const batch = create.input.InvalidationBatch as { CallerReference: string; Paths: { Items: string[] } };
    assert.deepEqual(batch.Paths.Items, job.invalidationPaths);
    assert.equal(batch.CallerReference, job.callerReference);

    cf.complete(j.cloudfrontInvalidationId!);
    store.makeDue(job.id);
    await w.runBatch();
    j = store.get(job.id);
    assert.equal(j.state, "completed");
    assert.ok(j.cdnCompletionConfirmedAt);
    assert.equal(toPublicJob(j).cdnCacheCleared, true);
  });

  it("without a distribution the job completes after S3 and never calls CloudFront", async () => {
    const { store, cf, worker } = setup();
    const job = store.add({ distributionId: null, invalidationPaths: [] });
    await worker().runBatch();
    assert.equal(store.get(job.id).state, "completed");
    assert.equal(cf.calls.length, 0);
    assert.equal(toPublicJob(store.get(job.id)).cdnCacheCleared, false);
  });

  const crashPoints: FaultPoint[] = [
    "after_s3_original", "after_s3_thumbnail", "before_s3_phase_commit", "after_s3_phase_commit",
    "after_submitting_commit", "after_create_invalidation_sent", "after_submitted_commit",
  ];
  for (const point of crashPoints) {
    it(`recovers from a crash at ${point}: completes with exactly one invalidation`, async () => {
      const { store, s3, cf, worker } = setup({ crashAt: point });
      const job = store.add();
      await assert.rejects(worker().processJob((await store.claimDue("w1", 1, 120))[0]!), SimulatedCrash);
      assert.ok(store.get(job.id).leaseToken, "crashed worker still holds the lease");
      // A second worker cannot take it until the lease expires.
      assert.equal((await store.claimDue("w2", 10, 120)).length, 0);
      store.expireLease(job.id);
      const final = await runUntilSettled(store, worker(false), job.id, cf);
      assert.equal(final.state, "completed");
      assert.equal(cf.invalidations.size, 1, "no duplicate invalidation");
      assert.ok(final.cdnCompletionConfirmedAt);
      assert.ok(s3.deleted.includes(job.objectKey) && s3.deleted.includes(job.thumbnailKey!));
    });
  }

  it("crash after CloudFront accepted (ID not recorded): the resend returns the SAME invalidation ID", async () => {
    const { store, cf, worker } = setup({ crashAt: "after_create_invalidation_sent" });
    const job = store.add();
    await assert.rejects(worker().runBatch().then((r) => { if (r.outcomes.error) throw new SimulatedCrash("x"); }), SimulatedCrash);
    assert.equal(store.get(job.id).state, "submitting");
    assert.equal(store.get(job.id).cloudfrontInvalidationId, null);
    const firstId = [...cf.invalidations.values()][0]!.id;
    store.expireLease(job.id);
    await worker(false).runBatch();
    assert.equal(store.get(job.id).cloudfrontInvalidationId, firstId);
    assert.equal(cf.calls.filter((c) => c.command === "CreateInvalidationCommand").length, 2, "sent twice");
    assert.equal(cf.invalidations.size, 1, "but only one invalidation exists");
  });

  it("GetInvalidation denied: never completed; retries with backoff, then failed after 10 attempts", async () => {
    const { store, cf, worker } = setup();
    const job = store.add();
    const w = worker();
    await w.runBatch(); // -> awaiting_completion
    cf.failures.set("GetInvalidationCommand", accessDenied("cloudfront:GetInvalidation"));
    for (let i = 0; i < 12; i++) { store.makeDue(job.id); await w.runBatch(); }
    const j = store.get(job.id);
    assert.equal(j.state, "failed");
    assert.equal(j.failedPhase, "awaiting_completion");
    assert.equal(j.attempts, 10);
    assert.equal(j.lastErrorCode, "CF_STATUS_ACCESS_DENIED");
    assert.equal(j.cdnCompletionConfirmedAt, null);
    assert.equal(toPublicJob(j).cdnCacheCleared, false);
  });

  it("retryable error reschedules with backoff and keeps the classification", async () => {
    const { store, cf, worker } = setup();
    const job = store.add();
    cf.failures.set("CreateInvalidationCommand", Object.assign(new Error("slow"), { name: "TooManyInvalidationsInProgress" }));
    const before = Date.now();
    await worker().runBatch();
    const j = store.get(job.id);
    assert.equal(j.state, "submitting");
    assert.equal(j.attempts, 1);
    assert.equal(j.lastErrorCode, "CF_THROTTLED");
    assert.equal(j.lastErrorClass, "retryable");
    assert.ok(j.nextAttemptAt.getTime() >= before + 29_000, "about 30 s backoff");
    assert.equal(j.leaseToken, null, "lease released");
  });

  it("permanent error (batch conflict) fails immediately without using all attempts", async () => {
    const { store, cf, worker } = setup();
    const job = store.add();
    cf.failures.set("CreateInvalidationCommand", Object.assign(new Error("exists"), { name: "InvalidationBatchAlreadyExists" }));
    await worker().runBatch();
    const j = store.get(job.id);
    assert.equal(j.state, "failed");
    assert.equal(j.attempts, 1);
    assert.equal(j.lastErrorClass, "permanent");
  });

  it("S3 failure on the thumbnail keeps the original's progress and retries only what is left", async () => {
    const { store, s3, worker } = setup();
    const job = store.add();
    const w = worker();
    let thumbFailed = false;
    s3.s3.delete = async (key: string) => {
      if (key === job.thumbnailKey && !thumbFailed) {
        thumbFailed = true;
        throw new StorageError("UPSTREAM", "x", { cause: Object.assign(new Error("down"), { name: "InternalError", $metadata: { httpStatusCode: 500 } }) });
      }
      s3.deleted.push(key);
    };
    await w.runBatch();
    let j = store.get(job.id);
    assert.equal(j.state, "pending_s3");
    assert.ok(j.s3OriginalDeletedAt);
    assert.equal(j.s3ThumbnailDeletedAt, null);
    assert.equal(j.lastErrorCode, "S3_ERROR");
    store.makeDue(job.id);
    await w.runBatch();
    j = store.get(job.id);
    assert.equal(s3.deleted.filter((k) => k === job.objectKey).length, 1, "original not deleted twice");
    assert.equal(j.state, "awaiting_completion");
  });

  it("fencing: a worker whose lease was taken over cannot write", async () => {
    const { store, worker } = setup();
    const job = store.add();
    const [stale] = await store.claimDue("w1", 1, 120);
    store.expireLease(job.id);
    const [fresh] = await store.claimDue("w2", 1, 120);
    assert.ok(fresh && fresh.leaseToken !== stale!.leaseToken);
    const r = await worker().processJob(stale!);
    assert.equal(r.outcome, "lease_lost");
    assert.equal(store.get(job.id).leaseOwner, "w2");
  });

  it("budget 0 / shutdown releases the lease without doing work", async () => {
    const { store, s3, worker } = setup();
    store.add();
    store.add();
    const r = await worker().runBatch({ shouldStop: () => true });
    assert.equal(r.outcomes.released, 2);
    assert.equal(s3.deleted.length, 0);
    assert.ok([...store.jobs.values()].every((j) => j.leaseToken === null));
  });

  it("completion timeout fails the job permanently instead of waiting forever", async () => {
    const { store, worker } = setup();
    const job = store.add({ state: "awaiting_completion", cloudfrontInvalidationId: "I1", submittedAt: new Date(Date.now() - 25 * 3_600_000) });
    await worker().runBatch();
    const j = store.get(job.id);
    assert.equal(j.state, "failed");
    assert.equal(j.lastErrorCode, "COMPLETION_TIMEOUT");
  });
});

describe("isStorageError across bundled copies of the class", () => {
  it("recognises a StorageError from another module copy by shape, and rejects look-alikes", async () => {
    const { isStorageError } = await import("../../src/storage/errors.ts");
    // Simulate an error created by a second copy of the class (different identity, same shape).
    class StorageErrorCopy extends Error { code = "NOT_FOUND"; status = 404; constructor(m: string) { super(m); this.name = "StorageError"; } }
    assert.equal(isStorageError(new StorageErrorCopy("Media not found.")), true);
    assert.equal(isStorageError(new StorageError("NOT_FOUND", "x")), true);
    const wrongStatus = Object.assign(new Error("x"), { name: "StorageError", code: "NOT_FOUND", status: 200 });
    const unknownCode = Object.assign(new Error("x"), { name: "StorageError", code: "HACKED", status: 404 });
    const plain = Object.assign(new Error("x"), { code: "NOT_FOUND", status: 404 });
    assert.equal(isStorageError(wrongStatus), false);
    assert.equal(isStorageError(unknownCode), false);
    assert.equal(isStorageError(plain), false);
    assert.equal(isStorageError({ name: "StorageError", code: "NOT_FOUND", status: 404 }), false, "non-Error objects rejected");
  });
});
