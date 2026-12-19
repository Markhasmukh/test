import { CloudFrontClient, CreateInvalidationCommand, GetInvalidationCommand } from "@aws-sdk/client-cloudfront";
import { createHash } from "node:crypto";
import type { StorageConfig } from "./config.ts";
import { buildCdnUrl } from "./cdn.ts";
import { assertManagedKey } from "./keys.ts";
import { AWS_TIMEOUT_CONFIG, consoleLogger, createAwsRequestHandler, describeAwsError, type StorageLogger } from "./s3-storage.ts";

/*
 * CloudFront cache invalidation for deleted media.
 *
 * - Only the exact paths of the given objects are invalidated, never "/*".
 * - CloudFront invalidations are asynchronous: CreateInvalidation answers
 *   "InProgress" and edges drop the cached copy within a few minutes. A
 *   created invalidation is reported as "requested", never as "complete".
 * - Retry safety: the CallerReference is derived from the asset and its
 *   deletion time, so retrying the same deletion sends the same reference and
 *   CloudFront returns the existing invalidation instead of creating a new one.
 *
 * IAM: cloudfront:CreateInvalidation on the distribution. Status polling
 * (getStatus / waitForCompletion) additionally needs cloudfront:GetInvalidation;
 * without it the status is reported as "unknown", not as finished.
 */

export type InvalidationFailureCode = "ACCESS_DENIED" | "THROTTLED" | "BATCH_CONFLICT" | "INVALID_REQUEST" | "ERROR";

export type InvalidationOutcome =
  | { status: "not_configured"; paths: string[] }
  | {
      status: "requested";
      invalidationId: string;
      /** CloudFront's own status at creation time; almost always "InProgress". */
      invalidationStatus: string;
      paths: string[];
      callerReference: string;
    }
  | { status: "failed"; code: InvalidationFailureCode; message: string; paths: string[]; callerReference: string };

export type InvalidationStatus = "InProgress" | "Completed" | "unknown";

export interface CloudFrontSender {
  send(command: unknown): Promise<unknown>;
}

export type InvalidatorConfig = Pick<StorageConfig, "cdnBaseUrl" | "cdnStripPrefix" | "prefix"> & {
  distributionId: string;
};

const DISTRIBUTION_ID = /^E[A-Z0-9]{8,20}$/;

export function isValidDistributionId(value: string): boolean {
  return DISTRIBUTION_ID.test(value);
}

/**
 * Stable per deletion: same asset + same deletion time -> same reference
 * (safe retries); a different deletion -> a new reference.
 */
export function invalidationCallerReference(assetId: string, deletedAt: Date): string {
  const digest = createHash("sha256").update(`${assetId}:${deletedAt.toISOString()}`).digest("hex").slice(0, 32);
  return `klientyora-media-${digest}`;
}

export function createCloudFrontClient(): CloudFrontClient {
  // CloudFront is a global service; its API lives in us-east-1.
  return new CloudFrontClient({
    region: "us-east-1",
    maxAttempts: AWS_TIMEOUT_CONFIG.maxAttempts,
    retryMode: AWS_TIMEOUT_CONFIG.retryMode,
    requestHandler: createAwsRequestHandler(),
  });
}

function classify(error: unknown): { code: InvalidationFailureCode; message: string } {
  const e = (error ?? {}) as { name?: string; message?: string; $metadata?: { httpStatusCode?: number } };
  const name = e.name ?? "";
  if (name === "AccessDenied" || name === "AccessDeniedException" || e.$metadata?.httpStatusCode === 403) {
    return { code: "ACCESS_DENIED", message: "Not allowed to invalidate the CDN cache (missing cloudfront:CreateInvalidation)." };
  }
  if (name === "TooManyInvalidationsInProgress" || name === "Throttling" || name === "ThrottlingException" || e.$metadata?.httpStatusCode === 429) {
    return { code: "THROTTLED", message: "CloudFront is throttling invalidations; retry the delete later." };
  }
  if (name === "TimeoutError" || name === "AbortError" || name === "RequestTimeout") {
    return { code: "ERROR", message: "CloudFront invalidation timed out; retry the delete to safely reuse the same reference." };
  }
  if (name === "InvalidationBatchAlreadyExists") {
    return { code: "BATCH_CONFLICT", message: "An invalidation with this reference but different paths already exists." };
  }
  if (name === "InvalidArgument" || name === "NoSuchDistribution" || name === "MissingBody") {
    return { code: "INVALID_REQUEST", message: `CloudFront rejected the invalidation (${name}).` };
  }
  return { code: "ERROR", message: "The CDN cache invalidation failed." };
}

export class CdnInvalidator {
  readonly config: InvalidatorConfig;
  private readonly client: CloudFrontSender;
  private readonly logger: StorageLogger;

  constructor(config: InvalidatorConfig, client: CloudFrontSender = createCloudFrontClient(), logger: StorageLogger = consoleLogger) {
    if (!isValidDistributionId(config.distributionId)) {
      throw new Error("Invalid CloudFront distribution ID.");
    }
    this.config = config;
    this.client = client;
    this.logger = logger;
  }

  /** Exact, URL-path form of each managed key as served by the CDN. Never a wildcard. */
  pathsFor(keys: readonly (string | null | undefined)[]): string[] {
    const paths = new Set<string>();
    for (const key of keys) {
      if (!key) continue;
      assertManagedKey(this.config.prefix, key);
      const url = buildCdnUrl(key, this.config);
      let path: string;
      if (url) {
        path = new URL(url).pathname;
      } else {
        const relative = this.config.cdnStripPrefix && key.startsWith(this.config.prefix) ? key.slice(this.config.prefix.length) : key;
        path = `/${relative}`;
      }
      if (!path.startsWith("/") || path.includes("*") || path === "/") {
        throw new Error(`Refusing unsafe invalidation path: ${path}`);
      }
      paths.add(path);
    }
    return [...paths];
  }

  async invalidate(keys: readonly (string | null | undefined)[], callerReference: string): Promise<InvalidationOutcome> {
    const paths = this.pathsFor(keys);
    if (paths.length === 0) return { status: "not_configured", paths };
    try {
      const out = (await this.client.send(
        new CreateInvalidationCommand({
          DistributionId: this.config.distributionId,
          InvalidationBatch: { CallerReference: callerReference, Paths: { Quantity: paths.length, Items: paths } },
        })
      )) as { Invalidation?: { Id?: string; Status?: string } };
      const id = out.Invalidation?.Id;
      if (!id) throw Object.assign(new Error("CreateInvalidation returned no invalidation ID."), { name: "MissingInvalidationId" });
      this.logger.info("cdn invalidation requested", { invalidationId: id, status: out.Invalidation?.Status, paths });
      return { status: "requested", invalidationId: id, invalidationStatus: out.Invalidation?.Status ?? "InProgress", paths, callerReference };
    } catch (error) {
      const { code, message } = classify(error);
      this.logger.error("cdn invalidation failed", { paths, code, ...describeAwsError(error) });
      return { status: "failed", code, message, paths, callerReference };
    }
  }

  /** Current status. Returns "unknown" (never "Completed") when it can't be read. */
  async getStatus(invalidationId: string): Promise<InvalidationStatus> {
    try {
      const out = (await this.client.send(
        new GetInvalidationCommand({ DistributionId: this.config.distributionId, Id: invalidationId })
      )) as { Invalidation?: { Status?: string } };
      const status = out.Invalidation?.Status;
      return status === "Completed" ? "Completed" : status === "InProgress" ? "InProgress" : "unknown";
    } catch (error) {
      this.logger.warn("cdn invalidation status unavailable", { invalidationId, ...describeAwsError(error) });
      return "unknown";
    }
  }

  /** Polls until Completed; stops early with "unknown" if status can't be read. */
  async waitForCompletion(invalidationId: string, options: { timeoutMs?: number; intervalMs?: number } = {}): Promise<InvalidationStatus> {
    const deadline = Date.now() + (options.timeoutMs ?? 10 * 60 * 1000);
    const interval = options.intervalMs ?? 10_000;
    for (;;) {
      const status = await this.getStatus(invalidationId);
      if (status !== "InProgress" || Date.now() >= deadline) return status;
      await new Promise((resolve) => setTimeout(resolve, interval));
    }
  }
}
