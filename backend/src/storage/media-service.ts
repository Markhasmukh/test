import { buildCdnUrl } from "./cdn.ts";
import { invalidationCallerReference, type CdnInvalidator, type InvalidationOutcome } from "./cdn-invalidator.ts";
import { uploadSemaphore } from "./concurrency.ts";
import type { StorageConfig } from "./config.ts";
import { StorageError } from "./errors.ts";
import {
  processUploadedImage,
  type EncodingMode,
  type EncodingPreference,
  type MediaFolder,
} from "./image-processor.ts";
import { buildThumbnailKey } from "./keys.ts";
import type {
  ListMediaOptions,
  MarkReadyMetadata,
  MediaAsset,
  MediaRepository,
  UpdateMediaMetadataInput,
} from "./media-repository.ts";
import {
  consoleLogger,
  describeAwsError,
  type PresignedUpload,
  type S3Storage,
  type StorageLogger,
} from "./s3-storage.ts";
import {
  validateUploadDescriptor,
  type AllowedImageType,
  type UploadDescriptor,
} from "./validation.ts";

/*
 * Media workflow on top of S3Storage + Sharp AVIF processor + media_assets table.
 *
 * Server-processed upload flow (primary):
 *   1. uploadImage() validates extension, MIME, size, and magic bytes.
 *   2. Sharp decodes pixels, corrects EXIF orientation, strips private metadata,
 *      converts to optimized AVIF (visually lossless for photos, lossless where
 *      appropriate for graphics/logos), and generates an AVIF thumbnail.
 *   3. Both generated AVIF buffers are re-decoded/verified before upload.
 *   4. Both objects are stored in the private S3 bucket and metadata + S3 keys
 *      are recorded in PostgreSQL.
 *
 * Presigned flow (legacy/direct-to-S3):
 *   1. requestUpload() -> row 'pending' + presigned POST
 *   2. browser POSTs straight to S3
 *   3. completeUpload() -> verifies size/type/bytes; 'ready', or deletes + 'failed'
 */

/**
 * Result of deleting media. `cdn` reports the CloudFront invalidation
 * honestly: "requested" means edges are still dropping the cached copy
 * (asynchronous), "failed" means the old URL may keep serving the image.
 */
export interface DeleteMediaResult {
  id: string;
  s3: "deleted";
  cdn: InvalidationOutcome;
  /** True only when the CDN is known not to serve the old copy anymore. */
  cdnCacheCleared: boolean;
  /** True if this call only retried the CDN step of an earlier deletion. */
  retried: boolean;
}

export interface PublicMediaAsset {
  id: string;
  contentType: string;
  byteSize: number;
  thumbnailByteSize: number | null;
  originalFilename: string | null;
  originalContentType: AllowedImageType | null;
  originalByteSize: number | null;
  width: number | null;
  height: number | null;
  encodingMode: EncodingMode | "passthrough" | null;
  altText: string;
  caption: string;
  folder: MediaFolder;
  uploadedBy: string;
  status: MediaAsset["status"];
  cdnUrl: string | null;
  thumbnailCdnUrl: string | null;
  cdnConfigured: boolean;
  createdAt: string;
  uploadedAt: string | null;
}

export interface DirectUploadInput extends UploadDescriptor {
  altText?: string;
  caption?: string;
  folder?: MediaFolder;
  uploadedBy?: string;
  encodingPreference?: EncodingPreference;
}

const VALID_FOLDERS = new Set<MediaFolder>(["articles", "authors", "categories", "brand", "uploads"]);

export function sanitizeText(value: string | undefined | null, maxLen: number): string {
  if (!value) return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maxLen);
}

export function normalizeFolder(value: string | undefined | null): MediaFolder {
  if (value && VALID_FOLDERS.has(value as MediaFolder)) {
    return value as MediaFolder;
  }
  return "uploads";
}

export function toPublicAsset(
  asset: MediaAsset,
  cdnConfig?: Pick<StorageConfig, "cdnBaseUrl" | "cdnStripPrefix" | "prefix">
): PublicMediaAsset {
  const cdnUrl = cdnConfig ? buildCdnUrl(asset.objectKey, cdnConfig) : null;
  const thumbnailCdnUrl = cdnConfig
    ? buildCdnUrl(asset.thumbnailKey ?? asset.objectKey, cdnConfig)
    : null;
  // The object key stays internal; clients receive id and configured CDN URLs.
  return {
    id: asset.id,
    contentType: asset.contentType,
    byteSize: asset.byteSize,
    thumbnailByteSize: asset.thumbnailByteSize,
    originalFilename: asset.originalFilename,
    originalContentType: asset.originalContentType,
    originalByteSize: asset.originalByteSize,
    width: asset.width,
    height: asset.height,
    encodingMode: asset.encodingMode,
    altText: asset.altText,
    caption: asset.caption,
    folder: asset.folder,
    uploadedBy: asset.uploadedBy,
    status: asset.status,
    cdnUrl,
    thumbnailCdnUrl,
    cdnConfigured: Boolean(cdnConfig?.cdnBaseUrl),
    createdAt: asset.createdAt.toISOString(),
    uploadedAt: asset.uploadedAt ? asset.uploadedAt.toISOString() : null,
  };
}

export class MediaService {
  private readonly storage: S3Storage;
  private readonly repo: MediaRepository;
  private readonly logger: StorageLogger;
  private readonly invalidator: CdnInvalidator | null;

  constructor(storage: S3Storage, repo: MediaRepository, logger: StorageLogger = consoleLogger, invalidator: CdnInvalidator | null = null) {
    this.storage = storage;
    this.repo = repo;
    this.logger = logger;
    this.invalidator = invalidator;
  }

  private cdnViewConfig() {
    return {
      cdnBaseUrl: this.storage.config.cdnBaseUrl,
      cdnStripPrefix: this.storage.config.cdnStripPrefix,
      prefix: this.storage.config.prefix,
    };
  }

  async requestUpload(input: UploadDescriptor): Promise<{ asset: PublicMediaAsset; upload: PresignedUpload }> {
    const upload = validateUploadDescriptor(input, this.storage.config.maxUploadBytes);
    const key = this.storage.newKey(upload.contentType);
    const asset = await this.repo.insert({
      objectKey: key,
      originalFilename: upload.filename,
      contentType: upload.contentType,
      byteSize: upload.size,
      status: "pending",
    });
    try {
      const presigned = await this.storage.createPresignedUpload(upload, key);
      return { asset: toPublicAsset(asset, this.cdnViewConfig()), upload: presigned };
    } catch (error) {
      await this.safeMarkFailed(asset.id);
      throw error;
    }
  }

  async completeUpload(id: string): Promise<PublicMediaAsset> {
    const asset = await this.repo.findById(id);
    if (!asset) throw new StorageError("NOT_FOUND", "Media not found.");
    if (asset.status === "ready") return toPublicAsset(asset, this.cdnViewConfig());
    if (asset.status !== "pending") throw new StorageError("INVALID_STATE", `This upload is ${asset.status}.`);

    return uploadSemaphore.run(async () => {
      try {
        await this.storage.verifyUpload(asset.objectKey, {
          contentType: asset.contentType,
          size: asset.byteSize,
          filename: asset.originalFilename,
        });
      } catch (error) {
        // Not uploaded yet: leave it pending so the client can retry until it expires.
        if (error instanceof StorageError && (error.code === "NOT_FOUND" || error.code === "UPSTREAM")) throw error;
        // verifyUpload already deleted the bad object.
        await this.safeMarkFailed(asset.id);
        throw error;
      }

      // Route legacy presigned uploads through the exact same Sharp decode,
      // dimension/pixel/frame cap, EXIF strip, AVIF conversion, thumbnail, and
      // immutable Cache-Control pipeline as direct uploads.
      let processed;
      try {
        const { bytes } = await this.storage.readObject(asset.objectKey, this.storage.config.maxUploadBytes);
        processed = await processUploadedImage(
          bytes,
          {
            declaredContentType: asset.contentType,
            folder: asset.folder,
            encodingPreference: "auto",
          },
          this.storage.config
        );
      } catch (error) {
        if (error instanceof StorageError && (error.code === "NOT_FOUND" || error.code === "UPSTREAM")) throw error;
        await this.storage.deleteQuietly(asset.objectKey);
        await this.safeMarkFailed(asset.id);
        throw error;
      }

      const mainKey = this.storage.newKey("image/avif");
      const thumbKey = buildThumbnailKey(mainKey);

      await this.storage.putImage(
        processed.bytes,
        { contentType: "image/avif", size: processed.byteSize, filename: asset.originalFilename },
        mainKey
      );
      try {
        await this.storage.putImage(
          processed.thumbnailBytes,
          { contentType: "image/avif", size: processed.thumbnailByteSize, filename: null },
          thumbKey
        );
      } catch (error) {
        await this.storage.deleteQuietly(mainKey);
        throw error;
      }

      const optimized: MarkReadyMetadata = {
        objectKey: mainKey,
        thumbnailKey: thumbKey,
        contentType: "image/avif",
        byteSize: processed.byteSize,
        thumbnailByteSize: processed.thumbnailByteSize,
        width: processed.width,
        height: processed.height,
        originalContentType: processed.originalContentType,
        originalByteSize: processed.originalByteSize,
        encodingMode: processed.encodingMode,
      };

      let ready: MediaAsset | null;
      try {
        ready = await this.repo.markReady(asset.id, optimized);
      } catch (error) {
        await this.storage.deleteQuietly(mainKey);
        await this.storage.deleteQuietly(thumbKey);
        throw error;
      }
      if (!ready) {
        // Another request finished or cancelled it in the meantime.
        await this.storage.deleteQuietly(mainKey);
        await this.storage.deleteQuietly(thumbKey);
        const current = await this.repo.findById(asset.id);
        if (current?.status === "ready") return toPublicAsset(current, this.cdnViewConfig());
        throw new StorageError("INVALID_STATE", "This upload is no longer pending.");
      }

      // Remove the temporary raw staging object after optimized AVIF assets are committed.
      if (asset.objectKey !== mainKey) {
        await this.storage.deleteQuietly(asset.objectKey);
      }

      this.logger.info("media ready", {
        id: ready.id,
        size: ready.byteSize,
        contentType: ready.contentType,
        encodingMode: ready.encodingMode,
        legacyPresigned: true,
      });
      return toPublicAsset(ready, this.cdnViewConfig());
    });
  }

  /**
   * Server-side upload pipeline: validates descriptor and magic bytes, decodes and
   * validates pixels, auto-orients, converts to AVIF (plus thumbnail), verifies
   * the generated AVIF buffers, uploads both to private S3, and records metadata
   * in PostgreSQL.
   */
  async uploadImage(bytes: Uint8Array, input: DirectUploadInput): Promise<PublicMediaAsset> {
    const upload = validateUploadDescriptor(input, this.storage.config.maxUploadBytes);
    if (bytes.byteLength !== upload.size) {
      throw new StorageError("INVALID_FILE", "The file size does not match the declared size.");
    }

    const folder = normalizeFolder(input.folder);
    const processed = await processUploadedImage(
      bytes,
      {
        declaredContentType: upload.contentType,
        folder,
        encodingPreference: input.encodingPreference ?? "auto",
      },
      this.storage.config
    );

    const mainKey = this.storage.newKey("image/avif");
    const thumbKey = buildThumbnailKey(mainKey);

    await this.storage.putImage(
      processed.bytes,
      { contentType: "image/avif", size: processed.byteSize, filename: upload.filename },
      mainKey
    );

    try {
      await this.storage.putImage(
        processed.thumbnailBytes,
        { contentType: "image/avif", size: processed.thumbnailByteSize, filename: null },
        thumbKey
      );
    } catch (error) {
      await this.storage.deleteQuietly(mainKey);
      throw error;
    }

    const fallbackAlt = upload.filename
      ? upload.filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim()
      : "";
    const altText = sanitizeText(input.altText, 500) || fallbackAlt;
    const caption = sanitizeText(input.caption, 1000);
    const uploadedBy = sanitizeText(input.uploadedBy, 120) || "Editorial Studio";

    try {
      const asset = await this.repo.insert({
        objectKey: mainKey,
        thumbnailKey: thumbKey,
        originalFilename: upload.filename,
        contentType: "image/avif",
        byteSize: processed.byteSize,
        thumbnailByteSize: processed.thumbnailByteSize,
        width: processed.width,
        height: processed.height,
        originalContentType: processed.originalContentType,
        originalByteSize: processed.originalByteSize,
        encodingMode: processed.encodingMode,
        altText,
        caption,
        folder,
        uploadedBy,
        status: "ready",
      });
      this.logger.info("avif image uploaded", {
        id: asset.id,
        originalContentType: processed.originalContentType,
        originalByteSize: processed.originalByteSize,
        avifByteSize: processed.byteSize,
        thumbnailByteSize: processed.thumbnailByteSize,
        width: processed.width,
        height: processed.height,
        encodingMode: processed.encodingMode,
      });
      return toPublicAsset(asset, this.cdnViewConfig());
    } catch (error) {
      this.logger.error("could not record upload, removing objects", {
        key: mainKey,
        thumbKey,
        error: error instanceof Error ? error.message : String(error),
      });
      await this.storage.deleteQuietly(mainKey);
      await this.storage.deleteQuietly(thumbKey);
      throw error;
    }
  }

  async list(options: ListMediaOptions = {}): Promise<{ items: PublicMediaAsset[]; cdnConfigured: boolean }> {
    const rows = await this.repo.listReady(options);
    const cdnCfg = this.cdnViewConfig();
    return {
      items: rows.map((row) => toPublicAsset(row, cdnCfg)),
      cdnConfigured: Boolean(cdnCfg.cdnBaseUrl),
    };
  }

  async updateMetadata(id: string, input: UpdateMediaMetadataInput): Promise<PublicMediaAsset> {
    const patch: UpdateMediaMetadataInput = {};
    if (input.altText !== undefined) patch.altText = sanitizeText(input.altText, 500);
    if (input.caption !== undefined) patch.caption = sanitizeText(input.caption, 1000);
    if (input.folder !== undefined) patch.folder = normalizeFolder(input.folder);
    const updated = await this.repo.updateMetadata(id, patch);
    if (!updated) throw new StorageError("NOT_FOUND", "Media not found.");
    return toPublicAsset(updated, this.cdnViewConfig());
  }

  async get(id: string): Promise<PublicMediaAsset> {
    const asset = await this.repo.findById(id);
    if (!asset || asset.status === "deleted") throw new StorageError("NOT_FOUND", "Media not found.");
    return toPublicAsset(asset, this.cdnViewConfig());
  }

  /** Presigned GET URL; only for ready assets. Caller must already have checked authorization. */
  async getDownloadUrl(id: string, expiresInSeconds?: number): Promise<{ asset: PublicMediaAsset; url: string; expiresAt: string }> {
    const asset = await this.repo.findById(id);
    if (!asset || asset.status !== "ready") throw new StorageError("NOT_FOUND", "Media not found.");
    const signed = await this.storage.createPresignedDownload(asset.objectKey, {
      expiresInSeconds,
      downloadFilename: asset.originalFilename,
    });
    return { asset: toPublicAsset(asset, this.cdnViewConfig()), ...signed };
  }

  /** Authenticated object bytes for admin preview before a public CDN domain is configured. */
  async getObjectContent(
    id: string,
    variant: "main" | "thumb" = "main"
  ): Promise<{ bytes: Uint8Array; contentType: string }> {
    const asset = await this.repo.findById(id);
    if (!asset || asset.status !== "ready") throw new StorageError("NOT_FOUND", "Media not found.");
    const key = variant === "thumb" ? (asset.thumbnailKey ?? asset.objectKey) : asset.objectKey;
    return this.storage.readObject(key);
  }

  /**
   * Deletes the original and thumbnail from S3, marks the row deleted, then
   * asks CloudFront to drop both exact paths from its cache.
   *
   * - If S3 fails the row is untouched and nothing is invalidated, so the
   *   delete can simply be retried.
   * - Calling delete() again on an already-deleted asset retries ONLY the CDN
   *   step, with the same CallerReference (derived from the deletion time), so
   *   CloudFront returns the existing invalidation instead of creating another.
   * - A CDN failure never undoes the S3 deletion and is reported in `cdn`.
   */
  async delete(id: string): Promise<DeleteMediaResult> {
    const asset = await this.repo.findById(id);
    if (!asset) throw new StorageError("NOT_FOUND", "Media not found.");

    const retried = asset.status === "deleted";
    let deletedAt = asset.deletedAt;
    if (!retried) {
      await this.storage.delete(asset.objectKey);
      if (asset.thumbnailKey) {
        try {
          await this.storage.delete(asset.thumbnailKey);
        } catch (error) {
          this.logger.error("partial S3 delete: main removed, thumbnail delete failed", {
            event: "media_partial_s3_delete",
            id: asset.id,
            deletedMain: true,
            deletedThumb: false,
            recovery: "Retry DELETE to remove thumbnail, update PostgreSQL, and invalidate CDN.",
          });
          throw error;
        }
      }
      try {
        const marked = await this.repo.markDeleted(asset.id);
        // A concurrent delete may have marked it first: use the stored time.
        deletedAt = marked?.deletedAt ?? (await this.repo.findById(asset.id))?.deletedAt ?? null;
      } catch (error) {
        this.logger.error("delete split-brain: S3 objects deleted but DB update failed", {
          event: "media_delete_split_brain",
          id: asset.id,
          deletedMain: true,
          deletedThumb: Boolean(asset.thumbnailKey),
          errorName: error instanceof Error ? error.name : "UnknownError",
          recovery: "Retry DELETE to reconcile PostgreSQL and trigger CloudFront invalidation.",
        });
        throw error;
      }
    }
    if (retried && !this.invalidator) throw new StorageError("NOT_FOUND", "Media not found.");

    let cdn: InvalidationOutcome;
    if (!this.invalidator) {
      cdn = { status: "not_configured", paths: [] };
    } else if (!deletedAt) {
      cdn = { status: "failed", code: "ERROR", message: "Deletion time unknown; cannot build a stable invalidation reference.", paths: [], callerReference: "" };
    } else {
      cdn = await this.invalidator.invalidate(
        [asset.objectKey, asset.thumbnailKey],
        invalidationCallerReference(asset.id, deletedAt)
      );
    }
    const cdnCacheCleared = cdn.status === "requested" && cdn.invalidationStatus === "Completed";
    if (cdn.status === "failed") {
      this.logger.warn("media deleted from S3 but CDN cache NOT invalidated", { id: asset.id, code: cdn.code });
    }
    return { id: asset.id, s3: "deleted", cdn, cdnCacheCleared, retried };
  }

  /**
   * Read-only drift detector: finds ready assets whose main or thumbnail object
   * is missing from S3 (e.g., after a DB outage or crash during deletion).
   */
  async findMissingObjects(limit = 100): Promise<Array<{ id: string; missingMain: boolean; missingThumb: boolean }>> {
    const ready = await this.repo.listReady({ limit, offset: 0 });
    const missing: Array<{ id: string; missingMain: boolean; missingThumb: boolean }> = [];
    for (const asset of ready) {
      const mainExists = (await this.storage.head(asset.objectKey)) !== null;
      const thumbExists = asset.thumbnailKey ? (await this.storage.head(asset.thumbnailKey)) !== null : true;
      if (!mainExists || !thumbExists) {
        missing.push({ id: asset.id, missingMain: !mainExists, missingThumb: !thumbExists });
      }
    }
    return missing;
  }

  /**
   * Removes uploads that were requested but never completed. Run it
   * periodically (cron / scheduled task). Returns how many were cleaned.
   */
  async cleanupStalePending(olderThanMs = 24 * 60 * 60 * 1000, limit = 100): Promise<number> {
    const stale = await this.repo.findStalePending(new Date(Date.now() - olderThanMs), limit);
    let cleaned = 0;
    for (const asset of stale) {
      if (await this.storage.deleteQuietly(asset.objectKey)) {
        await this.safeMarkFailed(asset.id);
        cleaned += 1;
      }
    }
    if (stale.length) this.logger.info("cleaned stale pending uploads", { found: stale.length, cleaned });
    return cleaned;
  }

  private async safeMarkFailed(id: string): Promise<void> {
    try {
      await this.repo.markFailed(id);
    } catch (error) {
      this.logger.error("could not mark media failed", { id, ...describeAwsError(error) });
    }
  }
}
