import { CreateInvalidationCommand, GetInvalidationCommand } from "@aws-sdk/client-cloudfront";
import type { CloudFrontSender } from "../cdn-invalidator.ts";
import {
  backoffMs,
  classifyCreateInvalidationError,
  classifyGetInvalidationError,
  classifyS3Error,
  type ClassifiedError,
  type DeletionJob,
  type DeletionJobConfig,
} from "./types.ts";

/*
 * Deletion job state machine (Stage 6). Runs one claimed job forward as far
 * as it can, then stops at a waiting point, a terminal state, the time
 * budget, a shutdown request, or a lost lease.
 *
 *   pending_s3           delete original + thumbnail (idempotent), then tx B
 *   pending_invalidation commit 'submitting' BEFORE any network call
 *   submitting           CreateInvalidation with the stored CallerReference;
 *                        a resend returns the SAME invalidation
 *   awaiting_completion  GetInvalidation; only "Completed" completes the job
 */

export interface DeletionJobStore {
  claimDue(worker: string, limit: number, leaseSeconds: number): Promise<DeletionJob[]>;
  claimById(jobId: string, worker: string, leaseSeconds: number): Promise<DeletionJob | null>;
  recordS3Deleted(job: DeletionJob, which: "original" | "thumbnail"): Promise<DeletionJob | null>;
  finishS3Phase(job: DeletionJob): Promise<DeletionJob | null>;
  markSubmitting(job: DeletionJob): Promise<DeletionJob | null>;
  recordSubmitted(job: DeletionJob, invalidationId: string, cfStatus: string | undefined): Promise<DeletionJob | null>;
  deferPoll(job: DeletionJob, seconds: number): Promise<DeletionJob | null>;
  markCompleted(job: DeletionJob): Promise<DeletionJob | null>;
  recordFailure(job: DeletionJob, err: ClassifiedError, retryInMs: number): Promise<DeletionJob | null>;
  releaseLease(job: DeletionJob): Promise<DeletionJob | null>;
}

export interface S3Deleter {
  delete(key: string): Promise<void>;
}

/** Points where tests inject a crash (by throwing). Never used in production. */
export type FaultPoint =
  | "after_s3_original"
  | "after_s3_thumbnail"
  | "before_s3_phase_commit"
  | "after_s3_phase_commit"
  | "after_submitting_commit"
  | "after_create_invalidation_sent"
  | "after_submitted_commit";

export type JobLogger = (level: "info" | "warn" | "error", event: string, fields: Record<string, unknown>) => void;

export const jsonLogger: JobLogger = (level, event, fields) => {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
};

export type JobOutcome = "completed" | "waiting" | "retry_scheduled" | "failed" | "released" | "lease_lost";

export interface ProcessOptions {
  deadline?: number;
  shouldStop?: () => boolean;
}

export interface BatchResult {
  claimed: number;
  outcomes: Record<JobOutcome | "error", number>;
}

const TERMINAL = new Set(["completed", "failed", "cancelled"]);

export class DeletionWorker {
  private readonly store: DeletionJobStore;
  private readonly s3: S3Deleter;
  private readonly cloudfront: CloudFrontSender | null;
  private readonly config: DeletionJobConfig;
  private readonly log: JobLogger;
  private readonly faultHook?: (point: FaultPoint, job: DeletionJob) => void | Promise<void>;
  private readonly random: () => number;

  constructor(deps: {
    store: DeletionJobStore;
    s3: S3Deleter;
    cloudfront: CloudFrontSender | null;
    config: DeletionJobConfig;
    log?: JobLogger;
    faultHook?: (point: FaultPoint, job: DeletionJob) => void | Promise<void>;
    random?: () => number;
  }) {
    this.store = deps.store;
    this.s3 = deps.s3;
    this.cloudfront = deps.cloudfront;
    this.config = deps.config;
    this.log = deps.log ?? jsonLogger;
    this.faultHook = deps.faultHook;
    this.random = deps.random ?? Math.random;
  }

  get workerId(): string {
    return this.config.workerId;
  }

  private async hook(point: FaultPoint, job: DeletionJob): Promise<void> {
    if (this.faultHook) await this.faultHook(point, job);
  }

  private fields(job: DeletionJob, extra: Record<string, unknown> = {}): Record<string, unknown> {
    return { worker: this.config.workerId, job_id: job.id, asset_id: job.mediaAssetId, state: job.state, attempt: job.attempts, ...extra };
  }

  private async fail(job: DeletionJob, err: ClassifiedError): Promise<JobOutcome> {
    const delay = backoffMs(job.attempts + 1, this.config.backoffBaseSeconds, this.config.backoffMaxSeconds, this.random);
    const updated = await this.store.recordFailure(job, err, delay);
    if (!updated) {
      this.log("warn", "lease_lost", this.fields(job, { during: "record_failure" }));
      return "lease_lost";
    }
    const failed = updated.state === "failed";
    this.log(failed ? "error" : "warn", failed ? "job_failed" : "job_retry_scheduled", this.fields(job, {
      error_code: err.code,
      error_class: err.errorClass,
      attempts: updated.attempts,
      max_attempts: updated.maxAttempts,
      retry_in_ms: failed ? null : delay,
    }));
    return failed ? "failed" : "retry_scheduled";
  }

  /** Advances one leased job. Errors thrown by the store (DB down) propagate; the lease then expires and another run resumes. */
  async processJob(claimed: DeletionJob, options: ProcessOptions = {}): Promise<{ outcome: JobOutcome; job: DeletionJob }> {
    const deadline = options.deadline ?? Number.POSITIVE_INFINITY;
    let job: DeletionJob = claimed;
    const lost = (during: string): { outcome: JobOutcome; job: DeletionJob } => {
      this.log("warn", "lease_lost", this.fields(job, { during }));
      return { outcome: "lease_lost", job };
    };

    for (;;) {
      if (TERMINAL.has(job.state)) {
        return { outcome: job.state === "completed" ? "completed" : "failed", job };
      }
      if (options.shouldStop?.() || Date.now() > deadline) {
        await this.store.releaseLease(job);
        this.log("info", "job_released", this.fields(job, { reason: options.shouldStop?.() ? "shutdown" : "budget" }));
        return { outcome: "released", job };
      }

      switch (job.state) {
        case "pending_s3": {
          if (!job.s3OriginalDeletedAt) {
            try {
              await this.s3.delete(job.objectKey);
            } catch (error) {
              return { outcome: await this.fail(job, classifyS3Error(error)), job };
            }
            await this.hook("after_s3_original", job);
            const next = await this.store.recordS3Deleted(job, "original");
            if (!next) return lost("record_s3_original");
            job = next;
          }
          if (job.thumbnailKey && !job.s3ThumbnailDeletedAt) {
            try {
              await this.s3.delete(job.thumbnailKey);
            } catch (error) {
              return { outcome: await this.fail(job, classifyS3Error(error)), job };
            }
            await this.hook("after_s3_thumbnail", job);
            const next = await this.store.recordS3Deleted(job, "thumbnail");
            if (!next) return lost("record_s3_thumbnail");
            job = next;
          }
          await this.hook("before_s3_phase_commit", job);
          const next = await this.store.finishS3Phase(job);
          if (!next) return lost("finish_s3_phase");
          this.log("info", "s3_phase_done", this.fields(next, { from: "pending_s3" }));
          job = next;
          await this.hook("after_s3_phase_commit", job);
          break;
        }

        case "pending_invalidation": {
          const next = await this.store.markSubmitting(job);
          if (!next) return lost("mark_submitting");
          job = next;
          await this.hook("after_submitting_commit", job);
          break;
        }

        case "submitting": {
          if (!this.cloudfront || !job.distributionId) {
            return { outcome: await this.fail(job, { code: "CF_NOT_CONFIGURED", errorClass: "retryable", message: "No CloudFront client configured for a job that needs invalidation." }), job };
          }
          let out: { Invalidation?: { Id?: string; Status?: string } };
          try {
            out = (await this.cloudfront.send(
              new CreateInvalidationCommand({
                DistributionId: job.distributionId,
                InvalidationBatch: {
                  CallerReference: job.callerReference,
                  Paths: { Quantity: job.invalidationPaths.length, Items: job.invalidationPaths },
                },
              })
            )) as typeof out;
          } catch (error) {
            return { outcome: await this.fail(job, classifyCreateInvalidationError(error)), job };
          }
          const id = out.Invalidation?.Id;
          if (!id) {
            return { outcome: await this.fail(job, { code: "CF_NO_ID", errorClass: "retryable", message: "CreateInvalidation returned no ID." }), job };
          }
          await this.hook("after_create_invalidation_sent", job);
          const next = await this.store.recordSubmitted(job, id, out.Invalidation?.Status);
          if (!next) return lost("record_submitted");
          this.log("info", "invalidation_submitted", this.fields(next, { invalidation_id: id, cf_status: out.Invalidation?.Status ?? null }));
          job = next;
          await this.hook("after_submitted_commit", job);
          break;
        }

        case "awaiting_completion": {
          if (job.submittedAt && Date.now() - job.submittedAt.getTime() > this.config.maxWaitMs) {
            return {
              outcome: await this.fail(job, { code: "COMPLETION_TIMEOUT", errorClass: "permanent", message: "Invalidation not confirmed Completed within the maximum wait." }),
              job,
            };
          }
          if (!this.cloudfront || !job.distributionId || !job.cloudfrontInvalidationId) {
            return { outcome: await this.fail(job, { code: "CF_NOT_CONFIGURED", errorClass: "retryable", message: "No CloudFront client configured." }), job };
          }
          let status: string | undefined;
          try {
            const out = (await this.cloudfront.send(
              new GetInvalidationCommand({ DistributionId: job.distributionId, Id: job.cloudfrontInvalidationId })
            )) as { Invalidation?: { Status?: string } };
            status = out.Invalidation?.Status;
          } catch (error) {
            return { outcome: await this.fail(job, classifyGetInvalidationError(error)), job };
          }
          if (status === "Completed") {
            const done = await this.store.markCompleted(job);
            if (!done) return lost("mark_completed");
            this.log("info", "job_completed", this.fields(done, { invalidation_id: job.cloudfrontInvalidationId }));
            return { outcome: "completed", job: done };
          }
          const waiting = await this.store.deferPoll(job, this.config.pollSeconds);
          if (!waiting) return lost("defer_poll");
          this.log("info", "invalidation_in_progress", this.fields(job, { cf_status: status ?? null, poll_in_s: this.config.pollSeconds }));
          return { outcome: "waiting", job: waiting };
        }

        default:
          return { outcome: "failed", job };
      }
    }
  }

  /** Claims and processes one bounded batch. */
  async runBatch(options: { limit?: number; deadline?: number; shouldStop?: () => boolean } = {}): Promise<BatchResult> {
    const outcomes: BatchResult["outcomes"] = { completed: 0, waiting: 0, retry_scheduled: 0, failed: 0, released: 0, lease_lost: 0, error: 0 };
    const jobs = await this.store.claimDue(this.config.workerId, options.limit ?? this.config.batchSize, this.config.leaseSeconds);
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i]!;
      if (options.shouldStop?.() || Date.now() > (options.deadline ?? Number.POSITIVE_INFINITY)) {
        // Hand back everything not started yet.
        for (const rest of jobs.slice(i)) {
          await this.store.releaseLease(rest).catch(() => null);
          outcomes.released += 1;
        }
        this.log("info", "batch_stopped", { worker: this.config.workerId, released: jobs.length - i });
        break;
      }
      try {
        const { outcome } = await this.processJob(job, options);
        outcomes[outcome] += 1;
      } catch (error) {
        outcomes.error += 1;
        this.log("error", "job_step_error", this.fields(job, { error: error instanceof Error ? error.message.slice(0, 300) : String(error), note: "lease will expire; job resumes on a later run" }));
      }
    }
    return { claimed: jobs.length, outcomes };
  }

  /** Inline processing of one job (API request path). Returns null if another worker holds it. */
  async processById(jobId: string, budgetMs: number): Promise<{ outcome: JobOutcome; job: DeletionJob } | null> {
    const job = await this.store.claimById(jobId, this.config.workerId, this.config.leaseSeconds);
    if (!job) return null;
    return this.processJob(job, { deadline: Date.now() + budgetMs });
  }
}
