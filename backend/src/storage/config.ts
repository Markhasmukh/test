import { z } from "zod";
import { normalizeCdnBaseUrl } from "./cdn.ts";
import { StorageError } from "./errors.ts";

/*
 * S3 and CDN configuration, read only from environment variables.
 *
 * Credentials are NOT configured here on purpose: the AWS SDK's default
 * provider chain finds them. In AWS production that is the instance / task
 * IAM role; locally it is your AWS CLI profile (`aws configure` or
 * `aws sso login`, optionally with AWS_PROFILE). Never put access keys in
 * .env files.
 */

const MB = 1024 * 1024;

const storageEnvSchema = z.object({
  AWS_REGION: z.string().regex(/^[a-z]{2}(-[a-z]+)+-\d$/, "AWS_REGION must look like ap-south-1"),
  AWS_S3_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, "AWS_S3_BUCKET is not a valid bucket name"),
  AWS_S3_PREFIX: z.string().max(200).default("klientyora/"),
  AWS_S3_USE_SSL: z.enum(["true", "false"]).default("true"),
  /** Optional custom endpoint (LocalStack / MinIO for local testing). Leave unset for AWS. */
  AWS_S3_ENDPOINT: z.url().optional(),
  AWS_S3_FORCE_PATH_STYLE: z.enum(["true", "false"]).default("false"),
  MEDIA_MAX_UPLOAD_BYTES: z.coerce.number().int().min(1024).max(50 * MB).default(10 * MB),
  MEDIA_PRESIGN_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),
  MEDIA_MAX_DIMENSION: z.coerce.number().int().min(64).max(16384).default(8192),
  MEDIA_MAX_PIXELS: z.coerce.number().int().min(4096).max(200_000_000).default(50_000_000),
  MEDIA_THUMBNAIL_WIDTH: z.coerce.number().int().min(120).max(1200).default(480),
  /** Optional CloudFront/CDN base URL (e.g. https://cdn.klientyora.com). Unset until configured. */
  MEDIA_CDN_URL: z.string().optional(),
  MEDIA_CDN_STRIP_PREFIX: z.enum(["true", "false"]).default("false"),
  /** Optional CloudFront distribution to invalidate when media is deleted. */
  CLOUDFRONT_DISTRIBUTION_ID: z.string().regex(/^E[A-Z0-9]{8,20}$/, "CLOUDFRONT_DISTRIBUTION_ID is not a valid distribution ID").optional(),
});

export interface StorageConfig {
  region: string;
  bucket: string;
  /** Always ends with "/" (or is empty) and never starts with "/". */
  prefix: string;
  useSsl: boolean;
  endpoint?: string;
  forcePathStyle: boolean;
  maxUploadBytes: number;
  presignTtlSeconds: number;
  maxDimension: number;
  maxPixels: number;
  thumbnailWidth: number;
  cdnBaseUrl: string | null;
  cdnStripPrefix: boolean;
  /** CloudFront distribution invalidated on delete; null = no invalidation. */
  cloudfrontDistributionId: string | null;
}

/** "/klientyora" -> "klientyora/", "" -> "". Rejects ".." and odd characters. */
export function normalizePrefix(raw: string): string {
  const trimmed = raw.trim().replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed === "") return "";
  if (!/^[A-Za-z0-9._\-/]+$/.test(trimmed) || trimmed.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new StorageError("NOT_CONFIGURED", "AWS_S3_PREFIX may only contain letters, digits, '.', '_', '-' and single '/' separators.");
  }
  return `${trimmed}/`;
}

export function readStorageConfig(env: NodeJS.ProcessEnv = process.env): StorageConfig {
  const parsed = storageEnvSchema.safeParse(env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new StorageError("NOT_CONFIGURED", `S3 storage is not configured correctly (check: ${fields}).`, { cause: parsed.error });
  }
  const e = parsed.data;
  const useSsl = e.AWS_S3_USE_SSL === "true";
  if (e.AWS_S3_ENDPOINT && useSsl && e.AWS_S3_ENDPOINT.startsWith("http://")) {
    throw new StorageError("NOT_CONFIGURED", "AWS_S3_ENDPOINT uses http:// but AWS_S3_USE_SSL=true.");
  }
  if (!useSsl && !e.AWS_S3_ENDPOINT) {
    // Real AWS S3 should always be reached over TLS.
    throw new StorageError("NOT_CONFIGURED", "AWS_S3_USE_SSL=false is only allowed together with a local AWS_S3_ENDPOINT.");
  }
  const rawCdn = (e.MEDIA_CDN_URL ?? "").trim();
  const cdnBaseUrl = rawCdn ? normalizeCdnBaseUrl(rawCdn) : null;
  if (rawCdn && !cdnBaseUrl) {
    throw new StorageError("NOT_CONFIGURED", "MEDIA_CDN_URL must be a valid https:// base URL (or http://localhost for local tests).");
  }
  return {
    region: e.AWS_REGION,
    bucket: e.AWS_S3_BUCKET,
    prefix: normalizePrefix(e.AWS_S3_PREFIX),
    useSsl,
    endpoint: e.AWS_S3_ENDPOINT,
    forcePathStyle: e.AWS_S3_FORCE_PATH_STYLE === "true",
    maxUploadBytes: e.MEDIA_MAX_UPLOAD_BYTES,
    presignTtlSeconds: e.MEDIA_PRESIGN_TTL_SECONDS,
    maxDimension: e.MEDIA_MAX_DIMENSION,
    maxPixels: e.MEDIA_MAX_PIXELS,
    thumbnailWidth: e.MEDIA_THUMBNAIL_WIDTH,
    cdnBaseUrl,
    cdnStripPrefix: e.MEDIA_CDN_STRIP_PREFIX === "true",
    cloudfrontDistributionId: e.CLOUDFRONT_DISTRIBUTION_ID ?? null,
  };
}
