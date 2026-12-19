import { hostname } from "node:os";
import { z } from "zod";

/*
 * Crash-safe media deletion (Stage 6). Requires migration 011
 * (media_deletion_jobs + media_deletion_job_events) and is only used when
 * MEDIA_DELETION_JOBS_ENABLED=true.
 */

export const ACTIVE_STATES = ["pending_s3", "pending_invalidation", "submitting", "awaiting_completion"] as const;
export type ActiveState = (typeof ACTIVE_STATES)[number];
export type JobState = ActiveState | "completed" | "failed" | "cancelled";
export type ErrorClass = "retryable" | "permanent";

export interface DeletionJob {
  id: string;
  mediaAssetId: string;
  objectKey: string;
  thumbnailKey: string | null;
  distributionId: string | null;
  invalidationPaths: string[];
  callerReference: string;
  state: JobState;
  failedPhase: ActiveState | null;
  s3OriginalDeletedAt: Date | null;
  s3ThumbnailDeletedAt: Date | null;
  cloudfrontInvalidationId: string | null;
  submittedAt: Date | null;
  cdnCompletionConfirmedAt: Date | null;
  completedAt: Date | null;
  attempts: number;
  maxAttempts: number;
  manualRetries: number;
  nextAttemptAt: Date;
  leaseOwner: string | null;
  leaseToken: string | null;
  leaseExpiresAt: Date | null;
  lastErrorCode: string | null;
  lastErrorClass: ErrorClass | null;
  lastErrorMessage: string | null;
  lastErrorAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface JobEvent {
  id: number;
  jobId: string;
  at: Date;
  fromState: string | null;
  toState: string;
  attempt: number;
  worker: string | null;
  errorCode: string | null;
  errorClass: ErrorClass | null;
  message: string | null;
  detail: Record<string, unknown>;
}

export interface ClassifiedError {
  code: string;
  errorClass: ErrorClass;
  message: string;
}

const deletionEnvSchema = z.object({
  MEDIA_DELETION_JOBS_ENABLED: z.enum(["true", "false"]).default("false"),
  MEDIA_WORKER_ID: z.string().min(1).max(200).optional(),
  MEDIA_WORKER_BATCH_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  MEDIA_WORKER_LEASE_SECONDS: z.coerce.number().int().min(60).max(600).default(120),
  MEDIA_JOB_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(10),
  MEDIA_JOB_BACKOFF_BASE_SECONDS: z.coerce.number().int().min(1).max(3600).default(30),
  MEDIA_JOB_BACKOFF_MAX_SECONDS: z.coerce.number().int().min(1).max(86_400).default(3600),
  MEDIA_INVALIDATION_POLL_SECONDS: z.coerce.number().int().min(5).max(3600).default(30),
  MEDIA_INVALIDATION_MAX_WAIT_HOURS: z.coerce.number().min(0.01).max(168).default(24),
  MEDIA_DELETE_INLINE_BUDGET_MS: z.coerce.number().int().min(0).max(25_000).default(10_000),
});

export interface DeletionJobConfig {
  enabled: boolean;
  workerId: string;
  batchSize: number;
  leaseSeconds: number;
  maxAttempts: number;
  backoffBaseSeconds: number;
  backoffMaxSeconds: number;
  pollSeconds: number;
  maxWaitMs: number;
  inlineBudgetMs: number;
}

export function readDeletionJobConfig(env: NodeJS.ProcessEnv = process.env): DeletionJobConfig {
  const e = deletionEnvSchema.parse(env);
  return {
    enabled: e.MEDIA_DELETION_JOBS_ENABLED === "true",
    workerId: e.MEDIA_WORKER_ID ?? `${hostname()}-${process.pid}`,
    batchSize: e.MEDIA_WORKER_BATCH_SIZE,
    leaseSeconds: e.MEDIA_WORKER_LEASE_SECONDS,
    maxAttempts: e.MEDIA_JOB_MAX_ATTEMPTS,
    backoffBaseSeconds: e.MEDIA_JOB_BACKOFF_BASE_SECONDS,
    backoffMaxSeconds: Math.max(e.MEDIA_JOB_BACKOFF_MAX_SECONDS, e.MEDIA_JOB_BACKOFF_BASE_SECONDS),
    pollSeconds: e.MEDIA_INVALIDATION_POLL_SECONDS,
    maxWaitMs: e.MEDIA_INVALIDATION_MAX_WAIT_HOURS * 3_600_000,
    inlineBudgetMs: e.MEDIA_DELETE_INLINE_BUDGET_MS,
  };
}

/**
 * Delay before retry number `attempts` (1-based, after the failure was
 * counted): min(base * 2^(attempts-1), max), with +/-20% jitter.
 */
export function backoffMs(attempts: number, baseSeconds: number, maxSeconds: number, random: () => number = Math.random): number {
  const exp = Math.min(baseSeconds * 2 ** Math.max(0, attempts - 1), maxSeconds);
  const jitter = 0.8 + random() * 0.4;
  return Math.round(exp * jitter * 1000);
}

function errName(error: unknown): string {
  const e = (error ?? {}) as { name?: string; cause?: { name?: string } };
  // StorageError wraps the AWS error in `cause`.
  if (e.name === "StorageError" && e.cause?.name) return e.cause.name;
  return e.name ?? "";
}
function errStatus(error: unknown): number | undefined {
  const e = (error ?? {}) as { $metadata?: { httpStatusCode?: number }; cause?: { $metadata?: { httpStatusCode?: number } } };
  return e.$metadata?.httpStatusCode ?? e.cause?.$metadata?.httpStatusCode;
}
function short(error: unknown): string {
  const e = (error ?? {}) as { message?: string; cause?: { message?: string } };
  return String(e.cause?.message ?? e.message ?? error).slice(0, 1000);
}

export function classifyS3Error(error: unknown): ClassifiedError {
  const name = errName(error);
  const code = (error as { code?: string })?.code;
  if (code === "INVALID_KEY") return { code: "S3_INVALID_KEY", errorClass: "permanent", message: short(error) };
  if (name === "NoSuchBucket") return { code: "S3_NO_SUCH_BUCKET", errorClass: "permanent", message: short(error) };
  if (name === "AccessDenied" || errStatus(error) === 403) return { code: "S3_ACCESS_DENIED", errorClass: "retryable", message: short(error) };
  if (name === "SlowDown" || errStatus(error) === 503) return { code: "S3_THROTTLED", errorClass: "retryable", message: short(error) };
  return { code: "S3_ERROR", errorClass: "retryable", message: short(error) };
}

export function classifyCreateInvalidationError(error: unknown): ClassifiedError {
  const name = errName(error);
  const status = errStatus(error);
  if (name === "AccessDenied" || name === "AccessDeniedException" || status === 403) {
    return { code: "CF_ACCESS_DENIED", errorClass: "retryable", message: short(error) };
  }
  if (name === "TooManyInvalidationsInProgress" || name === "Throttling" || name === "ThrottlingException" || status === 429) {
    return { code: "CF_THROTTLED", errorClass: "retryable", message: short(error) };
  }
  if (name === "InvalidationBatchAlreadyExists") {
    return { code: "CF_BATCH_CONFLICT", errorClass: "permanent", message: short(error) };
  }
  if (["InvalidArgument", "NoSuchDistribution", "MissingBody", "InconsistentQuantities", "TooManyInvalidationPaths"].includes(name)) {
    return { code: "CF_INVALID_REQUEST", errorClass: "permanent", message: short(error) };
  }
  return { code: "CF_ERROR", errorClass: "retryable", message: short(error) };
}

export function classifyGetInvalidationError(error: unknown): ClassifiedError {
  const name = errName(error);
  const status = errStatus(error);
  if (name === "AccessDenied" || name === "AccessDeniedException" || status === 403) {
    return { code: "CF_STATUS_ACCESS_DENIED", errorClass: "retryable", message: short(error) };
  }
  if (name === "NoSuchInvalidation" || name === "NoSuchDistribution") {
    return { code: "CF_NO_SUCH_INVALIDATION", errorClass: "permanent", message: short(error) };
  }
  if (name === "Throttling" || name === "ThrottlingException" || status === 429) {
    return { code: "CF_THROTTLED", errorClass: "retryable", message: short(error) };
  }
  return { code: "CF_STATUS_ERROR", errorClass: "retryable", message: short(error) };
}
