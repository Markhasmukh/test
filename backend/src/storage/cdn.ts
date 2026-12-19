import type { StorageConfig } from "./config.ts";
import { isManagedKey } from "./keys.ts";

/**
 * Normalizes an optional CDN base URL (e.g. "https://cdn.klientyora.com/").
 * Returns null when blank/unset so callers never invent a CDN domain.
 */
export function normalizeCdnBaseUrl(raw: string | undefined | null): string | null {
  const trimmed = (raw ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  const isLoopback = ["127.0.0.1", "localhost", "::1"].includes(parsed.hostname);
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLoopback)) {
    return null;
  }
  if (parsed.search || parsed.hash) return null;
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
}

/**
 * Builds a public CDN URL from a managed S3 object key and configured CDN domain.
 * Never returns a raw S3 URL, Base64 data URI, or temporary presigned URL.
 * Returns null when MEDIA_CDN_URL is not configured yet.
 */
export function buildCdnUrl(
  objectKey: string | null | undefined,
  config: Pick<StorageConfig, "cdnBaseUrl" | "cdnStripPrefix" | "prefix">
): string | null {
  if (!objectKey || !config.cdnBaseUrl) return null;
  if (!isManagedKey(config.prefix, objectKey)) return null;
  const relative =
    config.cdnStripPrefix && config.prefix && objectKey.startsWith(config.prefix)
      ? objectKey.slice(config.prefix.length)
      : objectKey;
  const cleanKey = relative.replace(/^\/+/, "");
  return `${config.cdnBaseUrl}/${cleanKey}`;
}

/**
 * Resolves a stored image reference (CDN URL, static site path like /images/...,
 * or managed S3 object key) for public rendering, rejecting Base64 data URIs
 * and raw S3 bucket URLs.
 */
export function resolvePublicImageUrl(
  value: string | null | undefined,
  config: Pick<StorageConfig, "cdnBaseUrl" | "cdnStripPrefix" | "prefix">
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return null;
  if (/^https?:\/\/[^/]*\.s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com(?:\/|$)/i.test(trimmed)) {
    return null;
  }
  if (/^https?:\/\/s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com(?:\/|$)/i.test(trimmed)) {
    return null;
  }
  if (isManagedKey(config.prefix, trimmed)) {
    return buildCdnUrl(trimmed, config);
  }
  return trimmed;
}
