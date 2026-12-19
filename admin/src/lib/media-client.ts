import type {
  AdminMediaItem,
  MediaEncodingMode,
  MediaEncodingPreference,
  MediaFolder,
  MediaFormat,
} from "@/types/admin";

export const MAX_CLIENT_UPLOAD_BYTES = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS_BY_MIME: Record<string, readonly string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/avif": ["avif"],
  "image/gif": ["gif"],
};

const ALL_ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "avif", "gif"]);

export interface BackendPublicMediaAsset {
  id: string;
  contentType: string;
  byteSize: number;
  thumbnailByteSize: number | null;
  originalFilename: string | null;
  originalContentType: string | null;
  originalByteSize: number | null;
  width: number | null;
  height: number | null;
  encodingMode: MediaEncodingMode | null;
  altText: string;
  caption: string;
  folder: MediaFolder;
  uploadedBy: string;
  status: string;
  cdnUrl: string | null;
  thumbnailCdnUrl: string | null;
  cdnConfigured: boolean;
  createdAt: string;
  uploadedAt: string | null;
}

export interface UploadProgressEvent {
  phase: "uploading" | "processing";
  percent: number;
}

export interface UploadMediaOptions {
  alt?: string;
  caption?: string;
  folder?: MediaFolder;
  uploadedBy?: string;
  encodingPreference?: MediaEncodingPreference;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function contentTypeToFormat(contentType: string | null | undefined): MediaFormat {
  const clean = (contentType ?? "").split(";")[0]!.trim().toLowerCase();
  if (clean === "image/avif") return "AVIF";
  if (clean === "image/jpeg") return "JPG";
  if (clean === "image/webp") return "WEBP";
  if (clean === "image/gif") return "GIF";
  return "PNG";
}

export function toAdminMediaItem(asset: BackendPublicMediaAsset): AdminMediaItem {
  // Use the real CDN URL whenever configured; fall back to the authenticated
  // admin preview proxy only until CloudFront MEDIA_CDN_URL is configured.
  const url = asset.cdnUrl ?? `/api/media/${asset.id}/file`;
  const thumbnailUrl = asset.thumbnailCdnUrl ?? `/api/media/${asset.id}/file?variant=thumb`;
  return {
    id: asset.id,
    filename: asset.originalFilename || `${asset.id}.avif`,
    url,
    thumbnailUrl,
    alt: asset.altText ?? "",
    caption: asset.caption ?? "",
    width: asset.width ?? 0,
    height: asset.height ?? 0,
    sizeBytes: asset.byteSize,
    sizeLabel: formatBytes(asset.byteSize),
    format: contentTypeToFormat(asset.contentType),
    originalFormat: asset.originalContentType
      ? contentTypeToFormat(asset.originalContentType)
      : undefined,
    originalSizeBytes: asset.originalByteSize ?? undefined,
    encodingMode: asset.encodingMode,
    cdnUrl: asset.cdnUrl,
    cdnConfigured: asset.cdnConfigured,
    storageSource: "s3",
    folder: asset.folder ?? "uploads",
    uploadedAt: asset.uploadedAt ?? asset.createdAt,
    uploadedBy: asset.uploadedBy || "Editorial Studio",
  };
}

export function validateClientImageFile(file: File): string | null {
  if (!file.size || file.size <= 0) {
    return "File is empty.";
  }
  if (file.size > MAX_CLIENT_UPLOAD_BYTES) {
    return `File exceeds the ${Math.floor(MAX_CLIENT_UPLOAD_BYTES / (1024 * 1024))} MB upload limit.`;
  }
  const match = /\.([A-Za-z0-9]{1,10})$/.exec(file.name.trim());
  const ext = match ? match[1]!.toLowerCase() : "";
  if (!ext || !ALL_ALLOWED_EXTENSIONS.has(ext)) {
    return "Unsupported file extension. Allowed: .jpg, .jpeg, .png, .webp, .avif, .gif.";
  }
  const mime = (file.type ?? "").split(";")[0]!.trim().toLowerCase();
  if (!mime || !(mime in ALLOWED_EXTENSIONS_BY_MIME)) {
    return `Unsupported MIME type '${file.type || "unknown"}'. Allowed: JPEG, PNG, WebP, AVIF, GIF.`;
  }
  const allowedExts = ALLOWED_EXTENSIONS_BY_MIME[mime]!;
  if (!allowedExts.includes(ext)) {
    return `File extension .${ext} does not match declared type ${mime}.`;
  }
  return null;
}

export function uploadMediaFile(
  file: File,
  options: UploadMediaOptions = {},
  onProgress?: (event: UploadProgressEvent) => void
): Promise<AdminMediaItem> {
  const clientErr = validateClientImageFile(file);
  if (clientErr) {
    return Promise.reject(new Error(clientErr));
  }

  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    if (options.alt) form.append("alt", options.alt);
    if (options.caption) form.append("caption", options.caption);
    if (options.folder) form.append("folder", options.folder);
    if (options.uploadedBy) form.append("uploadedBy", options.uploadedBy);
    if (options.encodingPreference) {
      form.append("encodingPreference", options.encodingPreference);
    }

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media");

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        onProgress?.({ phase: "uploading", percent: pct });
      }
    };
    xhr.upload.onload = () => {
      onProgress?.({ phase: "processing", percent: 100 });
    };

    xhr.onload = () => {
      let parsed: { asset?: BackendPublicMediaAsset; error?: { message?: string } } = {};
      try {
        parsed = JSON.parse(xhr.responseText || "{}") as typeof parsed;
      } catch {
        // ignore JSON parse failure
      }
      if (xhr.status >= 200 && xhr.status < 300 && parsed.asset) {
        resolve(toAdminMediaItem(parsed.asset));
        return;
      }
      redirectToLoginIfUnauthorized(xhr.status);
      reject(
        new Error(
          parsed.error?.message || `Upload failed with status ${xhr.status}.`
        )
      );
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading image."));
    };

    onProgress?.({ phase: "uploading", percent: 0 });
    xhr.send(form);
  });
}

export type MediaInvalidationFailureCode =
  | "ACCESS_DENIED"
  | "THROTTLED"
  | "BATCH_CONFLICT"
  | "INVALID_REQUEST"
  | "ERROR";

export type MediaInvalidationOutcome =
  | { status: "not_configured"; paths: string[] }
  | {
      status: "requested";
      invalidationId: string;
      invalidationStatus: string;
      paths: string[];
      callerReference: string;
    }
  | {
      status: "failed";
      code: MediaInvalidationFailureCode;
      message: string;
      paths: string[];
      callerReference: string;
    }
  | { status: "unknown"; paths: string[] };

export interface DeleteMediaResponse {
  deleted: boolean;
  id: string;
  s3: "deleted";
  cdn: MediaInvalidationOutcome;
  cdnCacheCleared: boolean;
  retried: boolean;
  message: string;
}

export interface DeleteOutcomeNotice {
  variant: "success" | "info" | "error";
  title: string;
  description: string;
  needsRetry: boolean;
}

function redirectToLoginIfUnauthorized(status: number): void {
  if (
    status === 401 &&
    typeof window !== "undefined" &&
    !window.location.pathname.startsWith("/login")
  ) {
    const next = encodeURIComponent(window.location.pathname);
    window.location.assign(`/login?next=${next}`);
  }
}

export function describeDeleteOutcome(result: DeleteMediaResponse): DeleteOutcomeNotice {
  if (result.cdn.status === "failed") {
    return {
      variant: "error",
      title: "Deleted from S3 — CDN invalidation failed",
      description:
        result.message ||
        `${result.cdn.message} (${result.cdn.code}). The old URL may still serve the cached image.`,
      needsRetry: true,
    };
  }
  if (result.cdn.status === "not_configured") {
    return {
      variant: "info",
      title: "Deleted from S3 (CDN invalidation not configured)",
      description:
        result.message ||
        "Deleted from storage. No CloudFront invalidation is configured.",
      needsRetry: false,
    };
  }
  if (result.cdn.status === "requested") {
    if (result.cdnCacheCleared) {
      return {
        variant: "success",
        title: "Media deleted & CDN cache cleared",
        description:
          result.message ||
          "Deleted from S3 and PostgreSQL, and CloudFront invalidation completed.",
        needsRetry: false,
      };
    }
    return {
      variant: "info",
      title: result.retried
        ? "CDN invalidation retried (in progress)"
        : "Deleted from S3 — CDN invalidation in progress",
      description:
        result.message ||
        "CloudFront invalidation requested; edges drop the cached copy within a few minutes.",
      needsRetry: false,
    };
  }
  return {
    variant: "info",
    title: "Deleted from S3 — CDN status unknown",
    description:
      result.message ||
      "Deleted from storage, but the CDN invalidation status could not be confirmed.",
    needsRetry: false,
  };
}

export async function listMediaAssets(): Promise<{
  items: AdminMediaItem[];
  cdnConfigured: boolean;
}> {
  const res = await fetch("/api/media?limit=200", { cache: "no-store" });
  redirectToLoginIfUnauthorized(res.status);
  const data = (await res.json()) as {
    items?: BackendPublicMediaAsset[];
    cdnConfigured?: boolean;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message || `Failed to load media (${res.status}).`);
  }
  return {
    items: (data.items ?? []).map(toAdminMediaItem),
    cdnConfigured: Boolean(data.cdnConfigured),
  };
}

export async function updateMediaAsset(
  id: string,
  patch: { alt?: string; caption?: string; folder?: MediaFolder }
): Promise<AdminMediaItem> {
  const res = await fetch(`/api/media/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      altText: patch.alt,
      caption: patch.caption,
      folder: patch.folder,
    }),
  });
  redirectToLoginIfUnauthorized(res.status);
  const data = (await res.json()) as {
    asset?: BackendPublicMediaAsset;
    error?: { message?: string };
  };
  if (!res.ok || !data.asset) {
    throw new Error(data.error?.message || `Failed to update media (${res.status}).`);
  }
  return toAdminMediaItem(data.asset);
}

function normalizeInvalidationOutcome(raw: unknown): MediaInvalidationOutcome {
  if (!raw || typeof raw !== "object") return { status: "unknown", paths: [] };
  const obj = raw as Record<string, unknown>;
  const paths = Array.isArray(obj.paths)
    ? obj.paths.filter((p): p is string => typeof p === "string")
    : [];
  if (obj.status === "not_configured") {
    return { status: "not_configured", paths };
  }
  if (obj.status === "requested") {
    return {
      status: "requested",
      invalidationId: typeof obj.invalidationId === "string" ? obj.invalidationId : "",
      invalidationStatus:
        typeof obj.invalidationStatus === "string" ? obj.invalidationStatus : "InProgress",
      paths,
      callerReference: typeof obj.callerReference === "string" ? obj.callerReference : "",
    };
  }
  if (obj.status === "failed") {
    const validCodes = new Set<MediaInvalidationFailureCode>([
      "ACCESS_DENIED",
      "THROTTLED",
      "BATCH_CONFLICT",
      "INVALID_REQUEST",
      "ERROR",
    ]);
    const code =
      typeof obj.code === "string" && validCodes.has(obj.code as MediaInvalidationFailureCode)
        ? (obj.code as MediaInvalidationFailureCode)
        : "ERROR";
    return {
      status: "failed",
      code,
      message:
        typeof obj.message === "string" && obj.message.trim()
          ? obj.message
          : "The CDN cache invalidation failed.",
      paths,
      callerReference: typeof obj.callerReference === "string" ? obj.callerReference : "",
    };
  }
  return { status: "unknown", paths };
}

export async function deleteMediaAsset(id: string): Promise<DeleteMediaResponse> {
  const res = await fetch(`/api/media/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  redirectToLoginIfUnauthorized(res.status);
  if (!res.ok) {
    let msg = `Failed to delete media (${res.status}).`;
    try {
      const data = (await res.json()) as { error?: { message?: string } };
      if (data.error?.message) msg = data.error.message;
    } catch {
      // ignore parse failure on error body
    }
    throw new Error(msg);
  }
  if (res.status === 204) {
    return {
      deleted: true,
      id,
      s3: "deleted",
      cdn: { status: "unknown", paths: [] },
      cdnCacheCleared: false,
      retried: false,
      message: "Deleted from storage. CDN invalidation status was not returned by the server.",
    };
  }
  let data: {
    deleted?: boolean;
    id?: string;
    cdn?: unknown;
    cdnCacheCleared?: boolean;
    retried?: boolean;
    message?: string;
  } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    return {
      deleted: true,
      id,
      s3: "deleted",
      cdn: { status: "unknown", paths: [] },
      cdnCacheCleared: false,
      retried: false,
      message: "Deleted from storage. Could not read CDN invalidation status from the response.",
    };
  }
  const cdn = normalizeInvalidationOutcome(data.cdn);
  const cdnCacheCleared =
    Boolean(data.cdnCacheCleared) &&
    cdn.status === "requested" &&
    cdn.invalidationStatus === "Completed";
  return {
    deleted: data.deleted !== false,
    id: typeof data.id === "string" ? data.id : id,
    s3: "deleted",
    cdn,
    cdnCacheCleared,
    retried: Boolean(data.retried),
    message: typeof data.message === "string" ? data.message : "",
  };
}

export async function dataUrlToPngFile(
  dataUrl: string,
  filename: string
): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const safeName = filename.endsWith(".png") ? filename : `${filename}.png`;
  return new File([blob], safeName, { type: blob.type || "image/png" });
}
