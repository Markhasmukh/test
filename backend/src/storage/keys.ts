import { randomUUID } from "node:crypto";
import { StorageError } from "./errors.ts";
import { ALLOWED_IMAGE_TYPES, type AllowedImageType } from "./validation.ts";

/** Folder under the prefix that this module owns. */
export const MEDIA_FOLDER = "media";

/**
 * Builds a fresh, unguessable object key:
 *   <prefix>media/<yyyy>/<mm>/<uuid>.<ext>
 * The extension comes from the validated MIME type, never from the client's
 * filename.
 */
export function buildObjectKey(prefix: string, contentType: AllowedImageType, now: Date = new Date(), id: string = randomUUID()): string {
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${prefix}${MEDIA_FOLDER}/${yyyy}/${mm}/${id}.${ALLOWED_IMAGE_TYPES[contentType].extension}`;
}

/**
 * Derives the companion AVIF thumbnail object key from a managed main object key:
 *   <prefix>media/<yyyy>/<mm>/<uuid>.avif -> <prefix>media/<yyyy>/<mm>/<uuid>-thumb.avif
 */
export function buildThumbnailKey(mainKey: string): string {
  return mainKey.replace(/\.[a-z0-9]+$/, "-thumb.avif");
}

const KEY_PATTERN = /^media\/\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:-thumb)?\.(jpg|png|webp|avif|gif)$/;

/** True only for keys this module generated under the configured prefix. */
export function isManagedKey(prefix: string, key: string): boolean {
  if (!key.startsWith(prefix)) return false;
  return KEY_PATTERN.test(key.slice(prefix.length));
}

/**
 * Guard for every operation that takes a key: callers can't read or delete
 * arbitrary objects in the bucket (other prefixes, other apps' files).
 */
export function assertManagedKey(prefix: string, key: string): void {
  if (!isManagedKey(prefix, key)) {
    throw new StorageError("INVALID_KEY", "This object key is not managed by Klientyora media storage.");
  }
}
