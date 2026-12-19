import { getMediaService, getStorage, type EncodingPreference, type MediaFolder } from "@/storage";
import { uploadSemaphore } from "@/storage/concurrency";
import { isAllowedImageType, normalizeContentType } from "@/storage/validation";
import { mediaJson, withMediaRoute } from "@/storage/route-helpers";
import { isRateLimited } from "@/rate-limit";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

/*
 * GET /api/v1/media     (editor token required)
 *   Returns ready media assets with metadata and CDN URLs (when configured).
 * POST /api/v1/media    (editor token required)
 *   multipart/form-data with field "file" and optional "alt" / "caption" /
 *   "folder" / "encodingPreference". Validates extension, MIME, magic bytes,
 *   decodes pixels, converts to optimized AVIF (+ thumbnail), verifies output,
 *   uploads to private S3, and records metadata in PostgreSQL.
 */
const MULTIPART_OVERHEAD = 64 * 1024;
const UPLOAD_RATE_LIMIT = { bucket: "media-upload", limit: 30, windowMs: 60 * 1000 };
const TRUSTED_PROXY_HOPS = Math.max(0, Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "0", 10) || 0);
const VALID_FOLDERS = new Set<MediaFolder>(["articles", "authors", "categories", "brand", "uploads"]);
const VALID_PREFS = new Set<EncodingPreference>(["auto", "visually_lossless", "lossless"]);

function hasFileExtension(name: string): boolean {
  return /\.[A-Za-z0-9]{1,10}$/.test(name.trim());
}

function uploadClientKey(request: Request): string {
  if (TRUSTED_PROXY_HOPS >= 1) {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      const chain = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
      if (chain.length >= TRUSTED_PROXY_HOPS) {
        return chain[chain.length - TRUSTED_PROXY_HOPS]!.slice(0, 64);
      }
    }
  }
  return "authenticated-admin";
}

/**
 * Reads multipart request bytes with a strict upper bound even when
 * Content-Length is missing (chunked / HTTP/2 proxies).
 */
async function parseBoundedFormData(
  request: Request,
  maxRequestBytes: number
): Promise<{ form: FormData } | { error: Response }> {
  const rawLen = request.headers.get("content-length");
  if (rawLen !== null && rawLen.trim() !== "") {
    const declared = Number(rawLen);
    if (!Number.isFinite(declared) || declared <= 0) {
      return { error: jsonError(400, "INVALID_REQUEST", "Invalid Content-Length header.", { "Cache-Control": "no-store" }) };
    }
    if (declared > maxRequestBytes) {
      return { error: jsonError(413, "TOO_LARGE", "File is too large.", { "Cache-Control": "no-store" }) };
    }
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return {
      error: jsonError(400, "INVALID_FORM", "Send the image as multipart/form-data in a field named \"file\".", {
        "Cache-Control": "no-store",
      }),
    };
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return {
      error: jsonError(400, "INVALID_FORM", "Send the image as multipart/form-data in a field named \"file\".", {
        "Cache-Control": "no-store",
      }),
    };
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxRequestBytes) {
      await reader.cancel().catch(() => undefined);
      return { error: jsonError(413, "TOO_LARGE", "File is too large.", { "Cache-Control": "no-store" }) };
    }
    chunks.push(value);
  }
  if (total === 0) {
    return {
      error: jsonError(400, "INVALID_FORM", "Request body is empty.", { "Cache-Control": "no-store" }),
    };
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const form = await new Response(merged, { headers: { "Content-Type": contentType } }).formData();
    return { form };
  } catch {
    return {
      error: jsonError(400, "INVALID_FORM", "Send the image as multipart/form-data in a field named \"file\".", {
        "Cache-Control": "no-store",
      }),
    };
  }
}

export async function GET(request: Request) {
  return withMediaRoute("media list", request, async () => {
    const url = new URL(request.url);
    const search = url.searchParams.get("q") ?? undefined;
    const rawFolder = url.searchParams.get("folder") ?? "";
    const folder = VALID_FOLDERS.has(rawFolder as MediaFolder) ? (rawFolder as MediaFolder) : undefined;
    const rawType = normalizeContentType(url.searchParams.get("contentType") ?? "");
    const contentType = isAllowedImageType(rawType) ? rawType : undefined;
    const limit = Number(url.searchParams.get("limit") ?? "100");
    const offset = Number(url.searchParams.get("offset") ?? "0");
    const result = await getMediaService().list({
      search,
      folder,
      contentType,
      limit: Number.isFinite(limit) ? limit : 100,
      offset: Number.isFinite(offset) ? offset : 0,
    });
    return mediaJson(result);
  });
}

export async function POST(request: Request) {
  return withMediaRoute("media direct upload", request, async () => {
    if (await isRateLimited(uploadClientKey(request), UPLOAD_RATE_LIMIT)) {
      return jsonError(429, "TOO_MANY_REQUESTS", "Upload rate limit exceeded. Please wait a minute and try again.", {
        "Cache-Control": "no-store",
      });
    }

    return uploadSemaphore.run(async () => {
      const maxBytes = getStorage().config.maxUploadBytes;
      const parsed = await parseBoundedFormData(request, maxBytes + MULTIPART_OVERHEAD);
      if ("error" in parsed) return parsed.error;
      const form = parsed.form;

      const file = form.get("file");
      if (!(file instanceof File)) {
        return jsonError(400, "INVALID_FORM", "Send the image as multipart/form-data in a field named \"file\".", { "Cache-Control": "no-store" });
      }
      if (!file.name || !hasFileExtension(file.name)) {
        return jsonError(400, "INVALID_FILE", "Uploaded image filename must include a supported image extension (.jpg, .png, .webp, .avif, .gif).", { "Cache-Control": "no-store" });
      }
      const rawFolder = form.get("folder");
      const folder = typeof rawFolder === "string" && VALID_FOLDERS.has(rawFolder as MediaFolder)
        ? (rawFolder as MediaFolder)
        : "uploads";
      const rawPref = form.get("encodingPreference");
      const encodingPreference = typeof rawPref === "string" && VALID_PREFS.has(rawPref as EncodingPreference)
        ? (rawPref as EncodingPreference)
        : "auto";
      const altText = typeof form.get("alt") === "string"
        ? String(form.get("alt"))
        : typeof form.get("altText") === "string"
          ? String(form.get("altText"))
          : undefined;
      const caption = typeof form.get("caption") === "string" ? String(form.get("caption")) : undefined;
      const uploadedBy = typeof form.get("uploadedBy") === "string" ? String(form.get("uploadedBy")) : undefined;

      const bytes = new Uint8Array(await file.arrayBuffer());
      const asset = await getMediaService().uploadImage(bytes, {
        filename: file.name,
        contentType: file.type,
        size: bytes.byteLength,
        altText,
        caption,
        folder,
        uploadedBy,
        encodingPreference,
      });
      return mediaJson({ asset }, 201);
    });
  });
}
