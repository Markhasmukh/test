import {
  DeleteObjectCommand,
  GetBucketOwnershipControlsCommand,
  GetObjectCommand,
  GetPublicAccessBlockCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageConfig } from "./config.ts";
import { isNotFoundError, StorageError } from "./errors.ts";
import { assertManagedKey, buildObjectKey } from "./keys.ts";
import { assertContentMatches, SNIFF_BYTES, type AllowedImageType, type ValidatedUpload } from "./validation.ts";

/*
 * Thin, reusable wrapper around one private S3 bucket.
 *
 * - Every key it writes is generated here (keys.ts); every key it reads or
 *   deletes must be one of those (assertManagedKey).
 * - It never sets an ACL and never makes anything public. Reads go through
 *   short-lived presigned GET URLs.
 * - Objects are encrypted at rest with SSE-S3 (AES256).
 */

export interface StorageLogger {
  info(message: string, data?: Record<string, unknown>): void;
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
}

export const consoleLogger: StorageLogger = {
  info: (message, data) => console.info(`[storage] ${message}`, data ?? ""),
  warn: (message, data) => console.warn(`[storage] ${message}`, data ?? ""),
  error: (message, data) => console.error(`[storage] ${message}`, data ?? ""),
};

/** Error details that are safe to log (no request signatures or credentials). */
export function describeAwsError(error: unknown): Record<string, unknown> {
  if (!error || typeof error !== "object") return { error: String(error) };
  const e = error as { name?: string; message?: string; $metadata?: { httpStatusCode?: number; requestId?: string } };
  return { name: e.name, message: e.message, status: e.$metadata?.httpStatusCode, requestId: e.$metadata?.requestId };
}

/**
 * True only when a failed PutObjectCommand could plausibly have created a new
 * object for this attempt. Never returns true on PreconditionFailed (412),
 * ConditionalRequestConflict (409), AccessDenied (403), auth (401), or client
 * rejection (400) so pre-existing objects can never be deleted by failed uploads.
 */
export function shouldCleanupFailedPut(error: unknown): boolean {
  if (!error || typeof error !== "object") return true;
  const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  const name = e.name ?? "";
  const status = e.$metadata?.httpStatusCode;
  if (
    name === "PreconditionFailed" ||
    name === "ConditionalRequestConflict" ||
    name === "AccessDenied" ||
    name === "AccessDeniedException" ||
    name === "InvalidAccessKeyId" ||
    name === "SignatureDoesNotMatch" ||
    name === "ExpiredToken" ||
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 409 ||
    status === 412
  ) {
    return false;
  }
  return true;
}

/** Bounded AWS SDK timeouts & retries (fits inside admin proxy 30s timeout). */
export const AWS_TIMEOUT_CONFIG = {
  connectionTimeoutMs: 3_000,
  requestTimeoutMs: 7_000,
  maxAttempts: 3,
  retryMode: "standard" as const,
} as const;

export function createAwsRequestHandler(): NodeHttpHandler {
  return new NodeHttpHandler({
    connectionTimeout: AWS_TIMEOUT_CONFIG.connectionTimeoutMs,
    requestTimeout: AWS_TIMEOUT_CONFIG.requestTimeoutMs,
  });
}

export function createS3Client(config: StorageConfig): S3Client {
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    tls: config.useSsl,
    maxAttempts: AWS_TIMEOUT_CONFIG.maxAttempts,
    retryMode: AWS_TIMEOUT_CONFIG.retryMode,
    requestHandler: createAwsRequestHandler(),
    // Credentials intentionally omitted: default chain = IAM role in AWS,
    // AWS CLI profile / SSO locally.
  });
}

export interface PresignedUpload {
  key: string;
  /** POST the file as multipart/form-data to this URL ... */
  url: string;
  /** ... with these fields first and the file last, in a field named "file". */
  fields: Record<string, string>;
  expiresAt: string;
}

export interface StoredObjectInfo {
  key: string;
  size: number;
  contentType: string | undefined;
}

export interface BucketSecurityReport {
  publicAccessFullyBlocked: boolean;
  aclsDisabled: boolean;
  problems: string[];
}

async function readStreamPrefix(body: unknown, limit: number): Promise<Uint8Array> {
  if (!body) return new Uint8Array();
  const b = body as { transformToByteArray?: () => Promise<Uint8Array> };
  if (typeof b.transformToByteArray === "function") {
    const bytes = await b.transformToByteArray();
    return bytes.subarray(0, limit);
  }
  if (body instanceof Uint8Array) return body.subarray(0, limit);
  throw new StorageError("UPSTREAM", "Unexpected response body from storage.");
}

async function readStreamAll(body: unknown, maxBytes: number): Promise<Uint8Array> {
  if (!body) return new Uint8Array();
  if (body instanceof Uint8Array) {
    if (body.byteLength > maxBytes) {
      throw new StorageError("TOO_LARGE", "Stored object exceeds the maximum allowed size.");
    }
    return body;
  }
  const b = body as {
    transformToWebStream?: () => ReadableStream<Uint8Array>;
    transformToByteArray?: () => Promise<Uint8Array>;
  };
  if (typeof b.transformToWebStream === "function") {
    const reader = b.transformToWebStream().getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new StorageError("TOO_LARGE", "Stored object exceeds the maximum allowed size.");
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return merged;
  }
  if (typeof b.transformToByteArray === "function") {
    const bytes = await b.transformToByteArray();
    if (bytes.byteLength > maxBytes) {
      throw new StorageError("TOO_LARGE", "Stored object exceeds the maximum allowed size.");
    }
    return bytes;
  }
  throw new StorageError("UPSTREAM", "Unexpected response body from storage.");
}

export class S3Storage {
  readonly config: StorageConfig;
  readonly client: S3Client;
  private readonly logger: StorageLogger;

  constructor(config: StorageConfig, client: S3Client = createS3Client(config), logger: StorageLogger = consoleLogger) {
    this.config = config;
    this.client = client;
    this.logger = logger;
  }

  private ttl(seconds?: number): number {
    const value = seconds ?? this.config.presignTtlSeconds;
    return Math.min(Math.max(30, Math.floor(value)), 3600);
  }

  newKey(contentType: AllowedImageType): string {
    return buildObjectKey(this.config.prefix, contentType);
  }

  /**
   * Presigned POST for a direct browser-to-S3 upload. S3 itself enforces the
   * size limit and the exact Content-Type, so a client can't swap in a
   * bigger or different file than it declared. After the upload the caller
   * must run verifyUpload().
   */
  async createPresignedUpload(upload: ValidatedUpload, key: string = this.newKey(upload.contentType)): Promise<PresignedUpload> {
    assertManagedKey(this.config.prefix, key);
    const expires = this.ttl();
    try {
      const { url, fields } = await createPresignedPost(this.client, {
        Bucket: this.config.bucket,
        Key: key,
        Conditions: [
          ["content-length-range", 1, Math.min(upload.size, this.config.maxUploadBytes)],
          ["eq", "$Content-Type", upload.contentType],
          ["eq", "$x-amz-server-side-encryption", "AES256"],
          ["eq", "$Cache-Control", "private, no-store"],
        ],
        Fields: {
          "Content-Type": upload.contentType,
          "x-amz-server-side-encryption": "AES256",
          "Cache-Control": "private, no-store",
        },
        Expires: expires,
      });
      return { key, url, fields, expiresAt: new Date(Date.now() + expires * 1000).toISOString() };
    } catch (error) {
      this.logger.error("presigned upload failed", { key, ...describeAwsError(error) });
      throw new StorageError("UPSTREAM", "Could not prepare the upload. Please try again.", { cause: error });
    }
  }

  /** Short-lived GET URL for a private object. */
  async createPresignedDownload(key: string, options: { expiresInSeconds?: number; downloadFilename?: string | null } = {}): Promise<{ url: string; expiresAt: string }> {
    assertManagedKey(this.config.prefix, key);
    const expires = this.ttl(options.expiresInSeconds);
    const disposition = options.downloadFilename
      ? `inline; filename*=UTF-8''${encodeURIComponent(options.downloadFilename)}`
      : undefined;
    try {
      const url = await getSignedUrl(
        this.client,
        new GetObjectCommand({ Bucket: this.config.bucket, Key: key, ResponseContentDisposition: disposition }),
        { expiresIn: expires }
      );
      return { url, expiresAt: new Date(Date.now() + expires * 1000).toISOString() };
    } catch (error) {
      this.logger.error("presigned download failed", { key, ...describeAwsError(error) });
      throw new StorageError("UPSTREAM", "Could not prepare the download. Please try again.", { cause: error });
    }
  }

  /**
   * Server-side upload of bytes already in memory. Validates the real bytes
   * before anything is sent to S3.
   */
  async putImage(bytes: Uint8Array, upload: ValidatedUpload, key: string = this.newKey(upload.contentType)): Promise<StoredObjectInfo> {
    assertManagedKey(this.config.prefix, key);
    if (bytes.byteLength !== upload.size) {
      throw new StorageError("INVALID_FILE", "The file size does not match the declared size.");
    }
    if (bytes.byteLength > this.config.maxUploadBytes) {
      throw new StorageError("TOO_LARGE", "File is too large.");
    }
    assertContentMatches(bytes.subarray(0, SNIFF_BYTES), upload.contentType);
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
          Body: bytes,
          ContentType: upload.contentType,
          ContentLength: bytes.byteLength,
          ServerSideEncryption: "AES256",
          CacheControl: "public, max-age=31536000, immutable",
          // Fails instead of overwriting if the key somehow already exists.
          IfNoneMatch: "*",
        })
      );
    } catch (error) {
      const cleanup = shouldCleanupFailedPut(error);
      this.logger.error("upload failed", { key, cleanupAttempted: cleanup, ...describeAwsError(error) });
      // Never delete a pre-existing or rejected object (412/409/403/401/400).
      // Only clean up defensively on ambiguous write failures (e.g., 5xx/timeout)
      // for the fresh key generated for this attempt.
      if (cleanup) {
        await this.deleteQuietly(key);
      }
      throw new StorageError("UPSTREAM", "The upload failed. Please try again.", { cause: error });
    }
    this.logger.info("uploaded", { key, size: bytes.byteLength, contentType: upload.contentType });
    return { key, size: bytes.byteLength, contentType: upload.contentType };
  }

  /** Object metadata, or null when it doesn't exist. */
  async head(key: string): Promise<StoredObjectInfo | null> {
    assertManagedKey(this.config.prefix, key);
    try {
      const out = await this.client.send(new HeadObjectCommand({ Bucket: this.config.bucket, Key: key }));
      return { key, size: Number(out.ContentLength ?? 0), contentType: out.ContentType };
    } catch (error) {
      if (isNotFoundError(error)) return null;
      this.logger.error("head failed", { key, ...describeAwsError(error) });
      throw new StorageError("UPSTREAM", "Storage is temporarily unavailable.", { cause: error });
    }
  }

  /**
   * Checks an object uploaded through a presigned POST: it exists, its size
   * is the declared size, its Content-Type and its real bytes match the
   * declared image type. Any failure deletes the object and throws.
   */
  async verifyUpload(key: string, expected: ValidatedUpload): Promise<StoredObjectInfo> {
    const info = await this.head(key);
    if (!info) throw new StorageError("NOT_FOUND", "The file has not been uploaded yet.");
    try {
      if (info.size !== expected.size) {
        throw new StorageError("INVALID_FILE", "The uploaded file size does not match the declared size.");
      }
      if (info.size > this.config.maxUploadBytes) {
        throw new StorageError("TOO_LARGE", "File is too large.");
      }
      if ((info.contentType ?? "").toLowerCase() !== expected.contentType) {
        throw new StorageError("TYPE_MISMATCH", "The uploaded file's type does not match the declared type.");
      }
      const head = await this.readPrefix(key, SNIFF_BYTES);
      assertContentMatches(head, expected.contentType);
      return info;
    } catch (error) {
      // A storage outage says nothing about the file: keep it for a retry.
      if (error instanceof StorageError && (error.code === "UPSTREAM" || error.code === "NOT_FOUND")) throw error;
      this.logger.warn("rejected upload, deleting object", { key, reason: error instanceof Error ? error.message : String(error) });
      await this.deleteQuietly(key);
      throw error;
    }
  }

  /** First `bytes` bytes of an object (ranged GET). */
  async readPrefix(key: string, bytes: number): Promise<Uint8Array> {
    assertManagedKey(this.config.prefix, key);
    try {
      const out = await this.client.send(new GetObjectCommand({ Bucket: this.config.bucket, Key: key, Range: `bytes=0-${bytes - 1}` }));
      return await readStreamPrefix(out.Body, bytes);
    } catch (error) {
      if (error instanceof StorageError) throw error;
      if (isNotFoundError(error)) throw new StorageError("NOT_FOUND", "File not found.", { cause: error });
      this.logger.error("read failed", { key, ...describeAwsError(error) });
      throw new StorageError("UPSTREAM", "Storage is temporarily unavailable.", { cause: error });
    }
  }

  /** Reads full object bytes (bounded by maxBytes) and content type for server-side processing/delivery. */
  async readObject(
    key: string,
    maxBytes: number = this.config.maxUploadBytes
  ): Promise<{ bytes: Uint8Array; contentType: string }> {
    assertManagedKey(this.config.prefix, key);
    try {
      const out = await this.client.send(new GetObjectCommand({ Bucket: this.config.bucket, Key: key }));
      if (typeof out.ContentLength === "number" && out.ContentLength > maxBytes) {
        throw new StorageError("TOO_LARGE", "Stored object exceeds the maximum allowed size.");
      }
      const bytes = await readStreamAll(out.Body, maxBytes);
      return { bytes, contentType: out.ContentType ?? "image/avif" };
    } catch (error) {
      if (error instanceof StorageError) throw error;
      if (isNotFoundError(error)) throw new StorageError("NOT_FOUND", "File not found.", { cause: error });
      this.logger.error("read object failed", { key, ...describeAwsError(error) });
      throw new StorageError("UPSTREAM", "Storage is temporarily unavailable.", { cause: error });
    }
  }

  /** Deletes an object. Deleting a missing object succeeds (idempotent). */
  async delete(key: string): Promise<void> {
    assertManagedKey(this.config.prefix, key);
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }));
      this.logger.info("deleted", { key });
    } catch (error) {
      if (isNotFoundError(error)) return;
      this.logger.error("delete failed", { key, ...describeAwsError(error) });
      throw new StorageError("UPSTREAM", "Could not delete the file. Please try again.", { cause: error });
    }
  }

  /** Best-effort cleanup that never throws; failures are logged. */
  async deleteQuietly(key: string): Promise<boolean> {
    try {
      await this.delete(key);
      return true;
    } catch (error) {
      this.logger.error("cleanup delete failed; object may be orphaned", { key, ...describeAwsError(error) });
      return false;
    }
  }

  /**
   * Read-only check that the bucket is private: Block Public Access fully on
   * and ACLs disabled (Object Ownership = BucketOwnerEnforced). It changes
   * nothing. Needs s3:GetBucketPublicAccessBlock and
   * s3:GetBucketOwnershipControls.
   */
  async checkBucketSecurity(): Promise<BucketSecurityReport> {
    const problems: string[] = [];
    let publicAccessFullyBlocked = false;
    let aclsDisabled = false;
    try {
      const out = await this.client.send(new GetPublicAccessBlockCommand({ Bucket: this.config.bucket }));
      const c = out.PublicAccessBlockConfiguration ?? {};
      publicAccessFullyBlocked = Boolean(c.BlockPublicAcls && c.IgnorePublicAcls && c.BlockPublicPolicy && c.RestrictPublicBuckets);
      if (!publicAccessFullyBlocked) problems.push("Block Public Access is not fully enabled on the bucket.");
    } catch (error) {
      problems.push(`Could not read Block Public Access settings (${describeAwsError(error).name}).`);
    }
    try {
      const out = await this.client.send(new GetBucketOwnershipControlsCommand({ Bucket: this.config.bucket }));
      aclsDisabled = (out.OwnershipControls?.Rules ?? []).some((rule) => rule.ObjectOwnership === "BucketOwnerEnforced");
      if (!aclsDisabled) problems.push("ACLs are enabled; set Object Ownership to 'Bucket owner enforced'.");
    } catch (error) {
      problems.push(`Could not read Object Ownership settings (${describeAwsError(error).name}).`);
    }
    return { publicAccessFullyBlocked, aclsDisabled, problems };
  }
}
