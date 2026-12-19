import { randomUUID } from "node:crypto";
import { StorageError } from "../errors.ts";
import { isUuid } from "../media-repository.ts";
import type { PgDeletionJobRepository } from "./job-repository.ts";
import type { DeletionJob, DeletionJobConfig } from "./types.ts";
import { jsonLogger, type DeletionWorker, type JobLogger } from "./worker.ts";

/*
 * API facade for crash-safe deletion (only when MEDIA_DELETION_JOBS_ENABLED=true).
 *   DELETE -> transaction A (asset 'deleting' + job), then a bounded inline
 *             run of the job; the maintenance worker finishes the rest.
 *   GET    -> current job state.
 * Never reports the CDN as cleared before CloudFront confirmed Completed.
 */

export interface PublicDeletionJob {
  jobId: string;
  assetId: string;
  state: DeletionJob["state"];
  s3: { originalDeleted: boolean; thumbnailDeleted: boolean | null };
  cdn: {
    configured: boolean;
    invalidationId: string | null;
    submittedAt: string | null;
    completionConfirmedAt: string | null;
  };
  /** True only when S3 is done and (no CDN, or CloudFront confirmed Completed). */
  cdnCacheCleared: boolean;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string | null;
  lastError: { code: string; class: string | null } | null;
  createdAt: string;
  completedAt: string | null;
}

export function toPublicJob(job: DeletionJob): PublicDeletionJob {
  const active = !["completed", "failed", "cancelled"].includes(job.state);
  return {
    jobId: job.id,
    assetId: job.mediaAssetId,
    state: job.state,
    s3: {
      originalDeleted: Boolean(job.s3OriginalDeletedAt) || ["pending_invalidation", "submitting", "awaiting_completion", "completed"].includes(job.state),
      thumbnailDeleted: job.thumbnailKey
        ? Boolean(job.s3ThumbnailDeletedAt) || ["pending_invalidation", "submitting", "awaiting_completion", "completed"].includes(job.state)
        : null,
    },
    cdn: {
      configured: Boolean(job.distributionId),
      invalidationId: job.cloudfrontInvalidationId,
      submittedAt: job.submittedAt?.toISOString() ?? null,
      completionConfirmedAt: job.cdnCompletionConfirmedAt?.toISOString() ?? null,
    },
    cdnCacheCleared: job.state === "completed" && Boolean(job.distributionId) && Boolean(job.cdnCompletionConfirmedAt),
    attempts: job.attempts,
    maxAttempts: job.maxAttempts,
    nextAttemptAt: active ? job.nextAttemptAt.toISOString() : null,
    // Codes only: raw AWS messages can contain ARNs.
    lastError: job.lastErrorCode ? { code: job.lastErrorCode, class: job.lastErrorClass } : null,
    createdAt: job.createdAt.toISOString(),
    completedAt: job.completedAt?.toISOString() ?? null,
  };
}

export function describeJob(job: PublicDeletionJob): string {
  switch (job.state) {
    case "completed":
      return job.cdn.configured
        ? "Deleted from storage and CloudFront confirmed the cache invalidation is complete."
        : "Deleted from storage. No CDN invalidation is configured.";
    case "pending_s3":
      return "Deletion accepted; removing files from storage. It will finish automatically.";
    case "pending_invalidation":
    case "submitting":
      return "Deleted from storage. Requesting CDN cache invalidation; the old URL may still serve the image for a few minutes.";
    case "awaiting_completion":
      return "Deleted from storage. CDN cache invalidation in progress; the old URL may still serve the image until it completes.";
    case "failed":
      return "Deletion did not finish after automatic retries. An operator must review and retry it; the CDN may still serve the image.";
    case "cancelled":
      return "Deletion job was cancelled by an operator.";
  }
}

export class MediaDeletionService {
  private readonly repo: PgDeletionJobRepository;
  private readonly worker: DeletionWorker;
  private readonly config: DeletionJobConfig;
  private readonly distributionId: string | null;
  private readonly pathsFor: (keys: (string | null)[]) => string[];
  private readonly log: JobLogger;

  constructor(deps: {
    repo: PgDeletionJobRepository;
    worker: DeletionWorker;
    config: DeletionJobConfig;
    distributionId: string | null;
    pathsFor: (keys: (string | null)[]) => string[];
    log?: JobLogger;
  }) {
    this.repo = deps.repo;
    this.worker = deps.worker;
    this.config = deps.config;
    this.distributionId = deps.distributionId;
    this.pathsFor = deps.pathsFor;
    this.log = deps.log ?? jsonLogger;
  }

  async requestDelete(assetId: string): Promise<{ job: PublicDeletionJob; created: boolean }> {
    if (!isUuid(assetId)) throw new StorageError("NOT_FOUND", "Media not found.");
    const result = await this.repo.requestDeletion(assetId, {
      distributionId: this.distributionId,
      pathsFor: this.pathsFor,
      callerReference: `klientyora-media-${randomUUID()}`,
      maxAttempts: this.config.maxAttempts,
      worker: this.config.workerId,
    });
    if (result.kind === "not_found" || result.kind === "legacy_deleted") {
      throw new StorageError("NOT_FOUND", "Media not found.");
    }
    let job = result.job;
    if (this.config.inlineBudgetMs > 0 && !["completed", "failed", "cancelled"].includes(job.state)) {
      try {
        const ran = await this.worker.processById(job.id, this.config.inlineBudgetMs);
        if (ran) job = ran.job;
      } catch (error) {
        // The job is persisted; the maintenance worker resumes it after the lease expires.
        this.log("error", "inline_processing_error", {
          job_id: job.id,
          asset_id: assetId,
          error: error instanceof Error ? error.message.slice(0, 300) : String(error),
        });
      }
      job = (await this.repo.getJob(job.id)) ?? job;
    }
    return { job: toPublicJob(job), created: result.kind === "created" };
  }

  async status(assetId: string): Promise<PublicDeletionJob> {
    if (!isUuid(assetId)) throw new StorageError("NOT_FOUND", "No deletion job for this media.");
    const job = await this.repo.latestJobForAsset(assetId);
    if (!job) throw new StorageError("NOT_FOUND", "No deletion job for this media.");
    return toPublicJob(job);
  }
}
