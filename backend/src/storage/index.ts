import "server-only";
import { getPool } from "../db.ts";
import { readStorageConfig } from "./config.ts";
import { PgMediaRepository } from "./media-repository.ts";
import { MediaService } from "./media-service.ts";
import { S3Storage } from "./s3-storage.ts";
import { CdnInvalidator, createCloudFrontClient } from "./cdn-invalidator.ts";
import { MediaDeletionService } from "./deletion/deletion-service.ts";
import { PgDeletionJobRepository } from "./deletion/job-repository.ts";
import { readDeletionJobConfig } from "./deletion/types.ts";
import { DeletionWorker } from "./deletion/worker.ts";

/*
 * Entry point for app code. One S3 client and service per server process
 * (kept on globalThis so dev hot reloads reuse them, like the pg pool).
 * Config is read lazily, so the rest of the API works even when S3 isn't
 * configured; only media routes answer 503 then.
 */

export { StorageError, isStorageError } from "./errors.ts";
export type { StorageConfig } from "./config.ts";
export { buildCdnUrl, normalizeCdnBaseUrl, resolvePublicImageUrl } from "./cdn.ts";
export type { EncodingMode, EncodingPreference, MediaFolder, ProcessedImageResult } from "./image-processor.ts";
export type { ListMediaOptions, UpdateMediaMetadataInput } from "./media-repository.ts";
export { S3Storage } from "./s3-storage.ts";
export { CdnInvalidator, type InvalidationOutcome } from "./cdn-invalidator.ts";
export { MediaService, toPublicAsset, type PublicMediaAsset, type DirectUploadInput, type DeleteMediaResult } from "./media-service.ts";
export { ALLOWED_IMAGE_TYPES, type AllowedImageType } from "./validation.ts";

export { MediaDeletionService, describeJob, toPublicJob, type PublicDeletionJob } from "./deletion/deletion-service.ts";

const globalForStorage = globalThis as typeof globalThis & {
  klientyoraStorage?: S3Storage;
  klientyoraMedia?: MediaService;
  klientyoraDeletion?: MediaDeletionService | null;
};

export function getStorage(): S3Storage {
  if (!globalForStorage.klientyoraStorage) {
    globalForStorage.klientyoraStorage = new S3Storage(readStorageConfig());
  }
  return globalForStorage.klientyoraStorage;
}

export function getMediaService(): MediaService {
  if (!globalForStorage.klientyoraMedia) {
    const storage = getStorage();
    const { cloudfrontDistributionId, cdnBaseUrl, cdnStripPrefix, prefix } = storage.config;
    const invalidator = cloudfrontDistributionId
      ? new CdnInvalidator({ distributionId: cloudfrontDistributionId, cdnBaseUrl, cdnStripPrefix, prefix })
      : null;
    globalForStorage.klientyoraMedia = new MediaService(storage, new PgMediaRepository(getPool), undefined, invalidator);
  }
  return globalForStorage.klientyoraMedia;
}

/**
 * Crash-safe deletion (Stage 6). Returns null unless
 * MEDIA_DELETION_JOBS_ENABLED=true, which must only be set AFTER migration
 * 011 is applied. With the flag off, DELETE keeps the Stage 5 behaviour.
 */
export function getDeletionService(): MediaDeletionService | null {
  if (globalForStorage.klientyoraDeletion !== undefined) return globalForStorage.klientyoraDeletion;
  const config = readDeletionJobConfig();
  if (!config.enabled) {
    globalForStorage.klientyoraDeletion = null;
    return null;
  }
  const storage = getStorage();
  const { cloudfrontDistributionId, cdnBaseUrl, cdnStripPrefix, prefix } = storage.config;
  const invalidator = cloudfrontDistributionId
    ? new CdnInvalidator({ distributionId: cloudfrontDistributionId, cdnBaseUrl, cdnStripPrefix, prefix })
    : null;
  const repo = new PgDeletionJobRepository(getPool);
  const worker = new DeletionWorker({
    store: repo,
    s3: storage,
    cloudfront: cloudfrontDistributionId ? createCloudFrontClient() : null,
    config,
  });
  globalForStorage.klientyoraDeletion = new MediaDeletionService({
    repo,
    worker,
    config,
    distributionId: cloudfrontDistributionId,
    pathsFor: (keys) => (invalidator ? invalidator.pathsFor(keys) : []),
  });
  return globalForStorage.klientyoraDeletion;
}
